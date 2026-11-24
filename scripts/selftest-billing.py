#!/usr/bin/env python3
"""selftest-billing.py — R11.1 账号+订阅后端全链路自测（wrangler dev @127.0.0.1:8787，PayPal 版）

覆盖（Phase A，dev 无 PayPal 凭据）：
  mock OAuth 登录全流程 → entitlements(free) → mock checkout(basic) → entitlements(basic)
  → webhook 缺凭据 501 → 退款 7 天窗口（费率 3.49%+$0.49 老板终裁）
  → 取消=立即只读+90 天导出 → dev 注入 ACTIVATED/CANCELLED/REFUNDED → 登出 → R8.5b 三端点
覆盖（Phase B，--var 注入 PayPal 凭据 + 本地 mock 上游 @8788，端口 SELFTEST_MOCK_PP_PORT 可配）：
  checkout 真模式 approval link → webhook 证书验签（无头拒/坏签名拒/好签名过+幂等）
  → 用户侧 cancel 调远端取消 API + 本地降档
验收口径：登录→entitlements→取消→只读 curl 全绿 + 验签实测 + 额度静默（响应无计数字段）
"""
import calendar
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.cookiejar import CookieJar
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJ = HERE.parent
WRANGLER = str(PROJ / "node_modules/.bin/wrangler")

BASE = "http://127.0.0.1:8787"
# 本地 PayPal mock 上游端口（Phase B；代码经 PAYPAL_API_BASE 指向）。
# 环境变量 SELFTEST_MOCK_PP_PORT 可配（默认 8788）：与其它 agent 的 wrangler dev 撞端口时改这里即可。
MOCK_PP_PORT = int(os.environ.get("SELFTEST_MOCK_PP_PORT", "8788"))
MOCK_PP = f"http://127.0.0.1:{MOCK_PP_PORT}"
EMAIL = f"r111-billing-{int(time.time())}@example.com"  # 每次运行全新账户，避免 D1 状态残留串扰
RUN_TAG = str(int(time.time()))
# Phase B 事件 id 必须每次运行唯一：幂等按 PayPal 事件 id 去重（webhook_events.id），本地 D1 跨运行持久，
# 固定 id 会让第二次起 ACTIVATED 被当 duplicate 吞掉（200 ok 但不落库）→ 后续 5 条连锁 FAIL
def ev_id(stem: str) -> str:
    return f"{stem}-{RUN_TAG}"


# Phase B 的 PayPal 订阅 id 同理必须每次唯一：subscriptions.provider_sub_id 为 UNIQUE，本地 D1 里留着上一轮
# 同 id 的行时，ACTIVATED 的 INSERT 撞唯一键 → 整个 batch 回滚 → 500
PP_SUB = f"I-PP-SUB-{RUN_TAG}"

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


# ---------- 本地 PayPal mock 上游（Phase B） ----------

PP_CANCEL_CALLS: list[str] = []  # 记录被取消的 subscription id


class MockPayPalHandler(BaseHTTPRequestHandler):
    def log_message(self, *a):  # 静默
        pass

    def _json(self, status: int, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length).decode() if length else ""
        if self.path.endswith("/v1/oauth2/token"):
            self._json(200, {"access_token": "mock-token", "expires_in": 3200})
        elif self.path.endswith("/v1/notifications/verify-webhook-signature"):
            payload = json.loads(raw)
            ok = payload.get("transmission_sig") == "GOOD-SIG" and payload.get("webhook_id") == "WH-LOCALTEST"
            self._json(200, {"verification_status": "SUCCESS" if ok else "FAILURE"})
        elif self.path == "/v1/billing/subscriptions":
            self._json(201, {
                "id": "I-MOCKSUB-1", "status": "APPROVAL_PENDING",
                "links": [
                    {"href": "https://mock.paypal.test/approve/I-MOCKSUB-1", "rel": "approve"},
                    {"href": "https://mock.paypal.test/self", "rel": "self"},
                ],
            })
        elif re.fullmatch(r"/v1/billing/subscriptions/[^/]+/cancel", self.path):
            PP_CANCEL_CALLS.append(self.path.rsplit("/", 1)[0].rsplit("/", 1)[1])
            self.send_response(204)
            self.send_header("Content-Length", "0")
            self.end_headers()
        else:
            self._json(404, {"message": "no_such_path"})


