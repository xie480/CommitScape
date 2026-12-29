<img src="https://raw.githubusercontent.com/xie480/CommitScape/main/assets/logo.svg" width="88" height="88" alt="CommitScape">

# CommitScape

[English](README.en.md) · 简体中文 · [完整版](README.md)

CommitScape 将 GitHub、Gitee 和 GitCode 的每日提交汇总到一张日历上。蛇经过格子时会吃掉当天的提交，GIF 上的计数器同步更新。图片由 GitHub Actions 生成并保存到个人主页仓库，无需部署服务。

## 水晶矩阵 · GIF

![蛇沿着每周排列的晶体前进](assets/crystal-matrix.gif)

晶体越高，当天提交越多。蛇返回起点时晶体重新出现，同一天只计数一次。上图展示 xie480 在 GitHub 上 356 天的记录。

## 经典网格 · SVG 和 GIF

![经典贡献日历与贪吃蛇](assets/classic.gif)

下方示例默认生成经典 GIF。要切换到水晶矩阵，在 outputs 中的文件名后加上 `?theme=crystal-matrix` 即可。

## 在个人主页显示动画

在与 GitHub 用户名同名的公开仓库中新建 `.github/workflows/contribution-snake.yml`。只使用 GitHub 时可直接复制，其他平台的空配置会被跳过。

```yaml
name: Update multi-source contribution snake

on:
  schedule:
    - cron: "17 2 * * *" # UTC, daily
  workflow_dispatch:

permissions:
  contents: write

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - name: Generate the last 365 days
        uses: xie480/CommitScape@v1.0.0
        with:
          GITHUB_USER: ${{ github.repository_owner }}
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          GITEE_USER: ${{ vars.GITEE_USER }}
          GITEE_TOKEN: ${{ secrets.GITEE_TOKEN }}
          GITCODE_USER: ${{ vars.GITCODE_USER }}
          GITCODE_TOKEN: ${{ secrets.GITCODE_TOKEN }}
          WINDOW_DAYS: "365"
          outputs: |
            /github/workspace/dist/multisource-snake.gif

      - name: Commit generated image
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add dist/multisource-snake.gif
          if git diff --cached --quiet; then
            echo "No image changes"
            exit 0
          fi
          git commit -m "chore: update contribution snake"
          git push
```

进入 **Actions → Update multi-source contribution snake → Run workflow**。首次运行成功后，将下面一行加入主页 README。此后工作流每天 UTC 02:17 运行，只有图片变化时才会提交。

```markdown
![最近 365 天的代码提交动画](./dist/multisource-snake.gif)
```

## 配置数据源

打开个人主页仓库的 **Settings → Secrets and variables → Actions**。用户名放在 Variables，访问令牌放在 Secrets。

| 输入 | 用途 |
| --- | --- |
| `GITHUB_USER` | 必填，示例使用仓库所有者 |
| `GITHUB_TOKEN` | 必填，GitHub 自动提供的令牌可能不包含私有贡献 |
| `GITEE_USER` | 可选，设置后读取 Gitee 事件 |
| `GITEE_TOKEN` | 可选，访问 Gitee API 的令牌 |
| `GITCODE_USER` | 可选，设置后读取 GitCode 事件 |
| `GITCODE_TOKEN` | 设置 GitCode 用户名后必填 |
| `WINDOW_DAYS` | 最近 1 至 366 个 UTC 日，默认 365 |
| `outputs` | 必填，每行一个 SVG 或 GIF 路径 |

## 选择主题与输出格式

```yaml
outputs: |
  /github/workspace/dist/multisource-snake.gif?theme=crystal-matrix
  /github/workspace/dist/dark.svg?palette=github-dark
  /github/workspace/dist/ocean.gif?color_snake=orange&color_dots=#bfd6f6,#8dbdff,#64a1f4,#4b91f1,#3c7dd9
```

生成多个文件时，把新增路径也写进工作流的 `git add`。README 引用实际文件名，去掉问号和参数。水晶矩阵仅支持 GIF，材质固定。经典模式的五种颜色依次对应零提交和从低到高的四档活跃度。

## 统计与排错

- 每日提交按平台相加，镜像到多个平台的提交可能重复计数。
- GitHub 每日记录与区间总数不一致时，生成会停止，避免发布残缺数据。
- Gitee 出现 `fetch failed` 时查看网络错误码。若返回 401 或 403，检查令牌与访问权限。
- 图片提交失败时，检查 `contents: write` 和默认分支保护规则。

## 开发与致谢

使用 `yarn install` 安装依赖，依次运行 `yarn test`、`yarn type` 和 `yarn build:action`。可手动运行 [Verify Crystal Matrix](.github/workflows/crystal-matrix.yml) 验证 Docker Action。

CommitScape 从 [Zqzqsb/MultiSourceSnake](https://github.com/Zqzqsb/MultiSourceSnake) 演进而来。感谢 [Platane/snk](https://github.com/Platane/snk) 提供原始创意与实现。详见 [MIT 许可证](LICENSE)。
