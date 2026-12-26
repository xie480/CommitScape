import type { ContributionCell } from "@snk/types/contribution";
import { snakeToCells, type Snake } from "@snk/types/snake";
import type { Point } from "@snk/types/point";
import { encode, WIDTH } from "./gif";
import { floor, palette, project, tile } from "./material";
import { burst, glow, segment, title } from "./light";
import { formatCommitProgress } from "../progress";

const TRAIL = 42;
const WEEK = 7;
const FLASH_STEPS = 4;

/** 投影前按格求方向，不让透视产生横向漂移。 */
function direction(head: Point, neck: Point) {
  return { x: head.x - neck.x, y: head.y - neck.y };
}

/** 将已求解的闭合路径逐帧投影。回程按列重新点亮矿脉，下一轮从同一姿态开始。 */
export function* renderFrames(
  cells: ContributionCell[],
  chain: Snake[],
  returnStart: number
) {
  const columns = Math.max(0, ...cells.map((c) => c.x)) + 1;
  const peak = Math.max(1, ...cells.map((c) => c.count));
  const background = floor();
  const total = cells.reduce((sum, c) => sum + c.count, 0);
  let eaten = 0;
  const board = [...cells]
    .sort((a, b) => a.y - b.y)
    .map((c) => {
      const point = project(c, columns);
      const stone = tile(point, 0, peak);
      return {
        c,
        point,
        stone,
        crystal: c.count ? tile(point, c.count, peak) : stone,
        active: c.count > 0,
      };
    });
  const lookup = new Map(board.map((t) => [t.c.x * WEEK + t.c.y, t]));
  const terrain = background.slice();
  /** 仅吃格或恢复时合成缓存贴图，后排先画，前排遮挡后排。 */
  function rebuild() {
    terrain.set(background);
    title(terrain, formatCommitProgress(cells.length, total, eaten));
    for (const { active, point, crystal, c } of board) {
      if (active && c.y >= 4)
        glow(
          terrain,
          point.x,
          386,
          32,
          43,
          crystal.power ** 2.5 * (c.y - 3) * 0.39,
          true,
          true
        );
    }
    for (const { active, stone, crystal } of board) {
      const t = active ? crystal : stone;
      for (let y = 0; y < t.height; y++) {
        // 柱体边缘随深度向消失点轻微倾斜。
        const skew = Math.round(
          ((t.left - WIDTH / 2) * (y - t.height / 2)) / 14500
        );
        let i = (t.top + y) * WIDTH + t.left + skew;
        for (let x = 0; x < t.width; x++, i++) {
          const pixel = t.pixels[y * t.width + x];
          if (pixel) terrain[i] = pixel;
        }
      }
    }
  }
  rebuild();
  const initial = snakeToCells(chain[0]);
  const trail = initial.slice(1);
  const sparks: { point: Point; dir: Point; step: number }[] = [];
  for (let i = 0; i < chain.length; i++) {
    const [head, neck] = snakeToCells(chain[i]);
    const dir = direction(head, neck);
    const hit =
      head.y >= 0 && head.y < WEEK
        ? lookup.get(head.x * WEEK + head.y)
        : undefined;
    if (i < returnStart && hit?.active) {
      // 首次命中才累加当天的提交数，折返经过同一格不重复计数。
      eaten += hit.c.count;
      hit.active = false;
      sparks.push({ point: hit.point, dir, step: i });
      rebuild();
    }
    if (i >= returnStart) {
      // 返程保留完成值，回到起点才归零，保持首尾一致。
      if (i === chain.length - 1) eaten = 0;
      const progress = (i - returnStart + 1) / (chain.length - returnStart);
      let changed = i === chain.length - 1;
      for (const t of board) {
        if (!t.active && t.c.count && t.c.x < columns * progress) {
          t.active = true;
          changed = true;
        }
      }
      if (changed) rebuild();
    }
    // 视觉尾迹只沿历史路径延展，不参与求解或重复扣减。返程末端收至原蛇长度。
    trail.unshift(head);
    trail.length = Math.min(
      trail.length,
      TRAIL,
      chain.length - i + initial.length - 1
    );
    const points = trail.map((p) => project(p, columns));
    const frame = terrain.slice();
    for (const p of points.filter(
      (p, j) => points.findIndex((q) => p.x === q.x && p.y === q.y) === j
    )) {
      glow(frame, p.x, p.y, 34, 34, 0.49);
      if (p.y > 255)
        glow(frame, p.x, 389, 36, 46, (p.y - 255) / 470, false, true);
    }
    for (let j = points.length - 1; j > 0; j--) {
      const p = points[j];
      const next = points[j - 1];
      if (Math.abs(p.y - next.y) > 24 && Math.abs(p.x - next.x) < 5) {
        segment(frame, {
          x: Math.round((p.x + next.x) / 2),
          y: Math.round((p.y + next.y) / 2),
        });
      }
      segment(frame, p);
    }
    glow(frame, points[0].x, points[0].y, 40, 40, 0.66);

    while (sparks.length && i - sparks[0].step >= FLASH_STEPS) sparks.shift();
    if (i < chain.length - 1)
      for (const spark of sparks)
        burst(frame, spark.point, spark.dir, i - spark.step);
    segment(frame, points[0], dir);
    yield frame;
  }
}

/** 从真实日历和求解器闭环生成 CPU GIF，时长单位为毫秒。 */
export function createCrystalGif(
  cells: ContributionCell[],
  chain: Snake[],
  returnStart: number,
  duration: number
) {
  return encode(palette, renderFrames(cells, chain, returnStart), duration);
}
