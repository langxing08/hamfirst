# Waffo 商品对照表（test / live）— HamFirst

> 本文件由 `scripts/waffo-setup.mjs` 幂等生成（每次成功运行整文件重写）。本版为提交时快照：test 列为 2026-11-17 实跑留档（与 waffo-products.json / wrangler.toml env.staging.vars 同源）；**live 列与清理记录待脚本以 Shipsite 提供的 test+live 凭据实跑后回填**。
> shipsite_project_id=`prj_474dde669daa8ef93d947961`；每个商品 metadata 携带 shipsite_project_id + shipsite_tier_id。
> publish-product 一律不带 X-Environment 头（client 不传 environment，网关按 API Key 自判环境；publish 为 test→prod 单向，live 侧复推保证激活）。

## 两环境商品对照表

| shipsite_tier_id | 商品名 | 价格（USD 订阅） | test 环境 product_id | live 环境 product_id |
| --- | --- | --- | --- | --- |
| `basic` | HamFirst Basic Monthly | $4.9/月 | `PROD_474jQIO7bnpJZVmRRXUsBM` | 待实跑回填 |
| `basic-annual` | HamFirst Basic Yearly | $49/年 | `PROD_1v6V8boz4R7zfyChqpIpSt` | 待实跑回填 |
| `pro` | HamFirst Pro Monthly | $9.9/月 | `PROD_2jR7Q9CQoe8qEpsRcVYHxx` | 待实跑回填 |
| `pro-annual` | HamFirst Pro Yearly | $99/年 | `PROD_7luD977OpJ0WhH6GaXOS3L` | 待实跑回填 |

## 店铺（查/建 HamFirst）

| 环境 | store_id |
| --- | --- |
| test | `STO_3FqprCiCm5qMGZGdSGYqEe` |
| live | `STO_3FqprCiCm5qMGZGdSGYqEe`（脚本实跑校验；若 API 确认该 id 在 live 不存在则建 "HamFirst" 新店并回填新 id） |

## 多余商品清理记录（清理前 → 删除 → 清理后）

快照阶段未执行清理。脚本每次成功运行会在本节按环境记录：清理前商品 ID、被删除的多余商品 ID、清理后商品 ID（恰好 4 个）。

## Worker 回填口径

- `wrangler.toml` 的 `[env.staging.vars]` / `[env.production.vars]`：`WAFFO_STORE_ID` 与 `WAFFO_PROD_BASIC_MONTHLY` / `WAFFO_PROD_BASIC_YEARLY` / `WAFFO_PROD_PRO_MONTHLY` / `WAFFO_PROD_PRO_YEARLY` 取上表对应环境的 id。
- 商户号/私钥（test、live 各一套）为 secrets：`wrangler secret put` 注入，不入仓、不入 toml、不出现在脚本内。
