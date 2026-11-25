/**
 * R8.6 单测 — 定价/付款/账号组交付串与数字终值逐字核
 * 真源：PRD v0.4 §0-3 老板终裁 + mozhang-pricing-copy-v3.md §6 + H1-A 终裁（decisions 2026-10-27）
 * + 做减法终态（卡底计费小字/对比表/FAQ 不上定价页）。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PRICING_HEAD, CYCLE_TOGGLE, PLAN_CARDS, MOST_POPULAR, PRICING_BILLING_COPY, CHECKOUT_COPY, ACCOUNT_COPY,
} from "../web/src/data/pricing";

const basic = PLAN_CARDS.find((p) => p.key === "basic")!;
const pro = PLAN_CARDS.find((p) => p.key === "pro")!;
const free = PLAN_CARDS.find((p) => p.key === "free")!;

test("定价数字与 PRD 终值逐字一致：$0 / $4.9/month / $49/year / $9.9/month / $99/year", () => {
  assert.equal(free.prices.yearly.value, "$0");
  assert.equal(basic.prices.monthly.value, "$4.9");
  assert.equal(basic.prices.monthly.unit, "/month");
  assert.equal(basic.prices.yearly.value, "$49");
  assert.equal(basic.prices.yearly.unit, "/year");
  assert.equal(pro.prices.monthly.value, "$9.9");
  assert.equal(pro.prices.monthly.unit, "/month");
  assert.equal(pro.prices.yearly.value, "$99");
  assert.equal(pro.prices.yearly.unit, "/year");
});

test("锁定串：Save 17% annually 在 Annual 选项格内 + MOST POPULAR + 7-day refund + 90 天导出", () => {
  assert.equal(CYCLE_TOGGLE.saveTag, "Save 17% annually");
  assert.equal(CYCLE_TOGGLE.yearly, "Annual");
  assert.equal(CYCLE_TOGGLE.monthly, "Monthly");
  assert.equal(MOST_POPULAR, "MOST POPULAR");
  assert.equal(CHECKOUT_COPY.refundLine, "7-day refund, processing fee applies.");
  // R11 PayPal 切换：具体费率从文案撤下（3.49%+$0.49 走后端配置，见 paypal.test.ts refundQuote 终值核）
  assert.equal(CHECKOUT_COPY.refundDetail.includes("3.9%"), false);
  assert.match(ACCOUNT_COPY.readOnlyNotice, /90 days/);
  assert.match(ACCOUNT_COPY.cancelBody, /read-only/);
});

test("页首与 H1-A 终裁逐字（Go all in 作废）", () => {
  assert.equal(PRICING_HEAD.h1, "Start small. Save time. Get on the air.");
  assert.equal(PRICING_HEAD.sub, "Every plan builds on the one below it.");
  assert.equal(PRICING_HEAD.eyebrow, "PLANS & PRICING");
});

test("CTA 三标签与三卡标语（v3 锁定串）", () => {
  assert.equal(free.cta, "Start free");
  assert.equal(basic.cta, "Choose Basic");
  assert.equal(pro.cta, "Choose Pro");
  assert.equal(free.tagline, "Start here — no card needed.");
  assert.equal(basic.tagline, "Everything you need to pass");
  assert.equal(pro.tagline, "The whole station");
});

test("Free 卡底微文案（终审保留）；做减法终态：仍无对比表/FAQ，计费说明只走 PRICING_BILLING_COPY", () => {
  assert.equal(free.footnote, "You only pay when you want more.");
  assert.equal(basic.footnote, undefined);
  assert.equal(pro.footnote, undefined);
});

test("Waffo 店铺审核（t_a6b69881）：付费卡计费说明 = 月/年计费 + 自动续订 + 可随时取消，与付款页同一术语族", () => {
  const note = PRICING_BILLING_COPY.note;
  assert.match(note, /Billed monthly or yearly\./);
  assert.match(note, /Renews automatically until you turn it off\./);
  assert.ok(note.endsWith(" Cancel anytime."));
  assert.equal(CHECKOUT_COPY.cancelLine, "Cancel anytime.");
  assert.ok(CHECKOUT_COPY.renewOnYearly.endsWith("until you turn it off."));
  // 定价真源不变：说明里的周期与价格全部来自 PLAN_CARDS，文案自身不带任何金额
  assert.ok(!/\$/.test(note) && !/\$/.test(PRICING_BILLING_COPY.altLead));
});

test("定价卡源码守卫（t_a6b69881）：另一周期价格与计费说明常驻渲染，无 JS 的预渲染 HTML 读得到", () => {
  const src = readFileSync(new URL("../web/src/pages/PricingPage.tsx", import.meta.url), "utf8");
  // 另一周期价格取自价格真源（yearly↔monthly 互补），不是手写第二份价格
  assert.match(src, /plan\.prices\[cycle === 'yearly' \? 'monthly' : 'yearly'\]/);
  assert.match(src, /PRICING_BILLING_COPY\.altLead\} \$\{altPrice\.value\}\$\{altPrice\.unit\}/);
  // 付费卡 CTA 下渲染计费说明；Free 卡保留原微文案
  assert.match(src, /isFree \? plan\.footnote : PRICING_BILLING_COPY\.note/);
  // 两段都不藏在 hidden / noscript 里（无 JS 与有 JS 是同一份 DOM 文本）
  for (const m of src.matchAll(/<(p|span|div)[^>]*className="pricing-card__(alt|footnote)"[^>]*>/g)) {
    assert.ok(!/\bhidden\b/.test(m[0]), `披露节点不得 hidden: ${m[0]}`);
  }
});

test("卡内权益清单逐字抽核（v3 §6 条目）", () => {
  assert.deepEqual(basic.features, [
    "Everything in Free",
    "Deep explanations, no monthly cap",
    "Missed-question loop and a 14-day plan that ends on exam day — coming soon",
    "Bookmarks and streaks synced across your devices — coming soon",
    "Printable cut-lists, batch runs, saved builds",
    "Custom CW strings at every speed, with stats",
    "Full frequency views, ready to print",
  ]);
  assert.deepEqual(pro.features.slice(4), [
    "Logbook workbench — coming soon",
    "Sync LoTW, QRZ, eQSL and ClubLog — coming soon.",
    "Voice logging, 60 min/month — coming soon",
  ]);
  assert.equal(free.features.length, 6);
});

test("禁词扫描（22 项禁词表 + 定价否决词）零命中", () => {
  const all = JSON.stringify({
    PRICING_HEAD, CYCLE_TOGGLE, PLAN_CARDS, MOST_POPULAR, PRICING_BILLING_COPY, CHECKOUT_COPY, ACCOUNT_COPY,
  });
  const banned = [
    "free forever", "forever", "unlimited", "always", "stay free", "export anytime",
    "sign up free", "$9.99", "$19.99", "$4.99", "$39", "$79", "$4.90", "$9.90",
    "money-back", "guarantee", "discount", "promo", "sale", "best value",
    "dues", "Get everything", "Go all in",
  ];
  for (const w of banned) assert.ok(!all.includes(w), `banned word hit: ${w}`);
});

test("每句 ≤94 字符（390px 断行预算，按句切分）", () => {
  const texts = [
    ...PLAN_CARDS.flatMap((p) => p.features),
    PRICING_HEAD.h1, PRICING_HEAD.sub,
    free.tagline, basic.tagline, pro.tagline,
    ...(free.footnote ? [free.footnote] : []),
    CHECKOUT_COPY.refundLine, CHECKOUT_COPY.refundDetail,
    CHECKOUT_COPY.renewOnMonthly, CHECKOUT_COPY.renewOnYearly, CHECKOUT_COPY.renewOff,
    PRICING_BILLING_COPY.note,
    ACCOUNT_COPY.readOnlyNotice, ACCOUNT_COPY.cancelBody,
  ];
  const sentences = texts.flatMap((t) => t.split(/(?<=\.)\s+/));
  for (const s of sentences) {
    assert.ok(s.length <= 94, `>94 chars (${s.length}): ${s}`);
  }
});

test("英文交付串零全角字符", () => {
  const all = JSON.stringify({ PRICING_HEAD, CYCLE_TOGGLE, PLAN_CARDS, PRICING_BILLING_COPY, CHECKOUT_COPY, ACCOUNT_COPY });
  assert.ok(!/[＀-￯]/.test(all), "fullwidth char found");
});
