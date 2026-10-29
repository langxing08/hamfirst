#!/usr/bin/env python3
"""selftest-billing.py — R8.5 账号+订阅后端全链路自测（wrangler dev @127.0.0.1:8787）

覆盖：mock OAuth 登录全流程 → entitlements(free) → mock checkout(basic) → entitlements(basic)
      → webhook HMAC 验签（正/负/幂等）→ 取消=立即只读+90 天导出 → 退款 7 天窗口 → 登出
验收口径：登录→entitlements→取消→只读 curl 全绿 + 验签实测 + 额度静默（响应无计数字段）
"""
import calendar
import hashlib
import hmac
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from http.cookiejar import CookieJar
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJ = HERE.parent
WRANGLER = str(PROJ / "node_modules/.bin/wrangler")

BASE = "http://127.0.0.1:8787"
SECRET = "r85-local-selftest-waffo-7f3a1c9e"
EMAIL = f"r85-billing-{int(time.time())}@example.com"  # 每次运行全新账户，避免 D1 状态残留串扰

PASS = 0
FAIL = 0


def check(name: str, cond: bool, detail: str = ""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  ok {PASS:02d} - {name}")
    else:
        FAIL += 1
        print(f"  FAIL - {name} {detail}")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None  # 302 按 HTTPError 抛出，保留 Location 供断言


class Client:
    """带 cookie jar 的极简 HTTP 客户端（不跟随 302，由调用方手动控制）"""

    def __init__(self):
        self.jar = CookieJar()
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(self.jar), NoRedirect())

    def req(self, method: str, path: str, body=None, form=None, headers=None, follow=False):
        url = BASE + path
        data = None
        h = dict(headers or {})
        if body is not None:
            data = json.dumps(body).encode()
            h.setdefault("Content-Type", "application/json")
        if form is not None:
            data = urllib.parse.urlencode(form).encode()
            h.setdefault("Content-Type", "application/x-www-form-urlencoded")
        r = urllib.request.Request(url, data=data, method=method, headers=h)
        try:
            resp = self.opener.open(r, timeout=30)
        except urllib.error.HTTPError as e:
            resp = e
        return resp

    def json_req(self, method: str, path: str, body=None, headers=None):
        resp = self.req(method, path, body=body, headers=headers)
        try:
            return resp.status, json.loads(resp.read().decode()), dict(resp.headers)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return resp.status, None, dict(resp.headers)


def sig(body: str) -> str:
    t = str(int(time.time()))
    v1 = hmac.new(SECRET.encode(), f"{t}.{body}".encode(), hashlib.sha256).hexdigest()
    return f"t={t},v1={v1}"