def pp_headers(sig="GOOD-SIG") -> dict:
    """PayPal 传输头五件套（本地 mock 以 transmission_sig 判定验签）"""
    return {
        "PayPal-Auth-Algo": "SHA256withRSA",
        "PayPal-Cert-Url": f"{MOCK_PP}/cert",
        "PayPal-Transmission-Id": "tid-local-1",
        "PayPal-Transmission-Sig": sig,
        "PayPal-Transmission-Time": "2026-11-04T00:00:00Z",
    }


def start_mock_paypal() -> ThreadingHTTPServer:
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", MOCK_PP_PORT), MockPayPalHandler)
    except OSError as e:
        raise SystemExit(
            f"[selftest-billing] 本地 PayPal mock 上游端口 {MOCK_PP_PORT} 起不来：{e}\n"
            f"  → 端口被占（常见：别的 agent 的 wrangler dev --port {MOCK_PP_PORT}）。"
            f"换端口重跑：SELFTEST_MOCK_PP_PORT=<空闲端口> python3 scripts/selftest-billing.py"
        ) from e
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


# ---------- Phase A：dev 无凭据（mock 收银台 + dev 注入器） ----------

def phase_a() -> int:
    c = Client()
    origin = {"Origin": BASE}

    print("== R11.1 billing selftest · Phase A (dev, no PayPal creds) ==")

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
    st, body, _ = c.json_req("GET", "/api/me")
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

    resp = c.req("POST", "/api/auth/mock/consent",
                 form={"state": state, "email": EMAIL, "name": "R111 Tester", "next": "/practice-exam/technician/"},
                 headers=origin)
    loc = resp.headers.get("Location", "")
    check("consent POST 302 → callback (code+state)", resp.status == 302 and loc.startswith("/api/auth/callback?code="))

    c2 = Client()
    resp = c2.req("GET", "/api/auth/google/start")
    st2 = urllib.parse.parse_qs(urllib.parse.urlparse(resp.headers.get("Location", "")).query).get("state", [""])[0]
    resp = c2.req("POST", "/api/auth/mock/consent", form={"state": st2, "email": EMAIL})
    check("consent POST 无同源头 → 403 CSRF_REJECTED", resp.status == 403)

    resp = c.req("GET", loc)
    check("callback 302 → next 站内路径", resp.status == 302 and resp.headers.get("Location") == "/practice-exam/technician/")
    has_sess = any(ck.name == "hf_sess" for ck in c.jar)
    check("会话 cookie hf_sess 下发", has_sess)

    resp = c.req("POST", "/api/auth/mock/consent", form={"state": state, "email": EMAIL}, headers=origin)
    check("state 一次性：consent 重放 400", resp.status == 400)
    resp = c.req("GET", loc)
    check("state 一次性：callback 重放 400", resp.status == 400)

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
    check("mock 收银台页 200（tier/price 展示）", resp.status == 200 and "$49" in resp.read().decode())

    resp = c.req("POST", f"/api/billing/mock/checkout/confirm?token={token}", form={}, headers=origin)
    check("mock confirm 302 → /", resp.status == 302 and resp.headers.get("Location") == "/")

    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    sub = ent.get("subscription") or {}
    check("订阅后 tier=basic/full", ent.get("tier") == "basic" and ent.get("access_mode") == "full")
    check("auto_renew 默认开（PayPal 订阅天然自动续订）", sub.get("auto_renew") is True)
    check("period_end 已落库（约 365 天）", sub.get("period_end", "") > "2027")

    # ---- 3. PayPal webhook 缺凭据 → 501 NOT_READY（dev 不裸开无签 webhook） ----
    uid = body_user_id(c)
    st, body, _ = c.json_req("POST", "/api/webhooks/paypal",
                             {"id": "WH-LOCAL-0001", "event_type": "BILLING.SUBSCRIPTION.CANCELLED",
                              "resource": {"id": "whatever_sub", "custom_id": str(uid)}}, headers=pp_headers())
    check("webhook 缺凭据 → 501 NOT_READY（Phase B 验签实测）",
          st == 501 and body["error"]["code"] == "NOT_READY")

    # ---- 4. 退款 7 天窗口（费率=老板 2026-11-04 终裁 3.49%+$0.49） ----
    st, q, _ = c.json_req("GET", "/api/billing/refund-quote")
    check("refund-quote 200 eligible（7 天内）", st == 200 and q["eligible"] is True)
    check("退款扣手续费 = 3.49%+$0.49（49→fee 2.20→net 46.80）",
          q["charged_amount"] == 49 and q["fee"]["rate_percent"] == 3.49 and q["fee"]["amount"] == 2.2
          and q["refund_net"] == 46.8)
    check("days_used 当日计入（=1）", q["days_used"] == 1)

    # ---- 5. 取消=立即只读+90 天导出（dev 注入 CANCELLED） ----
    st, body, _ = c.json_req("POST", "/api/dev/billing-event", {"type": "CANCELLED", "user_id": uid}, headers=origin)
    check("dev 注入 CANCELLED 事件 ok", st == 200 and body.get("ok") is True)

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

    # ---- 6. 重新订阅（dev 注入 ACTIVATED：pro 月付）+ 幂等 ----
    ev_id = f"dev-act-{int(time.time())}"
    st, body, _ = c.json_req("POST", "/api/dev/billing-event",
                             {"type": "ACTIVATED", "user_id": uid, "id": ev_id}, headers=origin)
    check("dev 注入 ACTIVATED ok（重新激活既有订阅行）", st == 200 and body.get("ok") is True)
    st, body, _ = c.json_req("POST", "/api/dev/billing-event",
                             {"type": "ACTIVATED", "user_id": uid, "id": ev_id}, headers=origin)
    check("事件重复投递幂等 duplicate:true", st == 200 and body.get("duplicate") is True)

    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    check("事件同步 entitlements：重新激活 basic/full", ent.get("tier") == "basic" and ent.get("access_mode") == "full")
    check("users.plan 缓存同步=basic", body["plan"] == "basic")

    # ---- 7. REFUNDED 事件 → 立即掉档只读 ----
    st, body, _ = c.json_req("POST", "/api/dev/billing-event", {"type": "REFUNDED", "user_id": uid}, headers=origin)
    check("dev 注入 REFUNDED ok", st == 200)
    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    check("REFUNDED 后 tier=free/readonly", ent.get("tier") == "free" and ent.get("access_mode") == "readonly")
    check("refunded_at 留痕", (ent.get("subscription") or {}).get("refunded_at") is not None)

    # ---- 8. 登出 ----
    st, body, _ = c.json_req("POST", "/api/auth/logout", headers=origin)
    check("logout ok", st == 200 and body.get("ok") is True)
    st, body, _ = c.json_req("GET", "/api/me")
    check("登出后 me 401", st == 401)

    # ---- 9. R8.5b 用户侧三端点：/api/auth/session + PATCH /api/me + POST /api/billing/cancel ----
    EMAIL2 = f"r111b-{int(time.time())}@example.com"  # 全新账户走全链路（登录→改资料→订阅→取消→只读）
    c4 = Client()

    st, body, _ = c4.json_req("GET", "/api/auth/session")
    check("session 游客态 401 UNAUTHENTICATED（非错误态）", st == 401 and body["error"]["code"] == "UNAUTHENTICATED")
    resp = c4.req("DELETE", "/api/auth/session")
    check("session 非 GET/HEAD → 405", resp.status == 405)

    resp = c4.req("GET", "/api/auth/google/start")
    loc = resp.headers.get("Location", "")
    state = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("state", [""])[0]
    resp = c4.req("POST", "/api/auth/mock/consent", form={"state": state, "email": EMAIL2, "name": "R111B Tester"}, headers=origin)
    resp = c4.req("GET", resp.headers.get("Location", ""))
    check("R8.5b 账户登录成功（hf_sess 下发）", any(ck.name == "hf_sess" for ck in c4.jar))

    st, body, _ = c4.json_req("GET", "/api/auth/session")
    u = (body or {}).get("user", {})
    check("session 200 {user: FullUser}", st == 200 and u.get("email") == EMAIL2)
    check("FullUser 形状：grid/license/subscription/has_migrated 齐备",
          u.get("callsign") is None and u.get("grid") is None and u.get("license_class") is None
          and u.get("subscription") is None and u.get("has_migrated") is False and u.get("plan") == "free")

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

    # 用户侧取消（dev mock 立即生效，同一落地函数）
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

    st, body, _ = c4.json_req("PATCH", "/api/me", {"callsign": "KE0XYZ"}, headers=origin)
    check("取消后 PATCH /api/me 403 READ_ONLY + upgrade 入口",
          st == 403 and body["error"]["code"] == "READ_ONLY" and body["error"].get("action", {}).get("kind") == "upgrade")

    st, body, _ = c4.json_req("POST", "/api/billing/cancel", headers=origin)
    check("重复 cancel 幂等 200 同 canceled_at", st == 200 and body.get("canceled_at") == canceled_at)

    st, body, _ = c4.json_req("POST", "/api/auth/logout", headers=origin)
    st, body, _ = c4.json_req("GET", "/api/auth/session")
    check("登出后 session 回游客态 401", st == 401 and body["error"]["code"] == "UNAUTHENTICATED")
    return 0


