# hamfirst API v1（考证引擎+工具+账号订阅）— 墨枢 R8.1/R8.4/R8.5

- 日期：2026-10-29｜卡：t_ff0fa669（R8.1）/t_c2982698（R8.4）/t_fad72d37（R8.5）｜代码库：`/root/projects/hamfirst/`（Worker 源 `src/`，schema `migrations/`，题池 `data/pools/`）
- 真源：PRD `moce-prd-ham-v0.4.md`（§0-2 考试结构／§0-6~0-8 freemium+SEO+分档铁律／§2.4 waitlist／§2.5 配额／§4 数据模型／§6 架构）；v1 契约 `moshu-backend-contract-v1.md` §0/§1（waitlist/错误体/CSRF 原样承接）
- 自测：`bash scripts/selftest.sh`（typecheck + migrate + seed + wrangler dev + R8.1 56 / R8.4 46 / R8.5 53 项断言全绿；证据 `selftest-*-last.log`）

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
- **游客体验卷登录后可复盘（R18.3）**：登录时已认领本设备的体验卷（见 `/api/auth/callback`），带会话请求 → 200（`mode:"trial"`）；认领前游客请求 = 401 `LOGIN_REQUIRED` + action login；非本人（其它用户/其它设备）= 404。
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

### 账号（R8.5 已实做：Google OAuth 真+mock 同码；R8.5b 补用户侧三端点）
- `GET /api/auth/session`（公开，R8.5b）→ 200 `{user:User}` ｜游客 401 `UNAUTHENTICATED`（**游客态非错误态**，前端 session.ts 按此降级，勿进 error 三态）｜非 GET/HEAD=405。User=`{id,email,name,callsign,grid,license_class:"TECHNICIAN"|"GENERAL"|"EXTRA"|null,plan,subscription:{plan,status,period_end,canceled_at}|null,has_migrated}`（license API 大写枚举↔DB 小写互转；has_migrated=users.meta 非空，migration 0006，local-migration 端点本体属待定项#2）
- `GET /api/me`（登录）→ 200 `{...User 平铺, entitlements:{…}}`（User 字段平铺在顶层；entitlements 为既有消费者附加键）｜未登录 401 `LOGIN_REQUIRED`+action login
- `PATCH /api/me`（登录·写+CSRF）`{callsign?,grid?,license_class?}` → 200 更新后 User（**平铺本体，无 user 包裹键**——前端 `res.json() as User` 口径）。400：`CALLSIGN_INVALID`（trim+大写化后 `^[A-Z0-9]{3,10}$`）/`GRID_INVALID`（`^[A-R]{2}\d{2}([A-X]{2})?$`）/`LICENSE_INVALID`（枚举；null/""=清除）。取消后（readonly）→ 403 `READ_ONLY`+action upgrade `/pricing`（§10.2：[会话·写] 统一拒）。空 body/无字段=400 `VALIDATION_FAILED`
- `POST /api/auth/logout` → 200（清会话；mutating 需同源头）
- `GET /api/auth/google/start?next=/path` → 302 Google authorize（state+PKCE S256+nonce；`hf_oauth_state` HttpOnly SameSite=Lax 10 分钟一次性）
  - **mock 模式**：`GOOGLE_CLIENT_ID` 缺位且 ENV_NAME=dev → 302 `/api/auth/mock/consent?state=…`（站内模拟 consent 页：email/name 表单→发 code→同形 callback 交换）。staging/prod 缺凭据=501 `NOT_READY`。真凭据到位=只改 env 零改码
- `GET /api/auth/callback?code&state` → 验 state（cookie 三方一致+KV 一次性）→ code 交换（真=Google token endpoint + id_token RS256/JWKS 验签 + iss/aud/exp/nonce/email_verified；mock=KV 一次性票据）→ upsert users（google_sub 唯一键；mock 账户=`mock:<email>`）→ 发 `hf_sess`（HttpOnly SameSite=Lax 30 天）→ 302 `next`（仅站内路径，防 open redirect）
  - **R18.3 认领游客卷（t_e7d67851）**：会话建成之后，把请求所带 `hf_anon` 对应的、`user_id` 为空的体验卷改挂到该用户（`UPDATE exams SET user_id=? WHERE device_id=? AND user_id IS NULL`；`device_id` 保留）。best-effort：认领失败只留日志，登录照常 302。真 Google 与 mock 回调同此行为；`POST /api/dev/login` dev 桩**不**认领。