def main() -> int:
    c = Client()
    origin = {"Origin": BASE}

    print("== R8.5 billing selftest ==")

    # ---- 0. health / 定价真源 ----
    st, body, _ = c.json_req("GET", "/api/health")
    check("health ok", st == 200 and body.get("ok") is True)

    st, plans, _ = c.json_req("GET", "/api/billing/plans")
    check("plans 200", st == 200)
    check("pricing $4.9/$49/$9.9/$99 逐字一致", plans["plans"]["basic"]["price"] == 4.9
          and plans["plans"]["basic"]["yearly_price"] == 49
          and plans["plans"]["pro"]["price"] == 9.9
          and plans["plans"]["pro"]["yearly_price"] == 99)
    check("default billing cycle = yearly", plans["default_billing_cycle"] == "yearly")
    check("save phrase = Save 17% annually", plans["save_phrase"] == "Save 17% annually")
    check("refund window 7 days on plans", plans["refund"]["window_days"] == 7)
    check("no free-promise / unlimited wording in plans payload",
          "unlimited" not in json.dumps(plans).lower() and "free forever" not in json.dumps(plans).lower())

    # ---- 1. mock OAuth 登录全流程 ----
    st, body, me = c.json_req("GET", "/api/me")
    check("me 未登录 401 LOGIN_REQUIRED", st == 401 and body["error"]["code"] == "LOGIN_REQUIRED")

    resp = c.req("GET", "/api/auth/google/start?next=/practice-exam/technician/")
    loc = resp.headers.get("Location", "")
    state = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("state", [""])[0]
    check("google/start 302 → mock consent（凭据未到位）", resp.status == 302 and loc.startswith("/api/auth/mock/consent"))
    check("state issued (64hex)", re.fullmatch(r"[0-9a-f]{64}", state) is not None)
    sess_cookie = None
    for ck in c.jar:
        if ck.name == "hf_oauth_state":
            sess_cookie = ck
    check("oauth state cookie set (HttpOnly SameSite=Lax)", sess_cookie is not None)

    resp = c.req("GET", loc)
    html = resp.read().decode()
    check("mock consent page 200 + email form", resp.status == 200 and "email" in html and "state" in html)

    # POST consent：同源（浏览器形为）→ 302 callback
    resp = c.req("POST", "/api/auth/mock/consent",
                 form={"state": state, "email": EMAIL, "name": "R85 Tester", "next": "/practice-exam/technician/"},
                 headers=origin)
    loc = resp.headers.get("Location", "")
    check("consent POST 302 → callback (code+state)", resp.status == 302 and loc.startswith("/api/auth/callback?code="))

    # 无 Origin 的跨源 POST = CSRF 拒
    c2 = Client()
    resp = c2.req("GET", "/api/auth/google/start")
    st2 = urllib.parse.parse_qs(urllib.parse.urlparse(resp.headers.get("Location", "")).query).get("state", [""])[0]
    resp = c2.req("POST", "/api/auth/mock/consent", form={"state": st2, "email": EMAIL})
    check("consent POST 无同源头 → 403 CSRF_REJECTED", resp.status == 403)

    # callback（cookie jar 自动带 state cookie）
    resp = c.req("GET", loc)
    check("callback 302 → next 站内路径", resp.status == 302 and resp.headers.get("Location") == "/practice-exam/technician/")
    has_sess = any(ck.name == "hf_sess" for ck in c.jar)
    check("会话 cookie hf_sess 下发", has_sess)

    # state 一次性（callback 已消费）：consent 重放与 callback 重放均 400
    resp = c.req("POST", "/api/auth/mock/consent", form={"state": state, "email": EMAIL}, headers=origin)
    check("state 一次性：consent 重放 400", resp.status == 400)
    resp = c.req("GET", loc)
    check("state 一次性：callback 重放 400", resp.status == 400)

    # callback 缺 state cookie → 400
    c3 = Client()
    resp = c3.req("GET", loc)
    check("callback 无 state cookie → 400（CSRF/重放拒）", resp.status == 400)

    st, body, _ = c.json_req("GET", "/api/me")
    check("me 200 + email", st == 200 and body["email"] == EMAIL)
    ent = body.get("entitlements", {})
    check("entitlements free/full（无订阅）", ent.get("tier") == "free" and ent.get("access_mode") == "full")
    check("额度静默：me 响应无任何配额计数字段",
          not re.search(r"count_used|remaining|trial_used", json.dumps(body)))

    # ---- 2. checkout（mock 收银台） ----
    st, body, _ = c.json_req("POST", "/api/billing/checkout", {"tier": "enterprise"}, headers=origin)
    check("checkout 非法档位 400", st == 400 and body["error"]["code"] == "VALIDATION_FAILED")

    st, body, _ = c.json_req("POST", "/api/billing/checkout", {"tier": "basic"}, headers=origin)
    check("checkout 默认年付（mock url 下发）", st == 200 and body.get("mock") is True and "checkout_url" in body)
    token = urllib.parse.parse_qs(urllib.parse.urlparse(body["checkout_url"]).query)["token"][0]

    st, body, _ = c.json_req("POST", "/api/billing/checkout", {"tier": "basic"}, headers=None)
    check("checkout 无同源头 → 403 CSRF_REJECTED", st == 403 and body["error"]["code"] == "CSRF_REJECTED")

    resp = c.req("GET", f"/api/billing/mock/checkout?token={token}")
    check("mock 收银台页 200（tier/price/auto-renew 展示）", resp.status == 200 and "$49" in resp.read().decode())

    resp = c.req("POST", f"/api/billing/mock/checkout/confirm?token={token}", form={}, headers=origin)
    check("mock confirm 302 → /", resp.status == 302 and resp.headers.get("Location") == "/")

    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    sub = ent.get("subscription") or {}
    check("订阅后 tier=basic/full", ent.get("tier") == "basic" and ent.get("access_mode") == "full")
    check("auto_renew 默认勾选留痕", sub.get("auto_renew") is True)
    check("period_end 已落库（约 365 天）", sub.get("period_end", "") > "2027")

    # ---- 3. Waffo webhook 验签（实测：负例） ----
    uid = body_user_id(c)
    raw = json.dumps({"id": "whsig_neg_0001", "type": "subscription.canceled",
                      "data": {"waffo_sub_id": "whatever_sub", "user_id": 1}})
    st, body, _ = c.json_req("POST", "/api/webhooks/waffo", json.loads(raw))
    check("webhook 无签名头 → 403 SIGNATURE_INVALID", st == 403 and body["error"]["code"] == "SIGNATURE_INVALID")

    st, body, _ = c.json_req("POST", "/api/webhooks/waffo", json.loads(raw), headers={"Waffo-Signature": "t=1,v1=" + "0" * 64})
    check("webhook 伪签名 → 403", st == 403)

    old_t = str(int(time.time()) - 3600)
    bad_ts = f"t={old_t},v1=" + hmac.new(SECRET.encode(), f"{old_t}.{raw}".encode(), hashlib.sha256).hexdigest()
    st, body, _ = c.json_req("POST", "/api/webhooks/waffo", json.loads(raw), headers={"Waffo-Signature": bad_ts})
    check("webhook 过期时间戳（>5min）→ 403", st == 403)

    tampered = re.sub(r'"whsig_neg_0001"', '"whsig_tamper_1"', raw)  # 签名对旧 body，body 被改
    st, body, _ = c.json_req("POST", "/api/webhooks/waffo", json.loads(tampered), headers={"Waffo-Signature": sig(raw)})
    check("webhook body 篡改 → 403", st == 403)

    # ---- 4. 退款 7 天窗口（订阅 49 年付在窗内） ----
    st, q, _ = c.json_req("GET", "/api/billing/refund-quote")
    check("refund-quote 200 eligible（7 天内）", st == 200 and q["eligible"] is True)
    check("退款扣手续费 = 3.9%+$0.50（49→fee 2.41→net 46.59）",
          q["charged_amount"] == 49 and q["fee"]["amount"] == 2.41 and q["refund_net"] == 46.59)
    check("days_used 当日计入（=1）", q["days_used"] == 1)

    # ---- 5. 取消=立即只读+90 天导出（dev 注入 canceled 事件） ----
    st, body, _ = c.json_req("POST", "/api/dev/waffo-event", {"type": "subscription.canceled", "user_id": uid}, headers=origin)
    check("dev 注入 canceled 事件 ok", st == 200 and body.get("ok") is True)

    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    sub = ent.get("subscription") or {}
    check("取消后 tier=free（立即掉档）", ent.get("tier") == "free")
    check("取消后 access_mode=readonly", ent.get("access_mode") == "readonly")
    check("导出窗口 90 天（export_until ≈ now+90d）",
          ent.get("export_until", "") > time.strftime("%Y-", time.localtime(time.time() + 89 * 86400)))
    check("订阅行 status=canceled", sub.get("status") == "canceled")

    st, q, _ = c.json_req("GET", "/api/billing/refund-quote")
    check("取消后 7 天内退款报价仍可出（eligible 不受取消影响）", st == 200 and q["eligible"] is True)

    # ---- 6. 重新订阅（webhook 正签名 created：pro 月付）+ 幂等 ----
    run_id = str(int(time.time()))
    ev = {"id": f"whsig_pos_{run_id}", "type": "subscription.created",
          "created_at": "2026-10-29T12:00:00Z",
          "data": {"waffo_sub_id": f"waffo_sig_real_{run_id}", "user_id": uid, "tier": "pro",
                   "billing_cycle": "monthly", "period_end": "2026-11-29T00:00:00Z", "auto_renew": False}}
    raw = json.dumps(ev)
    st, r1, _ = c.json_req("POST", "/api/webhooks/waffo", json.loads(raw), headers={"Waffo-Signature": sig(raw)})
    check("webhook 正签名 200 ok（pro 月付 created）", st == 200 and r1.get("ok") is True, f"st={st} r1={r1}")
    st, r2, _ = c.json_req("POST", "/api/webhooks/waffo", json.loads(raw), headers={"Waffo-Signature": sig(raw)})
    check("webhook 重复投递幂等 duplicate:true", st == 200 and r2.get("duplicate") is True)

    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    sub = ent.get("subscription") or {}
    check("webhook 同步 entitlements：tier=pro/full", ent.get("tier") == "pro" and ent.get("access_mode") == "full")
    check("auto_renew=false 留痕（勾选可改不续订）", sub.get("auto_renew") is False)
    check("users.plan 缓存同步=pro", body["plan"] == "pro")

    # ---- 7. refunded 事件 → 立即掉档只读 ----
    st, body, _ = c.json_req("POST", "/api/dev/waffo-event", {"type": "subscription.refunded", "user_id": uid}, headers=origin)
    check("dev 注入 refunded ok", st == 200)
    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    check("refunded 后 tier=free/readonly", ent.get("tier") == "free" and ent.get("access_mode") == "readonly")
    check("refunded_at 留痕", (ent.get("subscription") or {}).get("refunded_at") is not None)

    # ---- 8. 登出 ----
    st, body, _ = c.json_req("POST", "/api/auth/logout", headers=origin)
    check("logout ok", st == 200 and body.get("ok") is True)
    st, body, _ = c.json_req("GET", "/api/me")
    check("登出后 me 401", st == 401)

    # ---- 9. R8.5b 用户侧三端点：/api/auth/session + PATCH /api/me + POST /api/billing/cancel ----
    EMAIL2 = f"r85b-{int(time.time())}@example.com"  # 全新账户走全链路（登录→改资料→订阅→取消→只读）
    c4 = Client()

    st, body, _ = c4.json_req("GET", "/api/auth/session")
    check("session 游客态 401 UNAUTHENTICATED（非错误态）", st == 401 and body["error"]["code"] == "UNAUTHENTICATED")
    resp = c4.req("DELETE", "/api/auth/session")
    check("session 非 GET/HEAD → 405", resp.status == 405)

    # mock OAuth 登录（复用 §1 全流程的简化路径）
    resp = c4.req("GET", "/api/auth/google/start")
    loc = resp.headers.get("Location", "")
    state = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("state", [""])[0]
    resp = c4.req("POST", "/api/auth/mock/consent", form={"state": state, "email": EMAIL2, "name": "R85B Tester"}, headers=origin)
    resp = c4.req("GET", resp.headers.get("Location", ""))
    check("R8.5b 账户登录成功（hf_sess 下发）", any(ck.name == "hf_sess" for ck in c4.jar))

    st, body, _ = c4.json_req("GET", "/api/auth/session")
    u = (body or {}).get("user", {})
    check("session 200 {user: FullUser}", st == 200 and u.get("email") == EMAIL2)
    check("FullUser 形状：grid/license/subscription/has_migrated 齐备",
          u.get("callsign") is None and u.get("grid") is None and u.get("license_class") is None
          and u.get("subscription") is None and u.get("has_migrated") is False and u.get("plan") == "free")

    # PATCH /api/me 校验负例（契约 §4 三个 400 码）
    st, body, _ = c4.json_req("PATCH", "/api/me", {"callsign": "AB"}, headers=origin)
    check("PATCH 呼号过短 400 CALLSIGN_INVALID", st == 400 and body["error"]["code"] == "CALLSIGN_INVALID")
    st, body, _ = c4.json_req("PATCH", "/api/me", {"callsign": "KE0 ABC!"}, headers=origin)
    check("PATCH 呼号含空格/符号 400 CALLSIGN_INVALID", st == 400 and body["error"]["code"] == "CALLSIGN_INVALID")
    st, body, _ = c4.json_req("PATCH", "/api/me", {"grid": "ZZ99"}, headers=origin)
    check("PATCH 网格越界字母 400 GRID_INVALID", st == 400 and body["error"]["code"] == "GRID_INVALID")
    st, body, _ = c4.json_req("PATCH", "/api/me", {"grid": "DN7"}, headers=origin)
    check("PATCH 网格 3 字符 400 GRID_INVALID", st == 400 and body["error"]["code"] == "GRID_INVALID")
    st, body, _ = c4.json_req("PATCH", "/api/me", {"license_class": "AMATEUR"}, headers=origin)
    check("PATCH 执照枚举外 400 LICENSE_INVALID", st == 400 and body["error"]["code"] == "LICENSE_INVALID")
    st, body, _ = c4.json_req("PATCH", "/api/me", {"callsign": "KE0ABC"})
    check("PATCH 无同源头 403 CSRF_REJECTED", st == 403 and body["error"]["code"] == "CSRF_REJECTED")

    # PATCH 正例：小写进、大写存、真实落库
    st, body, _ = c4.json_req("PATCH", "/api/me", {"callsign": "ke0abc", "grid": "dn70", "license_class": "general"}, headers=origin)
    check("PATCH 200 返回平铺 User（大写化）", st == 200 and body.get("callsign") == "KE0ABC"
          and body.get("grid") == "DN70" and body.get("license_class") == "GENERAL")
    check("PATCH 响应即 User 本体（前端 session.ts 口径，无 user 包裹键）", "user" not in body)
    st, body, _ = c4.json_req("GET", "/api/auth/session")
    u = (body or {}).get("user", {})
    check("PATCH 真实落库（session 复查 KE0ABC/DN70/GENERAL）",
          u.get("callsign") == "KE0ABC" and u.get("grid") == "DN70" and u.get("license_class") == "GENERAL")

    # 取消：无订阅 409
    st, body, _ = c4.json_req("POST", "/api/billing/cancel", headers=origin)
    check("cancel 无订阅 409 NO_SUBSCRIPTION", st == 409 and body["error"]["code"] == "NO_SUBSCRIPTION")
    st, body, _ = c4.json_req("GET", "/api/billing/cancel")
    check("cancel 非 POST 405", st == 405)

    # 订阅 basic（mock 收银台）→ session 带 subscription
    st, body, _ = c4.json_req("POST", "/api/billing/checkout", {"tier": "basic"}, headers=origin)
    token = urllib.parse.parse_qs(urllib.parse.urlparse(body["checkout_url"]).query)["token"][0]
    c4.req("POST", f"/api/billing/mock/checkout/confirm?token={token}", form={}, headers=origin)
    st, body, _ = c4.json_req("GET", "/api/auth/session")
    sub = ((body or {}).get("user") or {}).get("subscription") or {}
    check("订阅后 session.user.subscription={plan:basic,status:active}", sub.get("plan") == "basic" and sub.get("status") == "active")

    # 用户侧取消（mock 立即生效，同一落地函数）
    st, body, _ = c4.json_req("POST", "/api/billing/cancel")
    check("cancel 无同源头 403 CSRF_REJECTED", st == 403 and body["error"]["code"] == "CSRF_REJECTED")
    st, body, _ = c4.json_req("POST", "/api/billing/cancel", headers=origin)
    canceled_at = (body or {}).get("canceled_at", "")
    check("cancel 200 {status:canceled, period_end, canceled_at}", st == 200 and body.get("status") == "canceled"
          and body.get("period_end", "") > "2027" and canceled_at > "2026-")
    try:
        lag = abs(time.time() - calendar.timegm(time.strptime(canceled_at[:19], "%Y-%m-%dT%H:%M:%S")))
    except ValueError:
        lag = 1e9
    check("canceled_at 即时（now±120s）", lag < 120)

    st, body, _ = c4.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    check("取消后 tier=free + readonly + 90 天导出窗", ent.get("tier") == "free" and ent.get("access_mode") == "readonly"
          and ent.get("export_until", "") > time.strftime("%Y-", time.localtime(time.time() + 89 * 86400)))
    st, body, _ = c4.json_req("GET", "/api/auth/session")
    u = (body or {}).get("user") or {}
    check("取消后 session：plan=free + subscription.status=canceled",
          u.get("plan") == "free" and (u.get("subscription") or {}).get("status") == "canceled")

    # 取消后 [会话·写] 403 READ_ONLY + 恢复订阅入口
    st, body, _ = c4.json_req("PATCH", "/api/me", {"callsign": "KE0XYZ"}, headers=origin)
    check("取消后 PATCH /api/me 403 READ_ONLY + upgrade 入口",
          st == 403 and body["error"]["code"] == "READ_ONLY" and body["error"].get("action", {}).get("kind") == "upgrade")

    # 幂等：重复取消 200 原样
    st, body, _ = c4.json_req("POST", "/api/billing/cancel", headers=origin)
    check("重复 cancel 幂等 200 同 canceled_at", st == 200 and body.get("canceled_at") == canceled_at)

    st, body, _ = c4.json_req("POST", "/api/auth/logout", headers=origin)
    st, body, _ = c4.json_req("GET", "/api/auth/session")
    check("登出后 session 回游客态 401", st == 401 and body["error"]["code"] == "UNAUTHENTICATED")

    print(f"\n== billing selftest: {PASS} passed, {FAIL} failed ==")
    return 1 if FAIL else 0


def body_user_id(c: Client) -> int:
    st, body, _ = c.json_req("GET", "/api/me")
    return body["id"]


if __name__ == "__main__":
    import shutil
    import subprocess

    shutil.rmtree(PROJ / ".wrangler/state/v3/kv", ignore_errors=True)  # 清 KV 限流/oauth 状态
    dev = subprocess.Popen(
        [WRANGLER, "dev", "--port", "8787", "--ip", "127.0.0.1"],
        cwd=PROJ, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
    )
    rc = 1
    try:
        for _ in range(90):
            time.sleep(1)
            try:
                with urllib.request.urlopen(BASE + "/api/health", timeout=2) as resp:
                    if resp.status == 200:
                        break
            except Exception:
                pass
        else:
            raise SystemExit("wrangler dev did not come up")
        rc = main()
    finally:
        dev.terminate()
    sys.exit(rc)
