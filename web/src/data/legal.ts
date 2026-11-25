/**
 * 法务页版本行（/legal/terms/ 与 /legal/privacy/ 同一天、同一批）。
 *
 * lastUpdated 同时出现在三处，必须同一天：
 *   Terms 页首「Last Updated」、Terms §7 末段「自该日起适用于全部订阅」、Privacy 页首。
 *
 * ★ 部署日由墨帅填：上线当天把 lastUpdated 改成实际部署日期（ISO，YYYY-MM-DD），
 *   然后 cd web && npm run build && bash scripts/sync-public.sh 重建（预渲染 HTML 才会带上新日期）。
 *   改条款/政策时同步升 version。
 *
 * 真源：/root/.hermes/mo/ham/mobi-ham-legal-terms-v2.md、mobi-ham-legal-privacy-v2.md（A 区 <DEPLOY_DATE> 占位）。
 */
export const LEGAL_VERSION = {
  lastUpdated: '2026-11-26',
  version: '1.0',
}
