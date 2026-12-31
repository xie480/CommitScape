<p align="center">
  <img src="https://raw.githubusercontent.com/xie480/CommitScape/main/assets/logo.svg" width="88" height="88" alt="CommitScape">
</p>

<h1 align="center">CommitScape</h1>

<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a></p>

将 GitHub、Gitee 和 GitCode 的提交记录生成滚动 UTC 时间窗口内的贪吃蛇动画（默认 365 天）。两种 GIF 主题都显示统计窗口长度、累计提交数及蛇已经吃掉的提交数。

## 水晶矩阵 · GIF

![xie480 在 GitHub 上 356 天提交记录的水晶矩阵动画](assets/crystal-matrix.gif)

预览使用 xie480 的 356 天 GitHub 记录。设置 `WINDOW_DAYS: "356"` 并在 GIF 路径后附加 `?theme=crystal-matrix`，即可获得相同布局。

## 经典网格 · SVG 和 GIF

![经典贡献日历与贪吃蛇](assets/classic.gif)

此 Action 生成静态文件，无需部署图片服务即可在 GitHub 个人主页 README 中使用。通过定时工作流刷新图片并提交到个人主页仓库。

## 在 GitHub 个人主页显示动画

创建与 GitHub 用户名完全同名的公开仓库，然后添加 `.github/workflows/contribution-snake.yml`：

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

### 水晶矩阵

手动触发的 [Verify Crystal Matrix 工作流](.github/workflows/crystal-matrix.yml) 接受 1–366 天的窗口，在 Ubuntu 上检查本地 Docker Action 的 GIF 和经典 SVG。它仅有只读仓库权限，不发布文件。

要在上述定时工作流中使用水晶主题，请将其 `outputs` 块替换为以下内容。提交步骤和主页 README 中使用相同的文件路径：

```yaml
outputs: |
  /github/workspace/dist/multisource-snake.gif?theme=crystal-matrix
```

每个输出独立选择主题。不指定 `theme` 或使用 `theme=classic` 即可使用原始 SVG 和 GIF。水晶矩阵需要 GIF，且使用独立于经典调色板及颜色选项的固定材质。

1254 × 413 动画在首次经过时记录每天的提交数；返回途中已吃掉的计数保持为总数，下一轮开始时重置。每列代表一周，周日位于后方。活跃日期按当天提交量相对最高活跃日的对数比例升高。蛇沿着与经典主题相同的路线前进，留下更长的发光轨迹；蛇返回起点时水晶重新出现。CPU 渲染无需图片服务、GPU 或系统字体。

### 配置仓库 Secrets 和 Variables

请在**包含工作流的个人主页仓库**中配置，不要在 `CommitScape` Action 仓库中配置。例如 https://github.com/xie480 的个人主页仓库是 `xie480/xie480`。

GitHub 仓库设置路径：

1. 打开个人主页仓库，点击仓库标签栏的 **Settings**。如果标签栏隐藏了该入口，打开仓库的 `…` 菜单并选择 **Settings**。
2. 在左侧找到 **Security and quality**，展开 **Secrets and variables** 后点击 **Actions**。
3. 页面标题为 **Actions secrets and variables**。选择顶部 **Secrets** 或 **Variables** 标签，再使用下方 **Repository** 区域；此工作流未声明环境。

添加 GitCode Token：

1. 选择 **Secrets**。
2. 在 **Repository secrets** 下点击 **New repository secret**。
3. 在 **Name** 中输入 `GITCODE_TOKEN`。
4. 在 **Secret** 中粘贴你在 GitCode 创建的个人访问令牌，再点击 **Add secret**。

不要将令牌放入 Variables、工作流 YAML、README 或聊天。仅在你希望包含 Gitee 且有 Gitee 令牌时，以相同方式添加 `GITEE_TOKEN`。GitHub 中的 Secret 值只可写入；设置页只显示名称，不显示其值。

添加 GitCode 用户名：

1. 返回 **Actions secrets and variables**，选择 **Variables**。
2. 在 **Repository variables** 下点击 **New repository variable**。
3. 在 **Name** 输入 `GITCODE_USER`，在 **Value** 输入 GitCode 用户名，再点击 **Add variable**。

如需 Gitee，以相同方式添加 `GITEE_USER`。使用各平台的真实用户名，可能与 GitHub 用户名不同。GitHub 要求变量名只包含字母、数字、下划线，不以数字或 `GITHUB_` 开头，这些名称符合规则。用户名为空时 Action 跳过该平台。GitHub 用户名已经由工作流中的 `${{ github.repository_owner }}` 提供。

| 平台 | 仓库 Variable | 仓库 Secret | 启用该平台是否必需 |
| --- | --- | --- | --- |
| GitHub | 无 | 公共数据无需额外配置，使用自动提供的 `GITHUB_TOKEN` | 是，工作流已配置 `GITHUB_USER` 和 `GITHUB_TOKEN` |
| GitCode | `GITCODE_USER` | `GITCODE_TOKEN` | 两项均必需 |
| Gitee | `GITEE_USER` | `GITEE_TOKEN` 可选 | 用户名必需，令牌可选 |