- `POST /api/dev/login {email,name}` → **仅 dev 环境**（staging/prod 404）：建桩用户+发会话；桩用户 google_sub=`dev:<email>`
- 频控：auth 端点 10/min/IP

### 订阅与计费（R8.5：定价真源+entitlements+Waffo 骨架）
- `GET /api/billing/plans`（公开，定价唯一出口）：`{plans:{free:{price:0},basic:{price:4.9,unit:"USD/month",yearly_price:49},pro:{price:9.9,…,yearly_price:99}}, default_billing_cycle:"yearly", save_phrase:"Save 17% annually", refund:{window_days:7,fee_note:"processing fee applies"}}`——前端价格展示一律取此，不得本地写死（PRD §0-3 终值逐字一致）
- `GET /api/billing/methods`（公开只读，R17.7；无登录、无 CSRF、不落 DB；`Cache-Control: no-store`；非 GET/HEAD → 405）：`{paypal: boolean, waffo: boolean}`——支付通道**能力位**，前端只渲染 `true` 的支付按钮（否则「Pay with card」上线后点了得 501）。判据唯一真源 `src/billing/ready.ts#billingProviderReady`，与 `POST /api/billing/checkout` 对该 provider 是否返回 501 `NOT_READY` **完全一致**（checkout 与本端点共用同一函数）：有凭据→产品/plan vars 四档齐才 ready；无凭据→`ENV_NAME=dev` ready（mock 收银台），staging/prod 不 ready。不含运行时上游故障（PayPal 5xx/私钥无效=checkout 502，能力位仍为 true）。响应不含任何凭据、商户号、plan/product id。失败/超时：前端按「两个都渲染」兜底或隐藏按钮均可，但不得把网络失败当 `false` 永久缓存（no-store）。
- `POST /api/billing/checkout {tier:"basic"|"pro", billing_cycle?, auto_renew?}`（登录+CSRF）：cycle 缺省=yearly、auto_renew 缺省=true（老板 10-25 终裁，勾选留痕入库）；→ 200 `{checkout_url, mock}`。真模式=`WAFFO_API_KEY` 就位后走 Waffo checkout API（R11 实测）；mock 模式=dev only 收银台页 `/api/billing/mock/checkout?token=`（15 分钟一次性票据），确认 POST `/api/billing/mock/checkout/confirm?token=` 按真实事件口径激活订阅
- `POST /api/webhooks/waffo`（无 CSRF，安全=HMAC 验签）：头 `Waffo-Signature: t=<unix_ts>,v1=<hmac_sha256_hex(t+"."+raw_body)>`，5 分钟时钟窗，`WAFFO_WEBHOOK_SECRET` 强制；缺 secret（凭据未配）=501。事件 `{id,type,created_at,data:{waffo_sub_id,user_id,tier?,billing_cycle?,period_end?,auto_renew?,refunded_at?}}`，type=`subscription.created|renewed|canceled|refunded`；按 id 幂等（重复 200 `{ok:true,duplicate:true}`）→ subscriptions 落库 + users.plan 缓存同步 + entitlements 即时生效
- `GET /api/billing/refund-quote`（登录）：`{eligible,window_days:7,days_used,charged_amount,fee:{rate_percent:3.9,fixed:0.5,amount},refund_net,currency:"USD",subscription_status,access_mode,export_until}`——7 天窗口按已过完整天数（`elapsed < 7d`），days_used=当日计入（floor(elapsed)+1）；手续费=3.9%+$0.50/笔（老板 10-25 终裁）。无扣款留痕=404
- `POST /api/dev/waffo-event {type, waffo_sub_id|user_id}`（dev only+CSRF）：注入 renewed/canceled/refunded 事件走同一 apply 链路（自测/联调用，不经签名）
- `POST /api/billing/cancel`（登录+CSRF，R8.5b；**R19.2 取消口径 2026-11-26**）→ 200 `{status:"canceled", period_end, canceled_at, tier, access_mode, export_until}`；无订阅=409 `NO_SUBSCRIPTION`；非 POST=405。**取消=不再续费，不是立即掉档**：已付当期结束前（`now < period_end`）`tier` 保持付费档、`access_mode="full"`、`export_until=null`；到达 `period_end` 后下次读权益（`/api/auth/session` / `/api/me` 等）就地降档 `tier="free"` + `access_mode="readonly"` + `export_until=period_end+90 天`（不依赖回调/cron）。落地：PayPal/Waffo 真模式先远端取消成功才本地落 `canceled`（远端失败=502 本地不动）；dev 无凭据=mock 立即取消；与 webhook 取消事件同一落地函数 `applyBillingEvent(CANCELLED)`（同一幂等表留痕）；已取消重复调用=200 原样（幂等，防双击）。周期末取值：PayPal 事件/订阅详情 `next_billing_time` → 订阅行 `period_end`（仍在未来）→ 最近扣款+周期长度 → 兜底 now（无依据不白送付费期）。退款（REFUNDED）不受此口径影响：立即掉档，`export_until=canceled_at+90 天`

