#!/usr/bin/env node
/**
 * gen-public-routes.mjs — R9.2 SEO 路由清单生成器（唯一真源 = 前端路由表）
 *
 * 从 web/src/routes.tsx 的路由表（R17.3 起与 main.tsx 拆分，SSR 预渲染与 SPA 共用）提取公开可索引 URL，
 * 生成 src/seo/public-routes.generated.ts 供 Worker /sitemap.xml 使用。
 * 纪律（R9.2 任务卡）：清单不许手抄两份 —— 改路由表后必须重跑本脚本再提交。
 *
 * 排除/展开规则（SEO 语义，写死在此单一位置）：
 *   1. 通配路由（`*`、`/log/*`）与 404 兜底 → 不入 sitemap
 *   2. 客户端重定向（element=<Navigate>，如 /log/、/practice-exam/）→ 不入 sitemap
 *      （规范 URL 即其重定向目标，重复收录无意义）
 *      例外：HUB_FORCE_INCLUDE（R17.1 老板批 /practice-exam/ hub 入 sitemap）
 *   3. 私有/交易页：/account/*、/checkout/* → 不入 sitemap
 *   4. 登录专属页：/practice-exam/:level/review/（R8.10 注释明示登录专属）→ 不入
 *   5. 参数路由 :level → 按 web/src/data/exams.ts 的 EXAM_LEVELS 展开
 *      （真源单一：等级清单从该文件解析，不在此手抄）
 *
 * R17.1 追加产出：
 *   - PUBLIC_ROUTE_LASTMOD：每条公开路由的真实 <lastmod>（YYYY-MM-DD）
 *       study 页 = 内容 md 文件最近修改日；其余 = 路由组件源文件最近修改日
 *       （hub 强制项 = 其重定向目标页组件）。日期取 git 最近提交日；工作区未提交改动
 *       （含未跟踪新文件）= 当天。勿用部署时间冒充。
 *   - SPA_ROUTES：全部非通配 SPA 路由（含私有/重定向/:level 展开）—— Worker 真 404
 *       判定用：命中 → 回 SPA 壳 200；未命中 → 404（R17.1）。
 *
 * 用法：node scripts/gen-public-routes.mjs   （CI/自测 freshness 检查依赖 git diff 为空）
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PROJ = join(dirname(fileURLToPath(import.meta.url)), "..");
const WEB_SRC = join(PROJ, "web/src");
const MAIN = readFileSync(join(WEB_SRC, "routes.tsx"), "utf8");
const EXAMS = readFileSync(join(WEB_SRC, "data/exams.ts"), "utf8");

// —— 等级真源解析：export const EXAM_LEVELS: ExamLevel[] = ['technician', 'general', 'extra'] ——
const lv = EXAMS.match(/EXAM_LEVELS[^=]+=\s*\[([^\]]*)\]/);
if (!lv) throw new Error("EXAM_LEVELS not found in web/src/data/exams.ts");
const LEVELS = [...lv[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
if (LEVELS.length === 0) throw new Error("EXAM_LEVELS parsed empty");

// —— 组件名 → 源文件（lastmod 真源）：import { A, B } from './pages/...' ——
const componentFile = new Map();
for (const m of MAIN.matchAll(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g)) {
  const base = join(WEB_SRC, m[2]);
  const file = [`${base}.tsx`, `${base}.ts`].find((f) => existsSync(f));
  for (const name of m[1].split(",").map((s) => s.trim()).filter(Boolean)) {
    if (file) componentFile.set(name, file);
  }
}

// —— 路由表解析：{ path: '...', element: <X /> } 或 { path: '...', element: <Navigate to="..." /> } ——
const entries = [
  ...MAIN.matchAll(/\{\s*path:\s*'([^']*)'\s*,\s*element:\s*<(\w+)(?:\s+to="([^"]*)")?/g),
].map((m) => ({ path: m[1], element: m[2], to: m[3] ?? null }));
if (entries.length < 40) throw new Error(`route table parse suspicious: only ${entries.length} entries`);

const PRIVATE_PREFIXES = ["/account/", "/checkout/"]; // R9.2 任务卡点名排除
/** R17.1：老板批 /practice-exam/ hub 入 sitemap（路由表里是 Navigate，默认排除项的显式例外） */
const HUB_FORCE_INCLUDE = new Set(["/practice-exam/"]);
const STUDY_ELEMENT = "StudyArticlePage";

// —— git 日期工具 ——
const git = (args) => execFileSync("git", args, { cwd: PROJ, encoding: "utf8" }).trim();
const now = new Date();
const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const rel = (abs) => abs.slice(PROJ.length + 1);

/** 文件是否在工作区有未提交改动/未跟踪（此时"最近修改日"就是今天） */
function isDirty(relFile) {
  return git(["status", "--porcelain", "--", relFile]) !== "";
}

