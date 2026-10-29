# hamfirst API v1（考证引擎阶段）— 墨枢 R8.1

- 日期：2026-10-29｜卡：t_ff0fa669｜代码库：`/root/projects/hamfirst/`（Worker 源 `src/`，schema `migrations/`，题池 `data/pools/`）
- 真源：PRD `moce-prd-ham-v0.4.md`（§0-2 考试结构／§0-6~0-8 freemium+SEO+分档铁律／§2.4 waitlist／§2.5 配额／§4 数据模型／§6 架构）；v1 契约 `moshu-backend-contract-v1.md` §0/§1（waitlist/错误体/CSRF 原样承接）
- 自测：`bash scripts/selftest.sh`（typecheck + migrate + seed + wrangler dev + 56 项断言全绿；证据 `selftest-evidence.log`）

## 0 全局约定

- Base：本地 `http://127.0.0.1:8787`；staging/生产域名 R10.5+R11 后定（wrangler.toml 三环境 dev/staging/production，独立 D1——ADR-9 红线）
- 全部 JSON（`content-type: application/json; charset=utf-8`）；静态路径由 assets 层托管，未知 `/api/*` 一律 404 JSON
- **CSRF**：所有 mutating 请求强制同源（`Origin` 或 `Sec-Fetch-Site: same-origin`，两者皆缺=拒）——前端 fetch 同域默认即带
- **错误体**：`{"error":{"code","message","action"?}}`；`action = {kind:"login"|"upgrade", url}` 为门控引导（owner 全站原则：一切 limit/门控触点先给引导，前端照 action 渲染引导卡，upgrade 统一指 `/#pricing`）
- **Cookie**：`hf_sess`（登录会话，HttpOnly SameSite=Lax，30 天）｜`hf_anon`（未登录设备号，1 年）。前端无需读值，浏览器自动携带
- **静默纪律（硬性）**：一切免费配额计数（体验卷次数、解析 count_used）**永不下发前端**——本 API 任何 200/4xx 响应体均无 `remaining/count_used/trial_used` 字段；配额耗尽只以 401/403 + action 呈现。前端同样不得在页面展示计数（额度静默）
- 频控：health 60/min/IP；waitlist 5/h/IP（KV 加盐哈希计数，不落库存 IP）；429 附 `Retry-After`

## 1 门控矩阵（PRD §0-6/§0-7/§0-8 落地）

| 端点 | 未登录 | 登录(free) | basic/pro |
|---|---|---|---|
| GET /api/pools、GET /api/health | ✅ | ✅ | ✅ |
| POST /api/exams | 10 题体验卷×1 次/设备（即时判定）→ 用尽 401 TRIAL_USED | 全池组卷 35/35/50（practice 即时判定／exam 收卷才判） | 同 free |
| 逐题作答即时判定+条文出处 | ✅（体验卷内） | ✅ | ✅ |
| GET /api/exams/:id/review | 401 LOGIN_REQUIRED（墙在复盘不在做题） | ✅ | ✅ |
| GET /api/questions/:id/explanation | 401 | 30 条/自然月，第 31 条 403 QUOTA_EXCEEDED→upgrade | 无限 |
| GET /api/history、/api/readiness | 401 | ✅（<3 场完卷就绪度 locked） | ✅ |
| POST /api/waitlist | ✅ | ✅ | ✅ |

解析未写（explanation=NULL）→ 501 NOT_READY，**不计数不扣配额**（正式解析内容=后续编辑阶段产出，全池当前 NULL=TODO，不阻塞）。

## 2 端点明细

### GET /api/health
`{ok:true, version, env}`

### GET /api/pools
题池元数据（公开）：
```json
{"pools":[{"level":"technician","element":2,"version":"2026-2030","effective":"2026-07-01 to 2030-06-30","errata":"…","question_count":409,"exam_questions":35,"pass_mark":26}, …general 423/35/26…, …extra 599/50/37…]}
```
口径：现行最新版官方 PDF（含全部勘误）扣撤用题——Tech 409／Gen 423／Extra 599；出处与校验链 `data/PROVENANCE.md`（sha256 入库 `pools.source_sha256`）。派工简报所记「Extra 缺口」不成立：官方现行库已齐且解析三重校验通过。

