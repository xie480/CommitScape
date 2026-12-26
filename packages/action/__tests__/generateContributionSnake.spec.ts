jest.mock("@snk/github-user-contribution", () => ({
  getGithubUserCommitContributions: jest.fn(),
}));
jest.mock("@snk/gitee-user-contribution", () => ({
  getGiteeUserContribution: jest.fn(),
}));
jest.mock("@snk/gitcode-user-contribution", () => ({
  getGitCodeUserContribution: jest.fn(),
}));
jest.mock("@snk/gif-creator", () => ({ createGif: jest.fn() }));
jest.mock("@snk/gif-creator/crystal", () => ({ createCrystalGif: jest.fn() }));
jest.mock("@snk/svg-creator", () => ({ createSvg: jest.fn() }));
jest.mock("@snk/solver/getBestRoute", () => ({ getBestRoute: () => [] }));
jest.mock("@snk/solver/getPathToPose", () => ({ getPathToPose: () => [] }));

import { createContributionWindow } from "@snk/types/contribution";
import { generateContributionSnake } from "../generateContributionSnake";
import { parseOutputsOption } from "../outputsOptions";

const mockGetGithubCommits = jest.requireMock("@snk/github-user-contribution")
  .getGithubUserCommitContributions as jest.Mock;
const mockGetGiteeCommits = jest.requireMock("@snk/gitee-user-contribution")
  .getGiteeUserContribution as jest.Mock;
const mockGetGitCodeCommits = jest.requireMock("@snk/gitcode-user-contribution")
  .getGitCodeUserContribution as jest.Mock;
const mockCreateGif = jest.requireMock("@snk/gif-creator")
  .createGif as jest.Mock;
const mockCreateSvg = jest.requireMock("@snk/svg-creator")
  .createSvg as jest.Mock;

describe("generateContributionSnake", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGithubCommits.mockResolvedValue([]);
    mockGetGiteeCommits.mockResolvedValue([]);
    mockGetGitCodeCommits.mockResolvedValue([]);
    mockCreateGif.mockResolvedValue(Buffer.from("gif"));
    mockCreateSvg.mockReturnValue("<svg />");
  });

  // 同一次调用使用同一份三源日历，独立选择渲染器。
  it("shares merged leap-day data across crystal, classic GIF and SVG", async () => {
    const date = "2024-02-29";
    mockGetGithubCommits.mockResolvedValue([{ date, count: 2 }]);
    mockGetGiteeCommits.mockResolvedValue([{ date, count: 4 }]);
    mockGetGitCodeCommits.mockResolvedValue([{ date, count: 7 }]);
    const crystal = jest.requireMock(
      "@snk/gif-creator/crystal"
    ).createCrystalGif;
    crystal.mockReturnValue(Buffer.from("crystal"));
    const results = await generateContributionSnake(
      "github",
      "gitee",
      "gitcode",
      parseOutputsOption(["a.gif?theme=crystal-matrix", "b.gif", "c.svg"]),
      {
        githubToken: "github-test",
        gitcodeToken: "gitcode-test",
        windowDays: 1,
        now: new Date("2024-03-01T01:00:00+08:00"),
      }
    );
    expect(results).toEqual([
      Buffer.from("crystal"),
      Buffer.from("gif"),
      "<svg />",
    ]);
    expect(crystal.mock.calls[0][0]).toEqual([
      { date, count: 13, x: 0, y: 4, level: 4 },
    ]);
    expect(crystal.mock.calls[0][0]).toBe(mockCreateGif.mock.calls[0][1]);
    expect(crystal.mock.calls[0][1]).toBe(mockCreateSvg.mock.calls[0][2]);
  });

  it("merges all enabled sources and passes total and per-cell counts to GIF rendering", async () => {
    const now = new Date("2024-03-01T12:00:00Z");
    const window = createContributionWindow(3, now);
    mockGetGithubCommits.mockResolvedValue([
      { date: window.dates[0], count: 2 },
    ]);
    mockGetGiteeCommits.mockResolvedValue([
      { date: window.dates[0], count: 3 },
    ]);
    mockGetGitCodeCommits.mockResolvedValue([
      { date: window.dates[2], count: 4 },
    ]);
    const outputs = parseOutputsOption(["dist/out.gif"]);

    const results = await generateContributionSnake(
      "github-user",
      "gitee-user",
      "gitcode-user",
      outputs,
      {
        githubToken: "github-token",
        giteeToken: "gitee-token",
        gitcodeToken: "gitcode-token",
        windowDays: 3,
        now,
      }
    );

    expect(results).toEqual([Buffer.from("gif")]);
    expect(mockGetGithubCommits).toHaveBeenCalledWith("github-user", {
      githubToken: "github-token",
      window: expect.objectContaining({ dates: expect.any(Array) }),
    });
    expect(mockGetGiteeCommits).toHaveBeenCalledWith("gitee-user", {
      giteeToken: "gitee-token",
      window: expect.objectContaining({ dates: expect.any(Array) }),
    });
    expect(mockGetGitCodeCommits).toHaveBeenCalledWith("gitcode-user", {
      gitcodeToken: "gitcode-token",
      window: expect.objectContaining({ dates: expect.any(Array) }),
    });

    const stats = mockCreateGif.mock.calls[0][5];
    expect(stats.totalCommits).toBe(9);
    expect(stats.windowDays).toBe(3);
    expect(
      [...stats.commitsByCell.values()].reduce(
        (sum: number, n: number) => sum + n,
        0
      )
    ).toBe(9);
  });

  it("keeps Gitee optional and requires a token if GitCode is configured", async () => {
    const outputs = parseOutputsOption(["dist/out.gif"]);

    await expect(
      generateContributionSnake("github-user", "", "gitcode-user", outputs, {
        githubToken: "github-token",
        windowDays: 1,
      })
    ).rejects.toThrow("GitCode token is required");

    expect(mockGetGiteeCommits).not.toHaveBeenCalled();
  });
});