**R8.5b 契约差异说明（moshu-backend-contract-v1.md §3/§4/§8 对照）**
1. `GET /api/me` 返回 `{...User 平铺, entitlements}`：契约 §4 为纯平铺 User；实做为**平铺 User + 附加 entitlements 键**（R8.5 既有消费者保留，平铺字段与契约逐字段一致）。`PATCH /api/me` 严格契约（纯平铺 User）
2. 401 码双轨：`/api/auth/session` 用契约 §3 `UNAUTHENTICATED`（游客态专用）；其余会话端点沿用既有 `LOGIN_REQUIRED`+action login（ham-api-v1 既有口径，前端 401 一律按需登录处理）
3. 取消后写拒绝码=契约 §8 `READ_ONLY`（带 action upgrade `/pricing`）；R8.7 日志工作台写入口已收敛同用 `READ_ONLY`（原拟 `READONLY_MODE` 未落地，无第二码）
4. `has_migrated`：migration 0006 先落 `users.meta` 列作派生源（meta 非空=true）；local-migration 端点本体（§4.1）属待定项#2 后续任务
5. 真 `WAFFO_API_KEY` 下 `POST /api/billing/cancel`=501：取消需转发 Waffo 取消 API，挂 R11 凭据联调；mock（dev）取消已全链路可用

**entitlements 口径（前后端共同事实）**
- 档位唯一事实源=`subscriptions` 表；`users.plan` 仅展示缓存（事件落地时同步；entitlements 解析时兜底自愈，仅不一致才写）。推导唯一口=`getEntitlements`（按 status + period_end + 当前时间）：active→付费档全量；**canceled→保留付费权益至 period_end**（取消=不再续费，R19.2），到期后就地降档 free + readonly + export_until=period_end+90 天；past_due→宽限至 period_end（同 canceled 分支）；refunded→**立即掉档 free + access_mode=readonly + export_until=canceled_at+90 天**（红线 §10.2；钱已退回不看 period_end）。新事件类型 `UNCANCELED`（PayPal BILLING.SUBSCRIPTION.REACTIVATED / Waffo subscription.uncanceled）=撤回取消：恢复 active、清 canceled_at、period_end 不续期
- 权限位集中 `src/billing/entitlements.ts` `can(ent, feature)`，v1 位集：explanations_unlimited/wrong_question_loop/study_plan_14d/favorites_cloud_sync/streak/tools_advanced/freq_full_view=Basic；logbook_workbench/sync_services/voice_logging/rf_report/feedline_planning/poster_pdf=Pro（v1.5 接管消费）；adif_export=全档免费永不付费墙（AC3；readonly 模式开放至 export_until）
- 深度解析门控已切 entitlements：basic/pro=无限；free=30 条/自然月（§2.5 口径不变）

### 日志工作台（R8.7：entries CRUD/统计/ADIF 双向/同步中心骨架/语音额度）

门控总口径（与 entitlements 对齐）：**读=登录即可**（含 readonly 模式，§10.2 可看不可写）；**云端写/改/删/导入/同步/语音=`logbook_workbench`/`sync_services`/`voice_logging` 权益位**（Pro）；readonly 模式写入口统一 403 `READ_ONLY`（与 R8.5b 收敛同码）。免费本地 50 条=客户端 localStorage 实现（LOCAL_LOG_CAP），服务端不计数不下发（**额度静默**：任何响应无 count_used/remaining/quota/minutes_used 字段）

