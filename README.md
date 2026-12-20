# Crabapple23.github.io

基于 GitHub Pages 搭建的个人主页：<https://crabapple23.github.io>

## 目录结构

- `index.html`：主页结构与内容（个人简介、精选项目、技术栈、联系方式）
- `style.css`：页面样式（支持跟随系统与手动切换浅色/深色主题）
- `script.js`：主题切换与页脚年份更新逻辑
- `.nojekyll`：告知 GitHub Pages 直接发布静态文件，跳过 Jekyll 构建

## 本地预览

直接用浏览器打开 `index.html`，或在项目目录运行任意静态服务器，例如：

```powershell
python -m http.server 8080
```

## 更新并发布到 GitHub Pages

修改文件后，提交并推送到 `main` 分支即可自动更新线上站点：

```powershell
git add .
git commit -m "update: 更新主页内容"
git push
```