# ---------- Phase B：--var 注入 PayPal 凭据 + 本地 mock 上游 ----------

PP_VARS = [
    f"PAYPAL_API_BASE:{MOCK_PP}",
    "PAYPAL_CLIENT_ID:localtest",
    "PAYPAL_CLIENT_SECRET:localtest",
    "PAYPAL_WEBHOOK_ID:WH-LOCALTEST",
    "PAYPAL_PLAN_BASIC_MONTHLY:P-BM-LOCAL",
    "PAYPAL_PLAN_BASIC_YEARLY:P-BY-LOCAL",
    "PAYPAL_PLAN_PRO_MONTHLY:P-PM-LOCAL",
    "PAYPAL_PLAN_PRO_YEARLY:P-PY-LOCAL",
]


def phase_b() -> int:
    c = Client()
    origin = {"Origin": BASE}

    print("== R11.1 billing selftest · Phase B (PayPal creds + local mock upstream) ==")

    # 登录一个新账户
    email = f"r111pp-{int(time.time())}@example.com"
    resp = c.req("GET", "/api/auth/google/start")
    loc = resp.headers.get("Location", "")
    state = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("state", [""])[0]
    resp = c.req("POST", "/api/auth/mock/consent", form={"state": state, "email": email, "name": "R111 PP"}, headers=origin)
    c.req("GET", resp.headers.get("Location", ""))  # callback 换会话
    st, body, _ = c.json_req("GET", "/api/me")
    uid = body["id"]
    check("Phase B 登录 ok（uid=%s）" % uid, st == 200 and uid > 0)

    # ---- 1. checkout 真模式：approval link ----
    st, body, _ = c.json_req("POST", "/api/billing/checkout", {"tier": "pro", "billing_cycle": "monthly"}, headers=origin)
    check("checkout 真模式 200（mock:false）", st == 200 and body.get("mock") is False)
    check("checkout 返回 PayPal approval link + subscription_id",
          body.get("checkout_url") == "https://mock.paypal.test/approve/I-MOCKSUB-1"
          and body.get("subscription_id") == "I-MOCKSUB-1")

    # ---- 2. webhook 证书验签：负例（无头/坏签名） ----
    payload = {"id": ev_id("WH-PPNEG"), "event_type": "BILLING.SUBSCRIPTION.CANCELLED",
               "resource": {"id": "whatever", "custom_id": str(uid)}}
    st, body, _ = c.json_req("POST", "/api/webhooks/paypal", payload)  # 无 PayPal 传输头
    check("webhook 无传输头 → 403 SIGNATURE_INVALID", st == 403 and body["error"]["code"] == "SIGNATURE_INVALID")

    st, body, _ = c.json_req("POST", "/api/webhooks/paypal", payload, headers=pp_headers("BAD-SIG"))
    check("webhook 坏签名（verify=FAILURE）→ 403", st == 403 and body["error"]["code"] == "SIGNATURE_INVALID")

    # ---- 3. webhook 正例：ACTIVATED 升档 + 幂等 ----
    act = {"id": ev_id("WH-PPACT"), "event_type": "BILLING.SUBSCRIPTION.ACTIVATED",
           "create_time": "2026-11-04T00:00:00Z",
           "resource": {"id": PP_SUB, "plan_id": "P-PM-LOCAL", "custom_id": str(uid), "status": "ACTIVE",
                        "start_time": "2026-11-04T00:00:00Z",
                        "billing_info": {"next_billing_time": "2026-12-04T00:00:00Z"}}}
    st, r1, _ = c.json_req("POST", "/api/webhooks/paypal", act, headers=pp_headers())
    check("webhook 验签过（ACTIVATED）200 ok", st == 200 and r1.get("ok") is True, f"st={st} r1={r1}")
    st, r2, _ = c.json_req("POST", "/api/webhooks/paypal", act, headers=pp_headers())
    check("webhook 重复投递幂等 duplicate:true", st == 200 and r2.get("duplicate") is True)

    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    sub = ent.get("subscription") or {}
    check("ACTIVATED 同步：tier=pro/full（plan_id 反查 monthly pro）",
          ent.get("tier") == "pro" and ent.get("access_mode") == "full" and sub.get("billing_cycle") == "monthly")
    check("users.plan 缓存同步=pro", body["plan"] == "pro")

    # ---- 4. PAYMENT.SALE.COMPLETED 续期 ----
    sale = {"id": ev_id("WH-PPSALE"), "event_type": "PAYMENT.SALE.COMPLETED",
            "resource": {"id": f"SALE-{RUN_TAG}", "billing_agreement_id": PP_SUB, "custom_id": str(uid),
                         "amount": {"total": "9.90", "currency": "USD"}}}
    st, body, _ = c.json_req("POST", "/api/webhooks/paypal", sale, headers=pp_headers())
    check("SALE.COMPLETED 200（续期留痕）", st == 200 and body.get("ok") is True)

    # ---- 5. 用户侧 cancel：调远端取消 API + 本地降档 ----
    st, body, _ = c.json_req("POST", "/api/billing/cancel", headers=origin)
    check("cancel 真模式 200 canceled", st == 200 and body.get("status") == "canceled")
    check("PayPal 取消 API 已调（subscription id 对齐）", PP_CANCEL_CALLS == [PP_SUB],
          f"calls={PP_CANCEL_CALLS}")

    st, body, _ = c.json_req("GET", "/api/me")
    ent = body.get("entitlements", {})
    check("取消后 tier=free/readonly/90 天窗", ent.get("tier") == "free" and ent.get("access_mode") == "readonly"
          and ent.get("export_until", "") > time.strftime("%Y-", time.localtime(time.time() + 89 * 86400)))
    return 0