- `GET /api/logbook/entries?q=&band=&mode=&limit=20&offset=0`（登录）→ 200 `{items:[Entry], total, limit, offset}`。q 模糊匹配 callsign/comments/gridsquare（不区分大小写）；limit≤100；Entry=`{id, station_callsign, callsign, qso_date:"YYYYMMDD", time_on:"HHMMSS", time_off, band, freq, mode, rst_sent, rst_rcvd, gridsquare, my_gridsquare, tx_pwr, comments, pota_ref, source:"manual"|"quick"|"voice"|"import", client_uid, extra, created_at, updated_at}`
- `POST /api/logbook/entries`（Pro+CSRF）：callsign（`^[A-Z0-9]{3,10}`，trim+大写）/qso_date/time_on（4 位自动补秒）/mode 必填，band/freq 至少其一（freq→band 自动推导，如 14.074→20m）。201 `{ok, entry}`；**幂等**：client_uid 或五元组（callsign,qso_date,time_on,band）唯一冲突→200 `{ok, duplicate:true, entry:既有条目}`。400 `VALIDATION_FAILED`+`error.fields[{field,reason}]`
- `GET/PATCH/DELETE /api/logbook/entries/:id`（读=登录；写=Pro+CSRF）：PATCH 增量合并（未给字段不动）；改后与他条五元组撞车=409。跨用户访问=404（应用层 user_id 隔离）
- `GET /api/logbook/stats`（登录）→ `{total_qsos, unique_callsigns, dxcc_countries, by_mode:[{mode,count}], by_band:[{band,count}], monthly:[{month:"YYYY-MM",count}]×近12自然月(UTC,服务端补零)}`。DXCC 口径=distinct lower(extra.COUNTRY)（ADIF COUNTRY 字段导入入 extra；手动录入无国家不计）
- `GET /api/logbook/adif/export`（登录；**全档免费永不付费墙**，AC3）→ ADIF 3.1.4 文本（`<ADIF_VER:5>3.1.4`+`<PROGRAMID:8>hamfirst`），attachment 文件名 `hamfirst-logbook-YYYYMMDD.adi`，响应头 `x-adif-count`。readonly 模式=窗口内 200；**canceled_at+90 天后=403 `EXPORT_WINDOW_CLOSED`**（红线 §10.2，实测）
- `POST /api/logbook/adif/import?preview=1` / 不带 preview（Pro+CSRF；body=ADIF 文本或 JSON `{adif}`；≤2MB/≤2000 条）：preview 只算不动库→ `{preview:true, records_total, valid, new, duplicates, invalid, sample_duplicates}`；commit → 另含 `imported`。判重=五元组（库内+文件内自判重），二次导入全重复 0 新增；坏记录（日期非法等）计 invalid 跳过不阻塞
- `GET /api/logbook/sync/overview`（登录）→ `{services:[{service, credential_configured, credential_updated_at, integration_ready:false, counts:{pending,sent,confirmed,duplicate,failed}}]×4, recent:[{service,status,callsign,qso_date,time_on,band,mode,last_attempt_at,confirmed_at,retry_count,remote_ref}]≤20}`。四服务=**lotw/qrz/eqsl/clublog**（PRD §3.2 冻结口径）；`integration_ready` 真实适配器接入前恒 false（R11）
- `POST /api/logbook/sync/queue {service}`（Pro+CSRF）→ `{ok, service, queued:n}`：把该用户所有未入队 qsos 插入 sync_state(pending)；重复排队幂等（queued=0）。dev 环境外=501（骨架期）
- `POST /api/logbook/sync/run/:service`（Pro+CSRF，dev only 骨架）→ `{ok, service, mode:"mock", processed:{sent, confirmed}}`：每轮 pending→sent（发 mock-remote_ref），下一轮 sent→confirmed（先回读后上行，状态机可逐步观测）
- `PUT /api/logbook/sync/credentials/:service {secret}` / `DELETE …`（Pro+CSRF）→ `{ok, service, configured:true|false}`。凭据 AES-256-GCM 密文存 credentials 表（明文永不回落/永不下发）；`SYNC_MASTER_KEY` 缺位：dev=本地派生桩，staging/prod=501。非法 service=404
- `POST /api/logbook/voice/usage {minutes}`（Pro+CSRF）→ 200 `{ok:true}`；**60min/自然月(UTC)**，超额=403 `QUOTA_EXCEEDED`（语义=降级手动录入，前端切换不打断）；额度静默=响应无任何用量字段

