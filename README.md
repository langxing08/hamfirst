# hamfirst — HAM 考证站工程仓（Cloudflare Workers + D1 + R2）

阶段一后端（R8.1 墨枢）：题池 + 模拟器 API + 配额门控。API 文档（前端对接唯一依据）：`ham-api-v1.md`。

```
src/            Worker 源码（TypeScript，tsc --noEmit 通过）
migrations/     D1 schema：0001 waitlist → 0002 考证引擎 → 0003 v1.5 预留表
data/pools/     官方 NCVEC 题池 JSON（Tech 409 / Gen 423 / Extra 599，出处 data/PROVENANCE.md）
scripts/        gen-seed.mjs（JSON→SQL）、seed.sh、selftest.py（56 项断言全链路自测）
public/         静态占位层（墨界 R8.2 构建物替换，保留 _headers）
web/            墨界前端源码（R8.2，独立持有；全站唯一配色 token 文件=web/src/styles/tokens.css）
docs/           预留
```

## 本地起服（验收口径）

```bash
npm run db:migrate        # wrangler d1 migrations apply DB --local
npm run db:seed           # gen-seed + 灌题池（409/423/599）
npm run dev               # wrangler dev --port 8787
npm run test:self         # typecheck + 全链路自测（selftest-evidence.log）
```

node_modules 为符号链接（与 /root/.hermes/mo/ham/worker-src 共存依赖；正式 install：`npm i`）。

## 红线（勿动）

- `package.json` 的 deploy=exit 1：R10.5 老板上线闸口 + R11 凭据前禁止部署
- wrangler.toml 全部 `PLACEHOLDER_R11` id 待回填；production routes 注释锁定
- staging 与生产独立域、独立 D1（ADR-9），绝不共用库
- 配色：色值只允许出现在 tokens.css（老板一键换肤要求，selftest 断言 0 硬编码）
- 静默纪律：配额计数永不下发前端
