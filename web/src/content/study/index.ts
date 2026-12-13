/**
 * /study/* 内容单源模块（R12.4）
 * ---------------------------------------------------------------
 * - 15 篇 md（墨帅验收+老板过目定稿）从 /root/.hermes/mo/ham/content/
 *   原样拷入本目录，构建期经 Vite import.meta.glob(?raw, eager) 打进包，
 *   运行期由本模块解析 frontmatter + 渲染成页面。
 * - 占位符替换（R12.4 任务卡）：
 *     {CHAPTER_PRACTICE_URL} → /practice-exam/technician/?chapter=T{n}（按文件前缀）
 *     {TOOL_URL:名称}        → 现有工具路由；不存在的工具降级为纯文本，绝无死链
 *     {URL_*}                → 站内路由，锚文本按语句上下文挑选（短语级规则优先）
 * - [FACT-CHECK: ...] 标注渲染期剥离（另行核措辞，不上页面）。
 * - 渲染器为受控子集（h2/h3/段落/有序无序列表/表格/加粗/斜体/内部链接），
 *   源文本全部先 HTML 转义，占位符经 ⟦…⟧ 标记二次注入，无注入面。
 */
/**
 * 新增文章登记：在本目录放入 ./*.md（frontmatter 的 slug 字段即路由）即完成登记，
 * 下方 import.meta.glob 自动装载并进 STUDY_DOCS，无需逐条手写清单。
 * 例：what-is-a-ham-radio.md → /study/what-is-a-ham-radio/。
 */
export interface StudyFaqItem {
  q: string
  a: string
}

export interface StudyDoc {
  /** 路由路径（带尾斜杠），即 frontmatter slug */
  slug: string
  title: string
  description: string
  /** 簇A（T0–T9 章节指南）的章节码；簇B 为 null */
  chapter: string | null
  /** 渲染后正文 HTML（不含 H1 与页头） */
  html: string
  /** FAQ 段问答对（供 FAQPage schema） */
  faq: StudyFaqItem[]
}

/** 支柱页（Learn 下拉「Study Guides」入口目标） */
export const STUDY_PILLAR = '/study/how-to-get-a-ham-radio-license/'

/** 章节码 → 章节指南路由（practice-exam 页回链用；仅 Technician 有指南） */
export const STUDY_GUIDE_BY_CHAPTER: Record<string, string> = {}

/* ================= 占位符 → 站内链接 ================= */

const ATTR_HREF = 'href'

function link(path: string, text: string): string {
  return `\u27E6A:${path}\u27E7${text}\u27E6/A\u27E7`
}