## 3 数据与工程

- D1 migrations：`0001_waitlist`（v1 承接）→ `0002_exam_engine`（users/sessions/anon_devices/pools/questions/exams/exam_answers/explanation_usage）→ `0003_reserved_v15`（qsos/sync_state/credentials/journeys/subscriptions/voice_usage/webhook_events，列定义按 PRD §4.1 定稿）→ `0004_billing`（R8.5：subscriptions 启用，补 last_charged_at/price_paid/refunded_at 扣款与退款留痕）→ `0005_logbook`（R8.7：qsos/sync_state 查询统计索引 idx_qsos_user_mode/idx_sync_state_user；表结构沿 0003）
- 题池导入管线：官方 PDF →（`frontend-src/pools/parse_pools.py`，三重校验 exit0）→ `data/pools/*.json` → `scripts/gen-seed.mjs` → `data/seed.sql` → `scripts/seed.sh`（本地；远端 R11 `--remote`）
- R2：binding 已留（`BUCKET`），本阶段无对象写入（v1.5 语音速记/LoTW 大证书）
- wrangler 三环境：base=dev；`[env.staging]` 独立 Worker+独立 D1（ADR-9）；`[env.production]` routes 注释锁定至 R10.5 老板闸口；`package.json deploy=exit 1`（勿改）；全部 id=PLACEHOLDER_R11
- 配色（老板硬性要求）：全站色值只允许存在于 token 文件层（当前 `web/src/styles/tokens.css`，墨界持有；亮色全套+暗色预留，暗色当前不启用）；selftest 第 12 组断言：组件/页面代码硬编码色值=0（hex/rgb/rgba，构建产物 dist 除外）

## 4 已知 TODO（不阻塞本阶段）

1. 深度解析内容全池 NULL（501 口径已就位，写多少放多少，不计数）
2. ~~Google OAuth 实端点~~ R8.5 已实做（真+mock 同码，凭据到位只改 env）；L0→L1 localStorage→云迁移向导归前端阶段
3. ~~plan=basic/pro 的真实来源~~ R8.5 已切 Waffo webhook→subscriptions→entitlements（users.plan=缓存）；Waffo 真 checkout API 对账与订阅周期扣款实测=R11 凭据就位后（PRD §13-14 开口项）
4. R11 回填 database_id/KV id/R2 bucket、申请 NOAA/pskreporter（墨帅清单）
5. 未登录体验卷的 10 题计数以服务端设备 Cookie 为准（清 Cookie 可重置，与 PRD「localStorage 每设备、清缓存可重置，接受」口径一致；两端计数不互通由前端自行兜底显示）
6. Waffo webhook 事件 schema 以 R11 实测为准微调（当前骨架 schema 已冻结自测口径；对不上只调 parseEvent 映射层）
7. 同步中心为骨架期：四服务（lotw/qrz/eqsl/clublog）真实适配器/OAuth 与排队-运行 cron=R11 凭据阶段（PRD §3.2 冻结口径；当前 run=dev only mock 状态机，integration_ready 恒 false）；`SYNC_MASTER_KEY` 上线前配 Workers Secret

## 5 bug 归属速查

| 现象 | 归属 |
|---|---|
| 401 TRIAL_USED / LOGIN_REQUIRED / 403 QUOTA_EXCEEDED | 后端口径（本档），前端只按 action 渲染引导 |
| 题面重复/组卷题数不对/答案判定错 | 后端（题池 seed 或组卷逻辑） |
| 判定正确但前端不显示对错 | 前端 |
| CORS/CSRF 403 | 前端跨域或未带同源头（本站同域部署下不应出现） |
| 429 | 频控命中（waitlist 5/h、health 60/min），非 bug |