def body_user_id(c: Client) -> int:
    st, body, _ = c.json_req("GET", "/api/me")
    return body["id"]


def wait_up() -> bool:
    for _ in range(90):
        time.sleep(1)
        try:
            with urllib.request.urlopen(BASE + "/api/health", timeout=2) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            pass
    return False


def run_phase(extra_vars: list[str], fn) -> int:
    import subprocess
    cmd = [WRANGLER, "dev", "--port", "8787", "--ip", "127.0.0.1"]
    for v in extra_vars:
        cmd += ["--var", v]
    dev = subprocess.Popen(cmd, cwd=PROJ, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        if not wait_up():
            raise SystemExit("wrangler dev did not come up")
        return fn()
    finally:
        dev.terminate()


if __name__ == "__main__":
    import shutil
    import subprocess

    shutil.rmtree(PROJ / ".wrangler/state/v3/kv", ignore_errors=True)  # 清 KV 限流/oauth 状态
    # 应用迁移（含 0007 waffo_sub_id→provider_sub_id）
    subprocess.run([WRANGLER, "d1", "migrations", "apply", "DB", "--local"],
                   cwd=PROJ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
    rc = 1
    mock_srv = start_mock_paypal()
    try:
        rc_a = run_phase([], phase_a)
        rc_b = run_phase(PP_VARS, phase_b)
        rc = rc_a or rc_b
    finally:
        mock_srv.shutdown()
    print(f"\n== billing selftest: {PASS} passed, {FAIL} failed ==")
    sys.exit(1 if (FAIL or rc) else 0)
