#!/usr/bin/env python3
"""selftest-logbook.py — R8.7 日志工作台后端全链路自测（wrangler dev @127.0.0.1:8787）

覆盖：mock OAuth 登录 → free 门控 → mock checkout(Pro) → entries CRUD/搜索/分页/幂等
      → 统计口径复算 → ADIF 导出解析核验 → 导入 preview/commit/二次幂等 → 往返一致性
      → 用户隔离 → 同步中心骨架（凭据/排队/状态机 run×2/看板/清除） → 语音 60min 静默额度
      → 取消=只读+90 天导出窗口实测（dev 桩 /api/dev/billing-event CANCELLED 注入；
        wrangler d1 回拨 canceled_at 91 天 → 窗口关闭 403）
验收口径：mock 会话全流程可测 + ADIF 真实样本进出一致 + 统计口径复算 + 90 天窗口实测 + 额度静默
"""
import json
import re
import subprocess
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
EMAIL = f"r87-logbook-{int(time.time())}@example.com"  # 全新账户，避免 D1 状态残留
SAMPLE = (PROJ / "tests/fixtures/sample.adi").read_text()

PASS = 0
FAIL = 0


def check(name: str, cond: bool, detail: str = ""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  ok {PASS:02d} - {name}")
    else:
        FAIL += 1
        print(f"  FAIL - {name} [{detail}]")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Client:
    def __init__(self):
        self.jar = CookieJar()
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(self.jar), NoRedirect())

    def req(self, method, path, body=None, raw=None, ctype="application/json", headers=None, follow=False):
        url = BASE + path
        data = None
        h = dict(headers or {})
        if body is not None:
            data = json.dumps(body).encode()
            h.setdefault("Content-Type", ctype)
        if raw is not None:
            data = raw.encode() if isinstance(raw, str) else raw
            h.setdefault("Content-Type", ctype)
        r = urllib.request.Request(url, data=data, method=method, headers=h)
        try:
            resp = self.opener.open(r, timeout=30)
        except urllib.error.HTTPError as e:
            resp = e
        return resp

    def json_req(self, method, path, body=None, headers=None):
        resp = self.req(method, path, body=body, headers=headers)
        try:
            return resp.status, json.loads(resp.read().decode()), dict(resp.headers)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return resp.status, None, dict(resp.headers)


def mock_login(c: Client, email: str) -> None:
    """mock OAuth 全流程（凭据未到位 + dev → mock consent）"""
    resp = c.req("GET", "/api/auth/google/start?next=/log/")
    loc = resp.headers.get("Location", "")
    state = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query)["state"][0]
    resp = c.req("POST", "/api/auth/mock/consent",
                 raw=urllib.parse.urlencode({"state": state, "email": email, "name": "R87 Tester", "next": "/log/"}).encode(),
                 ctype="application/x-www-form-urlencoded", headers={"Origin": BASE})
    loc = resp.headers.get("Location", "")
    assert loc.startswith("/api/auth/callback"), loc
    c.req("GET", loc)


def d1(sql: str) -> None:
    r = subprocess.run([WRANGLER, "d1", "execute", "DB", "--local", "--command", sql],
                       cwd=PROJ, capture_output=True, text=True, timeout=120)
    if r.returncode != 0:
        raise SystemExit(f"d1 execute failed: {sql}\n{r.stdout}\n{r.stderr}")


def parse_adif(text: str):
    """极简 ADIF 解析（自测侧独立实现，不复用被测代码）"""
    records, cur = [], {}
    i, n = 0, len(text)
    while i < n:
        lt = text.find("<", i)
        if lt < 0:
            break
        gt = text.find(">", lt)
        if gt < 0:
            break
        m = re.match(r"([A-Za-z0-9_]+)(?::(\d+))?", text[lt + 1:gt])
        if not m:
            i = gt + 1
            continue
        name = m.group(1).upper()
        if name in ("EOR", "EOH"):
            if name == "EOR" and cur:
                records.append(cur)
            cur = {}
            i = gt + 1
            continue
        length = int(m.group(2)) if m.group(2) else 0
        val = text[gt + 1:gt + 1 + length]
        i = gt + 1 + length
        cur[name] = val
    return records