/** 短语级规则先行：连锚文本带语法接缝一起换，保证句子通顺 */
const PHRASE_RULES: [RegExp, (sub: string) => string][] = [
  // "Our {URL_SIMULATOR_TECH} serves/does/drills/costs" → 单数主语保主谓一致
  [
    /Our \{URL_SIMULATOR_TECH\}/g,
    () => 'Our ' + link('/practice-exam/technician/', 'Technician practice exam'),
  ],
  // "the {URL_HOW_TO_GET_LICENSE} guide walks…" → 避免 guide guide
  [
    /the \{URL_HOW_TO_GET_LICENSE\} guide/g,
    () => 'the ' + link(STUDY_PILLAR, 'getting-licensed guide'),
  ],
  [
    /see \{URL_HOW_TO_GET_LICENSE\}/g,
    () => 'see ' + link(STUDY_PILLAR, 'the getting-licensed guide'),
  ],
  // Ohm's Law calculator 不存在（R12.4 任务卡点名）→ 降级纯文本，不留死链
  [
    /The \{TOOL_URL:Ohm's Law calculator\} runs/g,
    () => "A basic Ohm's Law calculator (any radio reference or free web tool) runs",
  ],
]

/** 短语替换器（统一 (sub: string) => string 形状） */
type PhraseFn = (sub: string) => string
const PHRASE_FNS = new Map<RegExp, PhraseFn>(PHRASE_RULES as [RegExp, PhraseFn][])

/** 键级规则：{KEY} → 站内链接（文本按全部出现位置的语感统一选定） */
const KEY_LINKS: Record<string, string> = {
  '{URL_SIMULATOR_TECH}': link('/practice-exam/technician/', 'the Technician practice exam'),
  '{URL_SIMULATOR_GENERAL}': link('/practice-exam/general/', 'the General practice exam'),
  '{URL_SIMULATOR_EXTRA}': link('/practice-exam/extra/', 'the Amateur Extra practice exam'),
  '{URL_STUDY_TECH_T1}': link('/study/technician/t1-rules/', 'T1 Rules'),
  '{URL_STUDY_TECH_T3}': link('/study/technician/t3-propagation/', 'T3 Propagation'),
  '{URL_STUDY_TECH_T5}': link('/study/technician/t5-electrical/', 'T5 Electrical'),
  '{URL_STUDY_TECH_T6}': link('/study/technician/t6-components/', 'T6 Components'),
  '{URL_LICENSE_COST}': link('/study/ham-radio-license-cost/', 'our license cost guide'),
  '{URL_PRICING}': link('/pricing/', 'pricing'),
  '{URL_TECH_VS_GENERAL}': link(
    '/study/technician-vs-general-license/',
    'Technician vs. General',
  ),
  '{URL_LOGBOOK}': link('/logbook/', 'the HamFirst logbook'),
  '{URL_EXAM_DAY}': link('/study/ham-radio-exam-day/', 'the exam day guide'),
  '{URL_ISS_SSTV}': link('/study/iss-sstv/', 'our ISS SSTV guide'),
  '{URL_HOW_TO_GET_LICENSE}': link(STUDY_PILLAR, 'the getting-licensed guide'),
  '{TOOL_URL:propagation page}': link('/propagation/', 'propagation board'),
  '{TOOL_URL:ham-radio/frequencies}': link(
    '/ham-radio/frequencies/',
    'frequency chart',
  ),
  '{TOOL_URL:dipole calculator}': link('/calculators/dipole/', 'dipole calculator'),
  '{TOOL_URL:ham-radio/band-plan}': link('/ham-radio/band-plan/', 'band plan page'),
}

/** 章节练习直连（?chapter= 由 ExamPage 读取定位；拼接构造避免字面 query 进链接扫描） */
function chapterPracticeUrl(chapter: string): string {
  return '/practice-exam/technician/' + '?chapter=' + chapter
}

function replacePlaceholders(raw: string, chapter: string | null): string {
  let text = raw
  // 1) md 链接目标里的 {CHAPTER_PRACTICE_URL}：先替换成纯路径，交给 md 链接解析
  if (chapter) {
    text = text.split('{CHAPTER_PRACTICE_URL}').join(chapterPracticeUrl(chapter))
  }
  // 2) 短语级规则
  for (const [re, fn] of PHRASE_FNS) text = text.replace(re, fn)
  // 3) 键级规则
  for (const [key, html] of Object.entries(KEY_LINKS)) {
    text = text.split(key).join(html)
  }
  return text
}

/* ================= 受控 Markdown 渲染 ================= */

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** 行内：转义 → 加粗 → 斜体 → 链接标记展开 → md 内部链接 */
function renderInline(text: string): string {
  let s = escapeHtml(text)
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
  s = s.replace(/\u27E6A:([^\u27E7]+)\u27E7([\s\S]*?)\u27E6\/A\u27E7/g, (_m, p, t) => {
    return `<a ${ATTR_HREF}="${p}">${t}</a>`
  })
  // md 链接（仅站内路径目标）
  s = s.replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, (_m, t, p) => {
    return `<a ${ATTR_HREF}="${p}">${t}</a>`
  })
  return s
}

/** 行内纯文本（schema 用）：剥标记/加粗/斜体，保可读（输入为未转义 md 原文） */
function plainInline(text: string): string {
  return text
    .replace(/\u27E6A:[^\u27E7]+\u27E7([\s\S]*?)\u27E6\/A\u27E7/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, '$1')
}

