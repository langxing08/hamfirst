/**
 * R19.1 单测 — 法务页定稿 v2 源码级守卫（/legal/terms/ 15 节、/legal/privacy/ 13 节）
 * 真源：/root/.hermes/mo/ham/mobi-ham-legal-terms-v2.md、mobi-ham-legal-privacy-v2.md 的「## A. 页面正文」。
 * 守卫（任一回退即红）：
 *   ① 版本行单一常量 data/legal.ts（ISO 日期 + 版本号），两页都引用它，不再各自手写日期；
 *   ② Terms §7 取消口径 = 老板 2026-11-26 终裁 D-2 六段齐全，旧 D-1（取消立即只读）不得回潮；
 *   ③ Privacy v2 三处改动在，v1 旧句不得回潮；Terms §1 / §10 的 v2 改句在；
 *   ④ 两页零红线残留（个人姓名 / 待确认 / ⟦ / <DEPLOY_DATE>），小节数 15 / 13；
 *   ⑤ 站内指代挂锚点、外部链接原样（PayPal / Waffo / Plausible / Google / GA opt-out）。
 * 纪律：unit-test.sh 从项目根运行，路径按项目根相对取（同 tests/coming-soon.test.ts）。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LEGAL_VERSION } from "../web/src/data/legal";

const read = (p: string) => readFileSync(process.cwd() + "/web/src/" + p, "utf8");
/** 只看代码（剥块注释/行注释）并把源码换行压成单空格 —— JSX 文本跨行断在标签内，按渲染后的连续串匹配 */
const code = (p: string) =>
  read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s+/g, " ");

const terms = code("pages/legal/TermsPage.tsx");
const privacy = code("pages/legal/PrivacyPage.tsx");

test("① 版本行单一常量：data/legal.ts 给 ISO 日期 + 版本号，两页页首都引用它", () => {
  assert.match(LEGAL_VERSION.lastUpdated, /^\d{4}-\d{2}-\d{2}$/, "lastUpdated 必须是 YYYY-MM-DD");
  assert.match(LEGAL_VERSION.version, /^\d+\.\d+$/, "version 必须是 n.m");
  for (const [name, s] of [["terms", terms], ["privacy", privacy]] as const) {
    assert.match(s, /import \{ LEGAL_VERSION \} from '\.\.\/\.\.\/data\/legal'/, `${name} 引用常量`);
    assert.ok(s.includes("Last Updated: ${LEGAL_VERSION.lastUpdated} · Version ${LEGAL_VERSION.version}"), `${name} 页首版本行`);
    assert.doesNotMatch(s, /const (LAST_UPDATED|VERSION)\b/, `${name} 不得再手写日期常量`);
  }
  // §7 末段「自该日起适用于全部订阅」与页首同一天
  assert.ok(terms.includes("from {LEGAL_VERSION.lastUpdated} on, including subscriptions started before that date"));
});

test("② Terms §7 取消口径 = D-2（已付当期结束前保持付费权益），六段齐全，旧 D-1 不回潮", () => {
  for (const must of [
    "Cancel anytime from your account page (Subscription → Cancel)",
    "Cancelling stops the next charge.",
    "with everything that tier includes, until the end of the period you paid for. You won't be charged again.",
    "When that period ends, your account moves to the Free plan and becomes read-only",
    "counted from the day the paid period ends",
    "You can resubscribe from your account page at any time, before or after that date.",
    "the paid plan ends on the day of the refund",
  ]) assert.ok(terms.includes(must), `§7 缺：${must}`);
  // v1 / D-1 旧句
  assert.doesNotMatch(terms + privacy, /takes effect right away|even if the period you paid for isn't over/, "D-1 旧口径不得回潮");
});

test("③ v2 改句在、v1 旧句不回潮（Terms §1/§10，Privacy §4/§7/§10）", () => {
  assert.ok(terms.includes("cancel anything you pay for whenever you like — you keep what you've already paid for."));
  assert.ok(terms.includes("after a cancelled plan ends, exports stay open for 90 days."));
  assert.doesNotMatch(terms, /whenever you like\. The rest|read-only, with exports open for 90 days/);

  assert.ok(privacy.includes("with the database located in North America."));
  assert.ok(privacy.includes("After a cancelled plan ends, it's read-only and exports stay open for 90 days, counted from that date."));
  assert.ok(privacy.includes("we'll post a prominent notice on this site and report it to the relevant authorities as the law requires."));
  assert.doesNotMatch(privacy, /After you cancel, it's read-only|within 72 hours|located in the United States/);
});

test("④ 零红线残留；小节数 15 / 13 且 id 连号", () => {
  assert.doesNotMatch(terms + privacy, /Dennis|Dong|待确认|⟦|<DEPLOY_DATE>/);
  for (const [name, s, n, pre] of [["terms", terms, 15, "terms"], ["privacy", privacy, 13, "privacy"]] as const) {
    const ids = [...s.matchAll(new RegExp(`<DocSection label="(\\d+)\\. [A-Z][^"]*" id="${pre}-(\\d+)"`, "g"))];
    assert.equal(ids.length, n, `${name} 小节数`);
    ids.forEach((m, i) => assert.deepEqual([+m[1], +m[2]], [i + 1, i + 1], `${name} 第 ${i + 1} 节 label/id 连号`));
  }
});

test("⑤ 站内指代挂锚点、外部链接原样", () => {
  for (const href of ['<Link to="/legal/disclaimers/"', '<Link to="/pricing/"', '<Link to="/legal/privacy/"', 'href="#terms-11"', 'href="#terms-4"']) {
    assert.ok(terms.includes(href), `terms 缺站内链接/锚点 ${href}`);
  }
  assert.equal((terms.match(/<a href="#terms-8">/g) ?? []).length, 2, "§7 与 §11 都指向「第 8 节 退款」");
  assert.ok(privacy.includes('href="#privacy-6"'), "privacy「见第 6 节」");
  assert.ok(privacy.includes('<Link to="/pricing/"'), "privacy 站内 Pricing 链接");
  assert.deepEqual(
    [...privacy.matchAll(/href="(https:\/\/[^"]+)"/g)].map((m) => m[1]).sort(),
    [
      "https://plausible.io/privacy",
      "https://policies.google.com/privacy",
      "https://tools.google.com/dlpage/gaoptout",
      "https://waffo.com/en/privacy-policy",
      "https://www.paypal.com/webapps/mpp/ua/privacy-next",
    ],
    "privacy 外链集合 = 定稿 v2 原样",
  );
});