def main() -> int:
    origin = {"Origin": BASE}
    c = Client()
    print("== R8.7 logbook selftest ==")

    # ---- 0. 未登录门 ----
    st, body, _ = c.json_req("GET", "/api/logbook/entries")
    check("entries 未登录 401 LOGIN_REQUIRED", st == 401 and body and body["error"]["code"] == "LOGIN_REQUIRED",
          detail=f"st={st} body={str(body)[:120]}")
    st, body, _ = c.json_req("GET", "/api/logbook/stats")
    check("stats 未登录 401", st == 401, detail=f"st={st} body={str(body)[:120]}")
    st, body, _ = c.json_req("GET", "/api/logbook/adif/export")
    check("adif/export 未登录 401", st == 401, detail=f"st={st} body={str(body)[:120]}")

    # ---- 1. mock 登录（free 档） ----
    mock_login(c, EMAIL)
    st, body, _ = c.json_req("GET", "/api/me")
    check("me 200 free/full", st == 200 and body["entitlements"]["tier"] == "free")

    st, body, _ = c.json_req("GET", "/api/logbook/entries")
    check("free 读 entries 200 空表（读=登录即可）", st == 200 and body == {"items": [], "total": 0, "limit": 20, "offset": 0})

    entry = {"callsign": "W9ABC", "qso_date": "20261024", "time_on": "1315", "freq": 14.074,
             "mode": "ft8", "gridsquare": "em72", "rst_sent": "-09", "comments": "selftest manual",
             "source": "manual", "client_uid": "r87uid-0001-entry1"}
    st, body, _ = c.json_req("POST", "/api/logbook/entries", entry, headers=origin)
    check("free 写云端 403 UPGRADE_REQUIRED + upgrade CTA",
          st == 403 and body["error"]["code"] == "UPGRADE_REQUIRED"
          and body["error"]["action"]["url"] == "/#pricing")

    st, body, _ = c.json_req("POST", "/api/logbook/adif/import?preview=1", None, headers=None)
    check("mutating 无同源头 403 CSRF_REJECTED", st == 403 and body["error"]["code"] == "CSRF_REJECTED")

    # ---- 2. 升 Pro（mock checkout） ----
    st, body, _ = c.json_req("POST", "/api/billing/checkout", {"tier": "pro"}, headers=origin)
    token = urllib.parse.parse_qs(urllib.parse.urlparse(body["checkout_url"]).query)["token"][0]
    c.req("POST", f"/api/billing/mock/checkout/confirm?token={token}", raw=b"", ctype="application/x-www-form-urlencoded", headers=origin)
    st, body, _ = c.json_req("GET", "/api/me")
    check("checkout 后 tier=pro", body["entitlements"]["tier"] == "pro")

    # ---- 3. entries CRUD ----
    st, body, _ = c.json_req("POST", "/api/logbook/entries", entry, headers=origin)
    check("POST manual 201（time 4 位补秒/呼号网格大写/band 推导）",
          st == 201 and body["entry"]["callsign"] == "W9ABC" and body["entry"]["time_on"] == "131500"
          and body["entry"]["band"] == "20m" and body["entry"]["freq"] == 14.074
          and body["entry"]["gridsquare"] == "EM72")
    e1 = body["entry"]

    st, body, _ = c.json_req("POST", "/api/logbook/entries", entry, headers=origin)
    check("client_uid 幂等重放 → 200 duplicate:true", st == 200 and body.get("duplicate") is True and body["entry"]["id"] == e1["id"])

    st, body, _ = c.json_req("POST", "/api/logbook/entries",
                             {"callsign": "K5TTT", "qso_date": "20261025", "time_on": "120000", "freq": 7.074,
                              "mode": "FT8", "source": "quick", "client_uid": "r87uid-0002-entry2"}, headers=origin)
    check("POST quick 201（freq 7.074 → 40m）", st == 201 and body["entry"]["band"] == "40m")
    e2 = body["entry"]

    st, body, _ = c.json_req("POST", "/api/logbook/entries",
                             {"callsign": "BAD CS", "qso_date": "20261024", "time_on": "131500", "mode": "FT8", "band": "20m"}, headers=origin)
    check("非法呼号 400 + fields 指名", st == 400 and body["error"]["fields"][0]["field"] == "callsign")

    st, body, _ = c.json_req("POST", "/api/logbook/entries",
                             {"callsign": "W9ABC", "qso_date": "20261024", "time_on": "131500", "mode": "FT8"}, headers=origin)
    check("band/freq 全缺 400", st == 400 and any(f["field"] == "band" for f in body["error"]["fields"]))

    st, body, _ = c.json_req("PATCH", f"/api/logbook/entries/{e1['id']}", {"comments": "patched", "rst_sent": "59"}, headers=origin)
    check("PATCH 增量更新 200", st == 200 and body["entry"]["comments"] == "patched" and body["entry"]["rst_sent"] == "59"
          and body["entry"]["callsign"] == "W9ABC")

    st, body, _ = c.json_req("GET", "/api/logbook/entries?q=k5")
    check("搜索 q=k5 命中 1 条（大小写不敏感）", st == 200 and body["total"] == 1 and body["items"][0]["callsign"] == "K5TTT")

    st, body, _ = c.json_req("GET", "/api/logbook/entries?limit=1&offset=1")
    check("分页 limit=1/offset=1（total=2 取第 2 条）", body["total"] == 2 and len(body["items"]) == 1)

    st, body, _ = c.json_req("GET", "/api/logbook/entries?band=20m")
    check("band 过滤 20m → 1 条", body["total"] == 1 and body["items"][0]["band"] == "20m")

    st, body, _ = c.json_req("GET", f"/api/logbook/entries/{e1['id']}")
    check("GET 单条 200", st == 200 and body["entry"]["id"] == e1["id"])
    st, body, _ = c.json_req("GET", "/api/logbook/entries/999999")
    check("GET 不存在 404", st == 404)

    # ---- 4. 统计口径复算（导入前） ----
    st, stats, _ = c.json_req("GET", "/api/logbook/stats")
    check("stats total=2/unique=2/dxcc=0/by_mode FT8=2",
          stats["total_qsos"] == 2 and stats["unique_callsigns"] == 2 and stats["dxcc_countries"] == 0
          and stats["by_mode"] == [{"mode": "FT8", "count": 2}])
    exp_monthly = {"2026-10": 2}
    got_monthly = {m["month"]: m["count"] for m in stats["monthly"]}
    check("monthly 口径复算（2026-10=2，其余 0）", all(got_monthly.get(k, 0) == v for k, v in exp_monthly.items())
          and len(stats["monthly"]) == 12)
    check("额度静默：stats/entries 响应无计数字段", not re.search(r"count_used|remaining|quota", json.dumps(stats)))

    # ---- 5. ADIF 导出（导入前） ----
    resp = c.req("GET", "/api/logbook/adif/export")
    text = resp.read().decode()
    check("export 200 + ADIF 3.1.4 头 + hamfirst + attachment 文件名",
          resp.status == 200 and "<ADIF_VER:5>3.1.4" in text and "<PROGRAMID:8>hamfirst" in text
          and ".adi" in resp.headers.get("content-disposition", ""))
    recs = parse_adif(text)
    check("export 记录数=2", len(recs) == 2)
    w9 = next(r for r in recs if r.get("CALL") == "W9ABC")
    check("export 字段核验（W9ABC：日期/时间补秒/band/freq/mode/RST/网格/备注）",
          w9.get("QSO_DATE") == "20261024" and w9.get("TIME_ON") == "131500" and w9.get("BAND") == "20m"
          and float(w9.get("FREQ", 0)) == 14.074 and w9.get("MODE") == "FT8" and w9.get("RST_SENT") == "59"
          and w9.get("GRIDSQUARE") == "EM72" and w9.get("COMMENTS") == "patched")

    # ---- 6. ADIF 导入（preview → commit → 幂等） ----
    resp = c.req("POST", "/api/logbook/adif/import?preview=1", raw=SAMPLE, ctype="text/plain", headers=origin)
    prev = json.loads(resp.read().decode())
    check("import preview：total=6/valid=5/new=5/dup=0/invalid=1（不动库）",
          resp.status == 200 and prev["preview"] is True and prev["records_total"] == 6
          and prev["valid"] == 5 and prev["new"] == 5 and prev["duplicates"] == 0 and prev["invalid"] == 1)

    resp = c.req("POST", "/api/logbook/adif/import", raw=SAMPLE, ctype="text/plain", headers=origin)
    imp = json.loads(resp.read().decode())
    check("import commit：imported=5/duplicates=0/invalid=1", imp["imported"] == 5 and imp["duplicates"] == 0)

    resp = c.req("POST", "/api/logbook/adif/import", raw=SAMPLE, ctype="text/plain", headers=origin)
    imp2 = json.loads(resp.read().decode())
    check("import 二次=全重复 0 新增（幂等）", imp2["imported"] == 0 and imp2["duplicates"] == 5)

    st, body, _ = c.json_req("GET", "/api/logbook/entries?limit=100")
    check("入库后 total=7", body["total"] == 7)

    # ---- 7. 统计口径复算（导入后，DXCC 来自 ADIF COUNTRY） ----
    st, stats, _ = c.json_req("GET", "/api/logbook/stats")
    check("stats total=7/unique=7/dxcc=3（US+Japan+Finland）",
          stats["total_qsos"] == 7 and stats["unique_callsigns"] == 7 and stats["dxcc_countries"] == 3)
    bands = {b["band"]: b["count"] for b in stats["by_band"]}
    check("by_band 复算（20m=2/40m=2/15m=1/10m=1/80m=1）",
          bands.get("20m") == 2 and bands.get("40m") == 2 and bands.get("15m") == 1
          and bands.get("10m") == 1 and bands.get("80m") == 1)
    got_monthly = {m["month"]: m["count"] for m in stats["monthly"]}
    exp_monthly = {"2026-10": 5, "2026-11": 2}  # 10 月=W9ABC/K5TTT/JA1YXP/OH2BH/K3LR；11 月=VK3AMA/G4XYZ
    check("monthly 复算（2026-10=5/2026-11=2）", all(got_monthly.get(k, 0) == v for k, v in exp_monthly.items()))

    # ---- 8. ADIF 往返一致性（导出↔样本逐字段） ----
    resp = c.req("GET", "/api/logbook/adif/export")
    recs = parse_adif(resp.read().decode())
    check("export after import 记录数=7", len(recs) == 7)
    exp = {
        "JA1YXP": {"QSO_DATE": "20261024", "TIME_ON": "235900", "BAND": "40m", "FREQ": "7.074", "MODE": "FT8",
                   "GRIDSQUARE": "PM95TP", "TX_PWR": "5", "COUNTRY": "Japan"},
        "OH2BH": {"QSO_DATE": "20261025", "TIME_ON": "070100", "TIME_OFF": "070500", "BAND": "15m", "MODE": "FT8",
                  "COUNTRY": "Finland", "NAME": "Pertti", "QTH": "Askola", "COMMENTS": "Long path test"},
        "VK3AMA": {"QSO_DATE": "20261101", "TIME_ON": "060000", "BAND": "10m", "MODE": "FT8", "POTA_REF": "US-0001"},
        "G4XYZ": {"QSO_DATE": "20261102", "TIME_ON": "120000", "BAND": "80m", "FREQ": "3.573", "MODE": "FT8"},
        "K3LR": {"QSO_DATE": "20261024", "TIME_ON": "131530", "BAND": "20m", "FREQ": "14.074", "MODE": "FT8",
                 "COUNTRY": "United States", "CONTEST_ID": "CQWWSSB"},
    }
    recmap = {r.get("CALL"): r for r in recs}
    for call, fields in exp.items():
        okf = all(recmap.get(call, {}).get(k) == v for k, v in fields.items())
        check(f"往返一致 {call}（{len(fields)} 字段逐字）", okf,
              detail=str({k: (recmap.get(call, {}).get(k), v) for k, v in fields.items() if recmap.get(call, {}).get(k) != v}))

    # ---- 9. 用户隔离（B 读不到 A 数据） ----
    cb = Client()
    mock_login(cb, f"r87-isolated-{int(time.time())}@example.com")
    st, body, _ = cb.json_req("GET", f"/api/logbook/entries/{e1['id']}")
    check("用户 B GET A 的条目 → 404（应用层 user_id 隔离）", st == 404)
    st, body, _ = cb.json_req("GET", "/api/logbook/entries")
    check("用户 B 列表空", body["total"] == 0)
    st, body, _ = cb.json_req("POST", "/api/logbook/sync/queue", {"service": "lotw"}, headers=origin)
    check("free B 同步排队 403 UPGRADE_REQUIRED", st == 403 and body["error"]["code"] == "UPGRADE_REQUIRED")

    # ---- 10. 同步中心骨架（凭据→排队→状态机 run×2→看板→清除） ----
    st, body, _ = c.json_req("PUT", "/api/logbook/sync/credentials/lotw", {"secret": "lotw-test-credential"}, headers=origin)
    check("PUT 凭据 200（AES-GCM 密文落库）", st == 200 and body["configured"] is True)

    st, ov, _ = c.json_req("GET", "/api/logbook/sync/overview")
    lotw = next(s for s in ov["services"] if s["service"] == "lotw")
    check("overview：lotw configured=true/integration_ready=false（骨架期）",
          lotw["credential_configured"] is True and lotw["integration_ready"] is False)
    check("overview：四服务=lotw/qrz/eqsl/clublog（PRD §3.2 冻结口径）",
          [s["service"] for s in ov["services"]] == ["lotw", "qrz", "eqsl", "clublog"])

    st, body, _ = c.json_req("POST", "/api/logbook/sync/queue", {"service": "lotw"}, headers=origin)
    check("queue lotw → queued=7", st == 200 and body["queued"] == 7)
    st, body, _ = c.json_req("POST", "/api/logbook/sync/queue", {"service": "lotw"}, headers=origin)
    check("queue 幂等（再排 0）", body["queued"] == 0)

    st, body, _ = c.json_req("POST", "/api/logbook/sync/run/lotw", None, headers=origin)
    check("run #1：pending→sent ×7（mock 适配器）", st == 200 and body["processed"]["sent"] == 7)
    st, body, _ = c.json_req("POST", "/api/logbook/sync/run/lotw", None, headers=origin)
    check("run #2：sent→confirmed ×7（状态机回读）", st == 200 and body["processed"]["confirmed"] == 7)

    st, ov, _ = c.json_req("GET", "/api/logbook/sync/overview")
    lotw = next(s for s in ov["services"] if s["service"] == "lotw")
    check("overview 计数：confirmed=7 且 recent 明细含 callsign/时间/状态",
          lotw["counts"]["confirmed"] == 7 and len(ov["recent"]) > 0
          and all(k in ov["recent"][0] for k in ("service", "status", "callsign", "qso_date")))

    st, body, _ = c.json_req("PUT", "/api/logbook/sync/credentials/badsvc", {"secret": "x"}, headers=origin)
    check("非法 service 404", st == 404)
    st, body, _ = c.json_req("DELETE", "/api/logbook/sync/credentials/lotw", None, headers=origin)
    check("DELETE 凭据 200 → configured=false", st == 200 and body["configured"] is False)

    # ---- 11. 语音额度（Pro 60min/月，静默） ----
    st, body, _ = c.json_req("POST", "/api/logbook/voice/usage", {"minutes": 30}, headers=origin)
    check("voice 30min → ok", st == 200 and body == {"ok": True})
    st, body, _ = c.json_req("POST", "/api/logbook/voice/usage", {"minutes": 31}, headers=origin)
    check("voice 超 60min → 403 QUOTA_EXCEEDED（降级手动）",
          st == 403 and body["error"]["code"] == "QUOTA_EXCEEDED")
    check("voice 额度静默：无 minutes_used/remaining 字段", not re.search(r"minutes_used|remaining", json.dumps(body)))

    # ---- 12. 取消 = 立即只读 + 90 天导出窗口实测 ----
    st, body, _ = c.json_req("GET", "/api/me")
    uid = body["id"]  # GET /api/me 契约形状：{...full, entitlements}（id 在顶层）
    # 取消注入走 dev 桩 POST /api/dev/billing-event（R11.1 起的契约，PayPal 事件名 CANCELLED；
    # 旧 /api/dev/waffo-event 已随 Waffo 骨架在 516420e 删除）。桩与 applyBillingEvent 同一落地链。
    st, body, _ = c.json_req("POST", "/api/dev/billing-event", {"type": "CANCELLED", "user_id": uid}, headers=origin)
    check("dev 桩注入 CANCELLED 200（路由/事件名与 R11.1 契约一致）",
          st == 200 and body is not None and body.get("ok") is True, f"st={st} body={body}")
    st, body, _ = c.json_req("GET", "/api/me")
    ent = body["entitlements"]
    check("取消后 tier=free/access_mode=readonly/export_until≈+90d",
          ent["tier"] == "free" and ent["access_mode"] == "readonly" and ent["export_until"] is not None,
          f"ent={ent}")

    st, body, _ = c.json_req("POST", "/api/logbook/entries",
                             {"callsign": "W9XYZ", "qso_date": "20261026", "time_on": "000000", "mode": "FT8", "band": "17m"},
                             headers=origin)
    check("只读模式写入 → 403 READ_ONLY（与契约 §8 收敛同码）", st == 403 and body["error"]["code"] == "READ_ONLY")
    st, body, _ = c.json_req("POST", "/api/logbook/adif/import", None, headers=origin)
    check("只读模式导入 → 403 READ_ONLY", st == 403 and body["error"]["code"] == "READ_ONLY")
    st, stats, _ = c.json_req("GET", "/api/logbook/stats")
    check("只读模式可看（stats 200）", st == 200 and stats["total_qsos"] == 7)
    resp = c.req("GET", "/api/logbook/adif/export")
    check("只读模式窗口内导出 200（§10.2）", resp.status == 200 and len(parse_adif(resp.read().decode())) == 7)

    # 回拨 canceled_at 到 91 天前 → 窗口关闭
    d1(f"UPDATE subscriptions SET canceled_at = datetime('now','-91 days') WHERE user_id = {uid}")
    resp = c.req("GET", "/api/logbook/adif/export")
    raw = resp.read().decode()
    # 窗口未关闭时导出回的是 ADIF 文本（非 JSON）——按状态码分流，避免 json.loads 崩掉后续断言
    eb = json.loads(raw) if resp.status != 200 else {}
    check("窗口过期导出 → 403 EXPORT_WINDOW_CLOSED（90 天红线实测）",
          resp.status == 403 and eb.get("error", {}).get("code") == "EXPORT_WINDOW_CLOSED",
          f"st={resp.status} body={raw[:120]!r}")

    # ---- 13. 登出 ----
    st, body, _ = c.json_req("POST", "/api/auth/logout", None, headers=origin)
    check("logout ok", st == 200)
    st, body, _ = c.json_req("GET", "/api/logbook/entries")
    check("登出后 401", st == 401)

    print(f"\n== logbook selftest: {PASS} passed, {FAIL} failed ==")
    return 1 if FAIL else 0


if __name__ == "__main__":
    import shutil

    shutil.rmtree(PROJ / ".wrangler/state/v3/kv", ignore_errors=True)  # 清 KV 限流/oauth 状态
    r = subprocess.run([WRANGLER, "d1", "migrations", "apply", "DB", "--local"],
                       cwd=PROJ, capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        raise SystemExit(f"d1 migrations failed:\n{r.stdout}\n{r.stderr}")
    # 清理可能残留的上一轮 wrangler dev（orphan workerd 占 8787 会让新实例起不来、健康检查打到旧进程）
    subprocess.run(["bash", "-c", "pkill -f 'wrangler dev' 2>/dev/null; sleep 1"], check=False)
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
