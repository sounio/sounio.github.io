# Sounio 编辑指南

网站在 [sounio.github.io](https://sounio.github.io/)。这里是 Astro 源码。线上站点由 GitHub Actions 从 main 构建。根目录下原先的 index.html 是迁移前的快照，更新内容请编辑 press/src/content。

## 发一篇文章

在 src/content 里添加 UTF-8 的 .md 或 .mdx 文件。文件名使用小写字母、数字和短横线，发布后尽量保持不变。下面的示例可存为 first-note.md。

```md
---
title: 海面的距离
kind: 文章
date: "2026-12-22"
tag: 随笔
intro: 天色变化时，远处的浪先消失。
plate: canvas-sea
draft: true
---

## 远处的浪

这里写正文。
```

- 文章使用 /writing/文件名/，作品使用 /projects/文件名/。关于和近况分别维护在 about.md 和 now.md。
- 二级标题自动进入目录。插图可省略，或在 public/plates 中加入正方形白底 WebP，用 plate 指定不含扩展名的文件名。
- draft 为 true 时不会进入站点、订阅和搜索结果。**仓库是公开的，私人草稿请保留在本地并避免提交。**
- 完成后移除 draft 字段。主分支更新会触发构建，构建通过后发布。新内容会进入目录、RSS、搜索和站点地图。
- 只编译可信来源的 Markdown 和 MDX。包含交互的页面使用单独的 Astro 组件。海浪实验有七个对应的章节，修改结构时同步检查 public/coast.js 和 check.mjs。
- GitHub Pages 仍保留旧站 /old/、/archives/、2023 年的文章和 /tidelines/。链接 #iris、#canvas-sea、#galatea、#tidelines-notes 仍可打开。旧站由工作流从仓库根目录复制。

## 本地预览

进入 press 目录执行以下命令。建议用 Node.js 22 的最新维护版。

```sh
npm ci
npm run build
node check.mjs
npm run preview
```

只预览新版时不需要旧站目录。查看完整站点时，按工作流的复制步骤将原博客等资源合并到 dist。完整静态包可以在包含 index.html 的根目录执行 `python3 -m http.server 8080`，访问 http://localhost:8080/。

## 素材

插图以生成的自然史版画为底稿，山水和岸边由 Canvas 绘制。字标由 Newsreader 字形调整生成。字体及许可位于 public/fonts，封面生成使用同一套思源宋体子集，新增汉字可回退至系统字体。鸢尾花数据为 Fisher 的 Iris 数据集，取自 [scikit-learn](https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/datasets/data/iris.csv)，可参阅 [UCI 数据说明](https://doi.org/10.24432/C56C76)。语音时序仅作原理模拟。

## 云端画册与光线

首页时钟可以选择清晨、白天、黄昏、深夜和四种配色。分享链接用 phase、palette、rain 三个参数还原预设，切换回「跟随本地时间」即可恢复自动变化。公开链接示例为 [朱红与群青的黄昏](https://sounio.github.io/?phase=dusk&palette=cobalt&rain=0)。

画册由 src/Album.astro 和 public/album.js 实现。点击时钟菜单或页脚的「云端画册」时才读取专用 API 的 /album，保存时仅发送时段、配色和晴雨。所有访客共用 32 种预设，数据库按组合去重。画面在浏览器重新绘制，不上传截图。鸢尾花文章由 src/Iris.astro 实现，仅在点击云端验证时向 /iris 发送两项尺寸和近邻数。

如果主机暂时不可用，仍可看文章、切换日夜、复制链接和拖动花瓣。提交超时请先刷新核对。预览时可设置 PUBLIC_SOUNIO_API 为本地服务的完整根地址（含 /api/sounio/v1，无尾斜线），同时在 API 端配置 SITE_ORIGIN。生产地址变动时一并更新 Layout.astro 和 Top.astro。详见 [后端部署](../backend/README.md)。
