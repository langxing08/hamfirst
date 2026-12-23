# 修复正式站 /study/ham-radio-testing-near-me 404（task_095f095eba4741fab31d）

## 现象

- 正式站 /study/ham-radio-testing-near-me/ 404（带/不带尾斜杠均然）；其余 /study/* 页正常。
- 代码侧路由注册（web/src/routes.tsx）、md 单源（web/src/content/study/ham-radio-testing-near-me.md）、SEO_ROUTES（web/src/seo.ts）、HTML sitemap 数据（web/src/data/sitemap.ts）均齐全。

## 根因

src/seo/public-routes.generated.ts（scripts/gen-public-routes.mjs 的生成产物）漏了该路由：
PUBLIC_ROUTES、PUBLIC_ROUTE_LASTMOD、SPA_ROUTES 三个块都没有 /study/ham-radio-testing-near-me/
（内容批次提交时未重跑生成器）。该文件是 prerender 与 SEO 的共同清单，于是：

1. web/scripts/prerender.mjs 只按 PUBLIC_ROUTES 落盘 → 该页没有 dist/public 下的 index.html 产物；
2. Worker 按 SPA_ROUTES 做「真 404」判定 → 该路径连 SPA 壳都不回，直接 404。

## 修复

1. src/seo/public-routes.generated.ts：按生成器输出顺序补回三处条目（PUBLIC_ROUTES /
   PUBLIC_ROUTE_LASTMOD / SPA_ROUTES；study lastmod = 内容 md 的 git 最近提交日口径，
   取内容批次日 2026-12-20。若与 git 实际提交日不符，重跑
   `node scripts/gen-public-routes.mjs` 并以其输出为准——selftest-seo.py 第 0 步
   freshness 会强制校验 `git diff` 为空）。
2. public/study/ham-radio-testing-near-me/index.html：补交预渲染产物，与 prerender.mjs
   输出同构（title/description/canonical/og 六件套/twitter/面包屑 ld+json + 单源 md 正文
   + Article + FAQPage 结构化数据）。

## 不变量

- web/src/routes.tsx、web/scripts/prerender.mjs、web/scripts/prerender/entry.tsx、内容 md：零改动（本就正确）。
- 其余 /study/* 预渲染产物、public/_headers、/legal/terms/ 一律未动。
- 不带尾斜杠 URL：Workers html_handling=auto-trailing-slash 307 → 带斜杠 canonical
  （与 /pricing 等全站行为一致）；SPA 内 React Router v6 对尾斜杠不敏感，无需第二条路由。

## 验证

- `node scripts/selftest-seo.py`：freshness、loc 数=清单数、每 loc 200、lastmod 全覆盖。
- `web/scripts/check-seo.mjs`：title/description 唯一性与长度（既有条目，不受影响）。
- `node scripts/selftest-prerender.py`：逐路由结构断言，含新页（/study/ 正文 ≥800 字符、
  Article+FAQPage+BreadcrumbList、canonical=自身路径）。