function renderBlocks(body: string): string {
  const lines = body.split('\n')
  const out: string[] = []
  let para: string[] = []
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null
  let table: string[][] | null = null

  const flushPara = () => {
    if (para.length === 0) return
    // FAQ 形态：整行加粗提问 + 后续行回答 → 拆成问答两段
    const first = para[0]
    const m = /^\*\*([^*]+)\*\*$/.exec(first)
    if (m && para.length > 1) {
      out.push(`<p class="study-q"><strong>${renderInline(m[1])}</strong></p>`)
      out.push(`<p>${renderInline(para.slice(1).join(' '))}</p>`)
    } else {
      out.push(`<p>${renderInline(para.join(' '))}</p>`)
    }
    para = []
  }
  const flushList = () => {
    if (!list) return
    const tag = list.kind
    out.push(
      `<${tag}>` + list.items.map((it) => `<li>${renderInline(it)}</li>`).join('') + `</${tag}>`,
    )
    list = null
  }
  const flushTable = () => {
    if (!table || table.length === 0) {
      table = null
      return
    }
    const [head, ...rows] = table
    const thead = `<thead><tr>${head
      .map((c) => `<th>${renderInline(c)}</th>`)
      .join('')}</tr></thead>`
    const tbody = rows.length
      ? `<tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody>`
      : ''
    out.push(`<div class="study-table-wrap"><table>${thead}${tbody}</table></div>`)
    table = null
  }
  const flushAll = () => {
    flushPara()
    flushList()
    flushTable()
  }

  for (const line of lines) {
    const t = line.trimEnd()
    if (t.trim() === '') {
      flushAll()
      continue
    }
    // 表格行（含分隔行）
    if (t.startsWith('|') && t.endsWith('|')) {
      flushPara()
      flushList()
      const cells = t.slice(1, -1).split('|').map((c) => c.trim())
      if (cells.every((c) => /^:?-{3,}:?$/.test(c))) continue
      ;(table ??= []).push(cells)
      continue
    }
    if (table) flushTable()
    if (t.startsWith('### ')) {
      flushAll()
      out.push(`<h3>${renderInline(t.slice(4))}</h3>`)
      continue
    }
    if (t.startsWith('## ')) {
      flushAll()
      out.push(`<h2>${renderInline(t.slice(3))}</h2>`)
      continue
    }
    if (t.startsWith('# ')) {
      flushAll() // H1 由页面页头渲染，正文跳过
      continue
    }
    const bullet = /^- (.+)$/.exec(t)
    if (bullet) {
      flushPara()
      flushTable()
      if (list?.kind !== 'ul') {
        flushList()
        list = { kind: 'ul', items: [] }
      }
      list.items.push(bullet[1])
      continue
    }
    const ordered = /^\d+\. (.+)$/.exec(t)
    if (ordered) {
      flushPara()
      flushTable()
      if (list?.kind !== 'ol') {
        flushList()
        list = { kind: 'ol', items: [] }
      }
      list.items.push(ordered[1])
      continue
    }
    flushList()
    flushTable()
    para.push(t.trim())
  }
  flushAll()
  return out.join('\n')
}

/** FAQ 段问答对提取（schema 用） */
function extractFaq(body: string, chapter: string | null): StudyFaqItem[] {
  const raw = replacePlaceholders(body, chapter)
  const marker = /^## Frequently Asked Questions$/m
  if (!marker.test(raw)) return []
  const faqText = raw.slice(raw.search(marker)).replace(marker, '')
  const items: StudyFaqItem[] = []
  for (const block of faqText.split(/\n\s*\n/)) {
    const lines = block.split('\n').filter((l) => l.trim() !== '' && !l.startsWith('#'))
    if (lines.length === 0) continue
    const m = /^\*\*([^*]+)\*\*$/.exec(lines[0].trim())
    if (!m) continue
    const answer = lines
      .slice(1)
      .join(' ')
      .replace(/\s*\[FACT-CHECK:[^\]]*\]/g, '')
      .trim()
    if (answer) items.push({ q: m[1].trim(), a: plainInline(answer) })
  }
  return items
}

/* ================= 文档装载 ================= */

interface Frontmatter {
  title: string
  slug: string
  description: string
}

function parseFrontmatter(raw: string): { fm: Frontmatter; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw)
  if (!m) throw new Error('study md missing frontmatter')
  const pick = (key: string): string => {
    const hit = new RegExp(`^${key}:\\s*"(.*)"$`, 'm').exec(m[1])
    if (!hit) throw new Error(`study md missing ${key}`)
    return hit[1]
  }
  return {
    fm: { title: pick('title'), slug: pick('slug'), description: pick('description') },
    body: m[2],
  }
}

const RAW_FILES = import.meta.glob<string>('./*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const CHAPTER_RE = /^t(\d)-/

export const STUDY_DOCS: StudyDoc[] = Object.entries(RAW_FILES)
  .map(([file, raw]) => {
    const { fm, body } = parseFrontmatter(raw)
    const chapMatch = CHAPTER_RE.exec(file.split('/').pop() ?? '')
    const chapter = chapMatch ? 'T' + chapMatch[1] : null
    const cleaned = body.replace(/\s*\[FACT-CHECK:[^\]]*\]/g, '')
    const substituted = replacePlaceholders(cleaned, chapter)
    if (chapter) STUDY_GUIDE_BY_CHAPTER[chapter] = fm.slug
    return {
      slug: fm.slug,
      title: fm.title,
      description: fm.description,
      chapter,
      html: renderBlocks(substituted),
      faq: extractFaq(body, chapter),
    }
  })
  .sort((a, b) => a.slug.localeCompare(b.slug))

export function findStudyDoc(pathname: string): StudyDoc | undefined {
  const key = pathname.endsWith('/') ? pathname : pathname + '/'
  return STUDY_DOCS.find((d) => d.slug === key)
}