不要创建名为 `GITHUB_TOKEN` 的 Secret：GitHub Actions 为每次运行提供 `${{ secrets.GITHUB_TOKEN }}`。若需包含私有 GitHub 贡献，创建具有 `read:user` 权限的独立个人访问令牌，保存为 `GH_CONTRIBUTION_TOKEN`，然后将工作流输入改为 `GITHUB_TOKEN: ${{ secrets.GH_CONTRIBUTION_TOKEN }}`。

### 添加并运行工作流

在个人主页仓库中，从 **Code → Add file → Create new file** 创建 `.github/workflows/contribution-snake.yml`。如果 `.github/workflows` 已存在，在文件名字段输入完整路径，粘贴上面的工作流。如果你维护其他 Fork，在 `uses` 行更新所有者及分支。将新文件提交到主页仓库的默认分支以使 GitHub 注册该工作流。

首次运行时，打开仓库的 **Actions** 标签，选择 **Update multi-source contribution snake**，点击 **Run workflow**，在包含工作流文件的分支上启动。工作流启用了 `workflow_dispatch` 供手动运行，`schedule` 用于每日刷新。成功后，Action 写入 `dist/multisource-snake.gif`，最后一步将其提交至个人主页仓库。

示例使用 `xie480/CommitScape@v1.0.0`。若希望将 Action 固定到已审查版本，请用完整 commit SHA 替换 `v1.0.0`。

### 在个人主页 README 中展示

保留个人主页仓库根目录的 `README.md` 中其他内容，在希望展示动画的位置插入：

```markdown
![Last 365 days of GitHub, Gitee, and GitCode commits; the animation shows commits eaten](./dist/multisource-snake.gif)
```

若已存在老版贪吃蛇，请替换其图片源，避免重复展示。路径相对于个人主页仓库根目录；定时工作流会刷新图片。README 图片无法提供用户控制的年份选择器；此 GIF 始终展示最近滚动 365 天。

## Action 输入

| 输入 | 必需 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `GITHUB_USER` | 是 | — | 要查询的 GitHub 账号 |
| `GITHUB_TOKEN` | 是 | — | GitHub GraphQL 令牌 |
| `GITEE_USER` | 否 | — | Gitee 账号，为空时跳过 |
| `GITEE_TOKEN` | 否 | — | 可选 Gitee API 令牌 |
| `GITCODE_USER` | 否 | — | GitCode 账号，为空时跳过 |
| `GITCODE_TOKEN` | 否 | — | 设置 GitCode 用户名后必需 |
| `WINDOW_DAYS` | 否 | `365` | 1–366 天滚动 UTC 时间窗口 |
| `outputs` | 是 | — | 每行一个输出路径，支持 `.svg` 与 `.gif` |

## 选择主题与输出格式

```yaml
outputs: |
  /github/workspace/dist/multisource-snake.gif?theme=crystal-matrix
  /github/workspace/dist/dark.svg?palette=github-dark
  /github/workspace/dist/ocean.gif?color_snake=orange&color_dots=#bfd6f6,#8dbdff,#64a1f4,#4b91f1,#3c7dd9
```

生成多个文件时，把新增路径也写进工作流的 `git add`。README 引用实际文件名，去掉问号和参数。经典模式的五种颜色依次对应零提交和从低到高的四档活跃度。

## 统计与数据说明

- 热图强度及总数按已启用平台每天的提交量计算。
- GitHub 每日提交记录会与区间总数核对。若 API 返回的仓库覆盖范围不完整，则生成失败，而不是发布不完整总数。
- GitCode 和 Gitee 事件通过分页获取。API 令牌通过请求头发送，不写入日志或请求 URL。
- 镜像到多个平台的提交可能计数多次；总数为各平台相加，而非跨平台去重统计。
- GitHub 自带的 `GITHUB_TOKEN` 可能不包含私有贡献。如果主页开启私有贡献计数，请使用有 `read:user` 权限的令牌。

## Gitee 网络故障排查

如果获取 Gitee 时日志以 `fetch failed` 结束，说明请求未收到 HTTP 响应。这和 `401` 或 `403` HTTP 状态不同；仅凭此日志无法确定是否为 DNS、TLS、超时或连接重置问题。Action 对网络层故障最多重试三次，有可用的内部网络原因和错误码则输出，不输出请求 URL 或令牌。所有重试失败后，请检查最终错误原因码；若为 HTTP 状态则该错误源自 API 响应，应另行诊断。

图片提交失败时，检查 `contents: write` 和默认分支保护规则。

## 开发

```sh
yarn install
yarn test
yarn type
yarn build:action
```

Docker Action 从所选版本的 `Dockerfile` 构建。

## 致谢

CommitScape 从 [Zqzqsb/MultiSourceSnake](https://github.com/Zqzqsb/MultiSourceSnake) 演进而来。感谢 [Platane/snk](https://github.com/Platane/snk) 提供原始贪吃蛇动画创意与实现。详见 [MIT 许可证](LICENSE)。
