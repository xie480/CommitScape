import { getBestRoute } from "@snk/solver/getBestRoute";
import { getPathToPose } from "@snk/solver/getPathToPose";
import { snake4 } from "@snk/types/__fixtures__/snake";
import { getHeadX, getHeadY } from "@snk/types/snake";
import { createContributionWindow } from "@snk/types/contribution";
import { createCrystalGif, renderFrames } from "@snk/gif-creator/crystal";
import { palette, project, tile } from "@snk/gif-creator/crystal/material";
import { title } from "@snk/gif-creator/crystal/light";
import { WIDTH } from "@snk/gif-creator/crystal/gif";
import { parseEntry } from "../outputsOptions";
import { mergeDailyCommitCounts, totalCommitCount } from "../contributions";
import { userContributionToGrid } from "../userContributionToGrid";

jest.setTimeout(30000);

it("keeps classic outputs and accepts crystal only on GIFs", () => {
  expect(parseEntry("out.gif?theme=classic")).toEqual(parseEntry("out.gif"));
  expect(parseEntry("out.gif?theme=crystal-matrix")).toMatchObject({
    filename: "out.gif",
    theme: "crystal-matrix",
  });
  expect(parseEntry('out.gif {"theme":"crystal-matrix"}')?.theme).toBe(
    "crystal-matrix"
  );
  expect(() => parseEntry("out.svg?theme=crystal-matrix")).toThrow(/gif/);
  expect(() => parseEntry("out.gif?theme=unknown")).toThrow(/Unknown/);
});

it.each([365, 366])(
  "visits every active UTC date once for accounting over %i days",
  (days) => {
    const window = createContributionWindow(
      days,
      new Date("2024-12-29T02:00:00+08:00")
    );
    expect(window.endDate).toBe("2024-12-28");
    const active = window.dates
      .filter((_, i) => i % 9 === 0)
      .map((date) => ({ date, count: 3 }));
    const cells = mergeDailyCommitCounts(window, [
      active,
      [{ date: "2024-02-29", count: 12 }],
      [{ date: "2024-02-29", count: 7 }],
    ]);
    const grid = userContributionToGrid(cells);
    const route = getBestRoute(grid, snake4);
    const remaining = new Map(cells.map((c) => [c.x * 7 + c.y, c.count]));
    expect(remaining.size).toBe(days);
    let eaten = 0;
    for (const pose of route) {
      const y = getHeadY(pose);
      if (y < 0 || y >= 7) continue;
      const key = getHeadX(pose) * 7 + y;
      eaten += remaining.get(key) ?? 0;
      remaining.delete(key);
    }
    expect(eaten).toBe(totalCommitCount(cells));
    expect(eaten).toBe(active.length * 3 + 19);
  }
);

it("encodes an empty calendar and scales real counts beyond level four", () => {
  const cells = mergeDailyCommitCounts(createContributionWindow(365), []);
  const gif = createCrystalGif(cells, [snake4], 1, 100);
  expect(gif.subarray(0, 6).toString()).toBe("GIF89a");
  expect([gif.readUInt16LE(6), gif.readUInt16LE(8)]).toEqual([1254, 413]);
  expect(gif[gif.length - 1]).toBe(59);
  expect(palette.length).toBe(256 * 3);
  const p = project({ x: 20, y: 4 }, 53);
  expect(tile(p, 12, 100).height).toBeLessThan(tile(p, 100, 100).height);
});

it("restores the identical first frame after eating and returning", () => {
  const window = createContributionWindow(7, new Date("2024-03-01T00:00:00Z"));
  const cells = mergeDailyCommitCounts(window, [
    [{ date: "2024-02-29", count: 9 }],
  ]);
  const route = getBestRoute(userContributionToGrid(cells), snake4);
  const start = route.length;
  route.push(...getPathToPose(route[start - 1], snake4)!);
  expect(route[route.length - 1]).toEqual(snake4);
  const frames = Array.from(renderFrames(cells, route, start));
  const first = Buffer.from(frames[0]);
  // 只比较标题亮笔画，排除地面纹理和蛇身光照。
  const header = (frame: Uint8Array) =>
    Buffer.from(
      frame
        .subarray(0, WIDTH * 38)
        .map((index) => Number(palette[index * 3] > 180))
    );
  const expected = new Uint8Array(WIDTH * 38);
  title(expected, "Last 7 days: 9 commits | Eaten: 0/9");
  expect(header(first).equals(header(expected))).toBe(true);
  expected.fill(0);
  title(expected, "Last 7 days: 9 commits | Eaten: 9/9");
  expect(header(frames[start - 1]).equals(header(expected))).toBe(true);
  expect(header(frames[frames.length - 2]).equals(header(expected))).toBe(true);
  expect(first.includes(0)).toBe(false);
  expect(first.equals(frames[start - 1])).toBe(false);
  expect(first.equals(frames[frames.length - 1])).toBe(true);
  expect(first.equals(renderFrames(cells, route, start).next().value!)).toBe(
    true
  );
});
