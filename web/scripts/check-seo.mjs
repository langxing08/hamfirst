// R9.3 自检：title/description 唯一性+长度+禁词（npm run verify:seo）
// seo.ts 是 TS+React 模块，先用 esbuild 打成纯 ESM 再导入检查。
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { rm } from 'node:fs/promises'

const tmp = fileURLToPath(new URL('../.seo-check-tmp.mjs', import.meta.url))
await build({
  entryPoints: [fileURLToPath(new URL('../src/seo.ts', import.meta.url))],
  bundle: true,
  format: 'esm',
  outfile: tmp,
  define: { 'import.meta.env': 'undefined' },
})
const { SEO_ROUTES } = await import(tmp)
await rm(tmp)

const BANNED = ['always free', 'forever', 'unlimited', 'stay free']
let fail = 0
const titles = [], descs = []
for (const [key, m] of Object.entries(SEO_ROUTES)) {
  titles.push([key, m.title]); descs.push([key, m.description])
  if (m.title.length > 60) { console.log(`FAIL title>60 (${m.title.length}) ${key}: ${m.title}`); fail++ }
  if (m.description.length > 160) { console.log(`FAIL desc>160 (${m.description.length}) ${key}`); fail++ }
  const low = (m.title + ' ' + m.description).toLowerCase()
  for (const b of BANNED) if (low.includes(b)) { console.log(`FAIL banned "${b}" in ${key}`); fail++ }
}
for (const [list, field] of [[titles, 'title'], [descs, 'description']]) {
  const seen = new Map()
  for (const [k, v] of list) {
    if (seen.has(v)) { console.log(`FAIL dup ${field}: ${seen.get(v)} vs ${k} -> "${v}"`); fail++ }
    seen.set(v, k)
  }
}
// 动态考试页组合出来的 title 也须 ≤60 且唯一
const LEVELS = ['Technician Practice Exam', 'General Practice Exam', 'Amateur Extra Practice Exam']
for (const h1 of LEVELS) {
  const t = `${h1} — Real FCC Questions | HamFirst`
  if (t.length > 60) { console.log(`FAIL dyn title>60 (${t.length}): ${t}`); fail++ }
  if (titles.some(([, v]) => v === t)) { console.log(`FAIL dyn dup title: ${t}`); fail++ }
}
console.log(fail === 0
  ? `SEO copy OK — ${Object.keys(SEO_ROUTES).length} routes, titles/descriptions unique & within limits, no banned words`
  : `${fail} failures`)
process.exit(fail === 0 ? 0 : 1)
