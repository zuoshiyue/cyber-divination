# 部署到 GitHub Pages

本项目是**纯静态站点**，无需构建、无后端、无依赖。仓库内的静态文件即为最终产物，可直接由 GitHub Pages 托管。

- 仓库地址：`https://github.com/zuoshiyue/cyber-divination`
- 默认分支：`main`
- 部署后访问地址：`https://zuoshiyue.github.io/cyber-divination/`

> 项目内所有资源均使用**相对路径**引用（如 `assets/css/main.css`），因此可正常运行在 `https://<用户名>.github.io/<仓库名>/` 这类子目录下，无需修改代码。`.nojekyll` 文件已存在，用于禁用 Jekyll 处理，避免以 `_` 开头的文件被忽略。

---

## 方式一：仓库设置（推荐，最简单）

1. 将代码推送到 GitHub（见文末「更新发布」）。
2. 打开仓库页面 → **Settings** → 左侧 **Pages**。
3. **Build and deployment → Source** 选择 **Deploy from a branch**。
4. **Branch** 选择 `main`，目录选择 `/ (root)`，点击 **Save**。
5. 等待约 1 分钟，页面顶部会显示站点地址：`https://zuoshiyue.github.io/cyber-divination/`。

---

## 方式二：使用 GitHub CLI 一键开启

已安装并登录 `gh` 时，可直接用命令行配置 Pages：

```bash
# 确认已登录
gh auth status

# 从 main 分支根目录发布 Pages
gh api -X POST repos/zuoshiyue/cyber-divination/pages \
  -f source[branch]=main \
  -f source[path]=/

# 查看发布状态与站点地址
gh api repos/zuoshiyue/cyber-divination/pages
```

如需后续更新来源：

```bash
gh api -X PUT repos/zuoshiyue/cyber-divination/pages \
  -f source[branch]=main -f source[path]=/
```

---

## 方式三：GitHub Actions（可选，自动化）

在仓库中新建 `.github/workflows/deploy.yml`，推送后自动发布：

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: .          # 静态文件位于仓库根目录
      - id: deployment
        uses: actions/deploy-pages@v4
```

随后在 **Settings → Pages → Source** 选择 **GitHub Actions** 即可。

---

## 更新发布

任何静态文件的改动，只需推送到 `main` 分支，Pages 会自动重新构建并生效：

```bash
git add -A
git commit -m "update"
git push origin main
```

> 若首次推送遇到网络超时，请确认本地代理可用，并为 git 设置代理：
> ```bash
> export https_proxy=http://127.0.0.1:10808 http_proxy=http://127.0.0.1:10808 all_proxy=socks5://127.0.0.1:10808
> ```

---

## 自定义域名（可选）

1. **Settings → Pages → Custom domain** 填入你的域名并保存。
2. 按提示在域名服务商处添加 CNAME 记录指向 `zuoshiyue.github.io`。
3. 勾选 **Enforce HTTPS**。

---

## 常见问题

| 现象 | 原因与处理 |
| --- | --- |
| 访问显示 404 | Pages 尚未构建完成，或 Branch/目录未选对；到 **Actions** 或 **Pages** 页查看构建状态。 |
| 页面能开但样式/脚本 404 | 通常是把资源改成了以 `/` 开头的绝对路径；本项目全部使用相对路径，请保持相对引用。 |
| 以 `_` 开头的文件丢失 | 缺少 `.nojekyll`；本项目已包含该文件，请勿删除。 |
| 部署后仍是旧内容 | 等待构建完成，或强制刷新浏览器（`Cmd/Ctrl + Shift + R`）清除缓存。 |
| 数据会丢失吗 | 起卦历史保存在浏览器 `localStorage`（键名 `cyber_divination_history_v1`），仅存在于当前浏览器，不会上传服务器。 |