### POST /api/exams  `{level: "technician"|"general"|"extra", mode?: "practice"|"exam"}`
- 未登录：体验卷=**10 题**（全 35/50 组洗牌取 10 组各 1 题，跨子元素铺开）；每设备 1 次；首次 201 并 Set-Cookie `hf_anon`；用尽→401 `TRIAL_USED` + action login
- 登录：mode 缺省=`exam`（正式卷，作答不回判定）；`practice`=逐题即时判定
- **组卷口径（官方）**：每组的全部题中随机抽 1 题，组数=考题数（35/35/50），卷内按组序排列
- 201 响应（题面**不含任何答案字段**）：
```json
{"exam_id":"a1b2…16hex","level":"technician","mode":"trial|practice|exam","total":35,"pass_mark":26,
 "questions":[{"id":"T1A01","q":"…","options":{"A":"…","B":"…","C":"…","D":"…"}}, …]}
```

### POST /api/exams/:id/answers  `{question_id:"T1A01", selected:"A"|"B"|"C"|"D"}`
- trial/practice → `{correct:true|false, correct_option:"C", ref:"97.1"}`（即时判定+条文出处；重答=覆盖按最后一次，幂等）
- exam → `{accepted:true}`（不回判定）
- 非本卷题目/非本人卷（他人 user 或他设备）→ 404；已完卷→404

### POST /api/exams/:id/finish
```json
{"exam_id":"…","level":"technician","mode":"trial","score":7,"answered":10,"total":10,
 "pass_mark":26,"passed":false,
 "per_sub":[{"sub":"T1","correct":2,"answered":3}, …],
 "trial":{"threshold":8,"passed":false,"exam_questions":35,"pass_mark":26}}
```
- 正式卷 `passed = score >= pass_mark`（26/26/37，47 CFR §97.503）
- 体验卷「差多少过线」=同比例折算：`threshold = ceil(pass_mark/exam_questions × 10)`（Tech/Gen=8、Extra=8），前端照 `trial` 块渲染对照文案
- 未答完允许交卷（未答不计分）

### GET /api/exams/:id/review（登录）
逐题复盘（正确答案+条文出处+本人作答）：
```json
{"exam_id":"…","level":"…","mode":"…","status":"finished","score":50,"total":50,
 "questions":[{"id":"E1A01","q":"…","options":{…},"correct_option":"B","ref":"97.13",
               "selected":"B","correct":true}, …]}
```

### GET /api/questions/:id/explanation（登录）
- 200 `{"question_id":"T1A01","explanation":"…"}`（深度解析=本站自写逐选项拆解）
- free 档 30 条/自然月（UTC `YYYY-MM` 重置）；第 31 条→403 `QUOTA_EXCEEDED` + `action:{kind:"upgrade",url:"/#pricing"}`
- 内容未写→501 `NOT_READY`（不计数）
- basic/pro→无限（`users.plan` 区分）

### GET /api/history?limit=20&offset=0（登录）
`{"exams":[{id,level,mode,status,score,total,started_at,finished_at},…],"total":N,"limit":20,"offset":0}`

### GET /api/readiness（登录）
- `<3` 场完卷（非体验）：`{"status":"locked","exams_completed":2,"unlock_at":3,"remaining_exams":1}`（PRD §2.5：不虚标；remaining_exams 属产品功能口径「再练 N 次解锁」，非配额静默范围）
- ≥3 场：`{"status":"ok","exams_completed":N,"verdict":"ready|almost|keep_practicing",…}`
  - verdict：近 5 场完卷全过且 ≥3 场=ready；≥2 场过=almost；否则 keep_practicing
  - 附：`recent_exams[]`（逐场 score/ratio/passed/finished_at）、`avg_score_ratio`、`pass_ratio_target`、`trend`（improving/steady/declining）、`subelement_stats[]`（逐子元素正确率）、`weak_subelements[]`（作答≥3 且正确率<75%，升序）、`strong_subelements[]`（≥90%）