/** 一组源文件的最近修改日：任一 dirty → 今天；否则取各文件 git 最近提交日的最大值 */
function lastModified(relFiles) {
  let max = "";
  for (const f of relFiles) {
    if (isDirty(f)) return TODAY;
    const d = git(["log", "-1", "--format=%cs", "--", f]);
    if (d > max) max = d;
  }
  return max || TODAY;
}

const routes = [];
const dropped = [];
for (const e of entries) {
  let why = null;
  if (e.path.includes("*")) why = "wildcard/404";
  else if (e.element === "Navigate" && !HUB_FORCE_INCLUDE.has(e.path)) why = "redirect";
  else if (PRIVATE_PREFIXES.some((p) => e.path === p || e.path.startsWith(p))) why = "private/trade";
  else if (e.path.endsWith("/review/")) why = "login-exclusive";
  if (why) {
    dropped.push(`${e.path} (${why})`);
    continue;
  }
  if (e.path.includes(":level")) {
    for (const level of LEVELS) routes.push(e.path.replace(":level", level));
  } else {
    routes.push(e.path);
  }
}

// —— lastmod 真源映射（route path → 源文件相对路径数组） ——
const lastmodSources = new Map();
for (const e of entries) {
  if (e.path.includes("*")) continue;
  const paths = e.path.includes(":level") ? LEVELS.map((l) => e.path.replace(":level", l)) : [e.path];

  if (e.element === STUDY_ELEMENT) {
    // study 页：内容 md（路由末段 = 文件名）为 lastmod 真源
    for (const p of paths) {
      const md = join(WEB_SRC, "content/study", p.replace(/\/$/, "").split("/").pop() + ".md");
      if (!existsSync(md)) throw new Error(`study content missing for ${p}: ${md}`);
      lastmodSources.set(p, [rel(md)]);
    }
    continue;
  }

  let file;
  if (e.element === "Navigate") {
    // hub 强制项：取重定向目标页的组件源文件（落页即其内容）
    // 目标可能是 :level 展开形态（/practice-exam/technician/）→ 反查模板路由
    const target = entries.find((x) => [x.path, ...LEVELS.map((l) => x.path.replace(":level", l))].includes(e.to));
    file = target && componentFile.get(target.element);
    if (!file) throw new Error(`hub ${e.path}: redirect target component not found (${e.to})`);
  } else {
    file = componentFile.get(e.element);
    if (!file) throw new Error(`component source not found for <${e.element} /> (${e.path})`);
  }
  for (const p of paths) lastmodSources.set(p, [rel(file)]);
}

const lastmod = {};
for (const r of routes) {
  const files = lastmodSources.get(r);
  if (!files) throw new Error(`no lastmod source for ${r}`);
  lastmod[r] = lastModified(files);
}

// —— SPA 全量路由（真 404 判定用）：非通配 + :level 展开；重定向项保留（/practice-exam/ 回壳，/log/* 由 Worker 前缀 301 承接） ——
const spaRoutes = [];
for (const e of entries) {
  if (e.path.includes("*")) continue;
  if (e.path.includes(":level")) for (const level of LEVELS) spaRoutes.push(e.path.replace(":level", level));
  else spaRoutes.push(e.path);
}

const body = `/**
 * AUTO-GENERATED by scripts/gen-public-routes.mjs — 禁止手改。
 * 真源：web/src/routes.tsx 路由表（等级展开真源 web/src/data/exams.ts EXAM_LEVELS）。
 * 改路由表/页面源文件/内容 md 后重跑生成器并提交，否则 selftest freshness 检查失败。
 * 排除项：通配/404、客户端重定向（例外 HUB_FORCE_INCLUDE）、/account/*、/checkout/*、登录专属 review 页。
 * R17.1：PUBLIC_ROUTE_LASTMOD=真实 <lastmod>（git 最近提交日，未提交改动=当天；study=内容 md）；
 *        SPA_ROUTES=全部非通配 SPA 路由（Worker 真 404 判定）。
 */
export const PUBLIC_ROUTES: readonly string[] = [
${routes.map((r) => `  "${r}",`).join("\n")}
];

export const PUBLIC_ROUTE_LASTMOD: Readonly<Record<string, string>> = {
${routes.map((r) => `  "${r}": "${lastmod[r]}",`).join("\n")}
};

export const SPA_ROUTES: readonly string[] = [
${spaRoutes.map((r) => `  "${r}",`).join("\n")}
];
`;

writeFileSync(join(PROJ, "src/seo/public-routes.generated.ts"), body);
const dates = Object.values(lastmod).sort();
console.log(`public routes: ${routes.length} URLs (+ ${spaRoutes.length} SPA routes for 404 gating)`);
console.log(`lastmod range: ${dates[0]} .. ${dates[dates.length - 1]}`);
console.log(`dropped:\n  ${dropped.join("\n  ")}`);