### POST /api/waitlist  `{email, source:"exam_result"|"log_placeholder"|"journey"}`
v1 契约原样：非法 400 `EMAIL_INVALID`/`SOURCE_INVALID`；频控 429；重复邮箱幂等 200（首次 201，响应体一致不暴露存在性）。source=journey 为 v1.5 W2 预留（PRD §2.4）。

### 账号（预告位，账号阶段实做）
- `GET /api/me` → 200 `{user:{id,email,name,plan,license_class,callsign}}`｜未登录 401
- `POST /api/auth/logout` → 200（清会话）
- `GET /api/auth/google/start`、`GET /api/auth/google/callback` → 账号阶段上线（PRD §6 契约补丁预告）
- `POST /api/dev/login {email,name}` → **仅 dev 环境**（staging/prod 404）：建桩用户+发会话，供前后端联调；桩用户 google_sub=`dev:<email>`，接真 OAuth 时同一行升级不迁移

## 3 数据与工程

- D1 migrations：`0001_waitlist`（v1 承接）→ `0002_exam_engine`（users/sessions/anon_devices/pools/questions/exams/exam_answers/explanation_usage）→ `0003_reserved_v15`（qsos/sync_state/credentials/journeys/subscriptions/voice_usage/webhook_events 预留，列定义按 PRD §4.1 定稿，本阶段零读写）
- 题池导入管线：官方 PDF →（`frontend-src/pools/parse_pools.py`，三重校验 exit0）→ `data/pools/*.json` → `scripts/gen-seed.mjs` → `data/seed.sql` → `scripts/seed.sh`（本地；远端 R11 `--remote`）
- R2：binding 已留（`BUCKET`），本阶段无对象写入（v1.5 语音速记/LoTW 大证书）
- wrangler 三环境：base=dev；`[env.staging]` 独立 Worker+独立 D1（ADR-9）；`[env.production]` routes 注释锁定至 R10.5 老板闸口；`package.json deploy=exit 1`（勿改）；全部 id=PLACEHOLDER_R11
- 配色（老板硬性要求）：全站色值只允许存在于 token 文件层（当前 `web/src/styles/tokens.css`，墨界持有；亮色全套+暗色预留，暗色当前不启用）；selftest 第 12 组断言：组件/页面代码硬编码色值=0（hex/rgb/rgba，构建产物 dist 除外）

## 4 已知 TODO（不阻塞本阶段）

1. 深度解析内容全池 NULL（501 口径已就位，写多少放多少，不计数）
2. Google OAuth 实端点（账号阶段，PRD 开发顺序 #3）；L0→L1 localStorage→云迁移向导同阶段
3. plan=basic/pro 的真实来源=Waffo 订阅 webhook（v1.5）；当前 plan 字段已就位，dev/staging 可 SQL 改档联调
4. R11 回填 database_id/KV id/R2 bucket、申请 NOAA/pskreporter（墨帅清单）
5. 未登录体验卷的 10 题计数以服务端设备 Cookie 为准（清 Cookie 可重置，与 PRD「localStorage 每设备、清缓存可重置，接受」口径一致；两端计数不互通由前端自行兜底显示）

## 5 bug 归属速查

| 现象 | 归属 |
|---|---|
| 401 TRIAL_USED / LOGIN_REQUIRED / 403 QUOTA_EXCEEDED | 后端口径（本档），前端只按 action 渲染引导 |
| 题面重复/组卷题数不对/答案判定错 | 后端（题池 seed 或组卷逻辑） |
| 判定正确但前端不显示对错 | 前端 |
| CORS/CSRF 403 | 前端跨域或未带同源头（本站同域部署下不应出现） |
| 429 | 频控命中（waitlist 5/h、health 60/min），非 bug |
