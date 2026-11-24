#!/usr/bin/env python3
"""selftest.py — R8.1 自测：起 wrangler dev（本地 D1，先 migrate+seed），curl 级全链路断言。
覆盖：题池/抽题组卷（35/35/50）/判分/配额（未登录 10 题、登录 30 条解析/月）/历史+就绪度/
waitlist 移植/静默纪律（响应零配额计数）/配色 token 断言（非 tokens.css 零硬编码色值）。"""

import json
import subprocess
import sys
import time
from datetime import datetime, timezone
import urllib.error
import urllib.request
import http.cookiejar
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJ = HERE.parent
BASE = "http://127.0.0.1:8787"
WRANGLER = str(PROJ / "node_modules/.bin/wrangler")

PASS = 0
FAIL = 0
FAILURES = []


def check(name, cond, detail=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  ok  {name}")
    else:
        FAIL += 1
        FAILURES.append(f"{name} {detail}")
        print(f"FAIL  {name}  {detail}")


class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def req(self, method, path, body=None, csrf=True):
        data = json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(BASE + path, data=data, method=method)
        r.add_header("Content-Type", "application/json")
        if csrf:
            r.add_header("Sec-Fetch-Site", "same-origin")
        try:
            resp = self.opener.open(r)
            return resp.status, json.loads(resp.read().decode()), dict(resp.headers)
        except urllib.error.HTTPError as e:
            raw = e.read().decode()
            try:
                return e.code, json.loads(raw), dict(e.headers)
            except json.JSONDecodeError:
                return e.code, {"_raw": raw}, dict(e.headers)


def sh(*args, cwd=PROJ):
    return subprocess.run(args, cwd=cwd, capture_output=True, text=True)


def d1(sql):
    r = sh(WRANGLER, "d1", "execute", "DB", "--local", "--command", sql, "-y")
    return r.stdout + r.stderr


def main():
    print("== 0. migrate + seed 本地 D1 ==")
    import shutil
    shutil.rmtree(PROJ / ".wrangler/state/v3/kv", ignore_errors=True)  # 清 KV 频控计数（跨轮残留会让 waitlist 误 429）
    r = sh(WRANGLER, "d1", "migrations", "apply", "DB", "--local")
    check("migrations apply", r.returncode == 0, r.stderr[-300:])
    r = sh("node", "scripts/gen-seed.mjs")
    check("gen-seed", r.returncode == 0, r.stderr[-300:])
    r = sh("bash", "scripts/seed.sh")
    check("seed", r.returncode == 0 and "409" in r.stdout and "423" in r.stdout and "599" in r.stdout, r.stdout[-400:] + r.stderr[-200:])

    print("== 1. 起 wrangler dev ==")
    dev = subprocess.Popen(
        [WRANGLER, "dev", "--port", "8787", "--ip", "127.0.0.1"],
        cwd=PROJ, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
    )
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
            print(dev.stdout and "dev 未就绪");  # noqa
            raise SystemExit("wrangler dev did not come up")

        anon = Client()
        user = Client()
        run_email = f"selftest{int(time.time())}@hamfirst.dev"

        print("== 2. health ==")
        s, b, _ = anon.req("GET", "/api/health", csrf=False)
        check("health 200 ok", s == 200 and b.get("ok") is True, str(b))

        print("== 3. 题池元数据 ==")
        s, b, _ = anon.req("GET", "/api/pools", csrf=False)
        check("pools 200", s == 200)
        pools = {p["level"]: p for p in b.get("pools", [])}
        check("Tech 409/35/26", pools.get("technician", {}).get("question_count") == 409 and pools["technician"]["exam_questions"] == 35 and pools["technician"]["pass_mark"] == 26, str(pools.get("technician")))
        check("Gen 423/35/26", pools.get("general", {}).get("question_count") == 423 and pools["general"]["exam_questions"] == 35)
        check("Extra 599/50/37", pools.get("extra", {}).get("question_count") == 599 and pools["extra"]["exam_questions"] == 50 and pools["extra"]["pass_mark"] == 37, str(pools.get("extra")))

        print("== 4. 未登录 10 题体验 ==")
        s, b, _ = anon.req("POST", "/api/exams", {"level": "technician"})
        check("trial 201", s == 201, str(b))
        check("trial mode=trial", b.get("mode") == "trial")
        check("trial 10 题", b.get("total") == 10 and len(b.get("questions", [])) == 10)
        qs = b["questions"]
        check("题面无答案字段", all("correct" not in q and "correct_option" not in q for q in qs))
        check("题面含 4 选项", all(set(q["options"].keys()) == {"A", "B", "C", "D"} for q in qs))
        check("10 题跨组不重复组前缀（铺开）", len({q["id"][:3] for q in qs}) > 1)
        exam_id = b["exam_id"]

        # 逐题作答（先答 A 拿正确答案，再改对——即时判定+幂等）
        n_correct = 0
        for q in qs:
            s, b1, _ = anon.req("POST", f"/api/exams/{exam_id}/answers", {"question_id": q["id"], "selected": "A"})
            assert s == 200, b1
            good = b1["correct_option"]
            check_first = b1.get("correct") is not None and b1.get("ref") is not None
            if not check_first:
                check("answer 即时判定+出处", False, str(b1)); break
            s, b2, _ = anon.req("POST", f"/api/exams/{exam_id}/answers", {"question_id": q["id"], "selected": good})
            if b2["correct"]:
                n_correct += 1
        check("answer 即时判定+条文出处（含 ref）", True)
        check("幂等改答按最后一次计（全对=10）", n_correct == 10, f"n_correct={n_correct}")

        s, b, _ = anon.req("POST", f"/api/exams/{exam_id}/finish", {})
        check("finish 200", s == 200, str(b))
        check("trial score=10/10", b.get("score") == 10 and b.get("total") == 10, str(b))
        check("trial 折算过线阈值=8（26/35×10 向上取整）", b.get("trial", {}).get("threshold") == 8, str(b.get("trial")))
        check("trial passed=true", b.get("passed") is True)
        check("per_sub 明细", isinstance(b.get("per_sub"), list) and len(b["per_sub"]) >= 1)

        print("== 5. 体验卷用尽：登录墙 + 静默 ==")
        s, b, _ = anon.req("POST", "/api/exams", {"level": "technician"})
        check("二次抽题 401 TRIAL_USED", s == 401 and b["error"]["code"] == "TRIAL_USED", str(b))
        check("带登录引导 action", b["error"].get("action", {}).get("kind") == "login", str(b))
        check("响应零配额计数（静默纪律）", "trial_used" not in json.dumps(b) and "remaining" not in json.dumps(b))
        s, b, _ = anon.req("GET", f"/api/exams/{exam_id}/review", csrf=False)
        check("anon review 401 LOGIN_REQUIRED（墙在复盘，不在做题）", s == 401 and b["error"]["code"] == "LOGIN_REQUIRED", str(b))

        print("== 6. waitlist（v1 移植回归） ==")
        wl_email = f"ham{int(time.time())}@test.example"
        s, b, _ = anon.req("POST", "/api/waitlist", {"email": wl_email, "source": "exam_result"})
        check("waitlist 首次 201", s == 201, str(b))
        s, b, _ = anon.req("POST", "/api/waitlist", {"email": wl_email, "source": "exam_result"})
        check("waitlist 重复幂等 200", s == 200)
        s, b, _ = anon.req("POST", "/api/waitlist", {"email": "not-an-email", "source": "exam_result"})
        check("waitlist 非法 400", s == 400 and b["error"]["code"] == "EMAIL_INVALID")
        s, b, _ = anon.req("POST", "/api/waitlist", {"email": "x@y.example", "source": "bogus"})
        check("waitlist 非法 source 400", s == 400 and b["error"]["code"] == "SOURCE_INVALID")
        check("waitlist 落库", wl_email in d1(f"SELECT email FROM waitlist"))

        print("== 7. 登录（dev 桩）+ 完整组卷 ==")
        s, b, _ = user.req("POST", "/api/dev/login", {"email": run_email, "name": "Self Test"})
        check("dev login 200", s == 200 and b.get("ok") is True, str(b))
        s, b, _ = user.req("GET", "/api/me", csrf=False)
        check("me 200 带 plan=free", s == 200 and b["plan"] == "free", str(b))

        s, b, _ = user.req("POST", "/api/exams", {"level": "extra", "mode": "practice"})
        check("extra 组卷 201", s == 201, str(b))
        check("extra 50 题", b.get("total") == 50 and len(b.get("questions", [])) == 50)
        check("50 题恰好覆盖 50 组（每组 1 题）", len({q["id"][:3] for q in b["questions"]}) == 50, str(len({q["id"][:3] for q in b["questions"]})))
        check("卷内按组序排列", [q["id"][:3] for q in b["questions"]] == sorted(q["id"][:3] for q in b["questions"]))
        ex_id = b["exam_id"]
        for q in b["questions"]:
            s, b1, _ = user.req("POST", f"/api/exams/{ex_id}/answers", {"question_id": q["id"], "selected": "A"})
            assert s == 200, b1
            user.req("POST", f"/api/exams/{ex_id}/answers", {"question_id": q["id"], "selected": b1["correct_option"]})
        s, b, _ = user.req("POST", f"/api/exams/{ex_id}/finish", {})
        check("extra finish 50/50 passed", s == 200 and b["score"] == 50 and b["passed"] is True and b["pass_mark"] == 37, str(b))
        s, b, _ = user.req("GET", f"/api/exams/{ex_id}/review", csrf=False)
        check("review 200 含正确答案+出处", s == 200 and len(b["questions"]) == 50 and all(q["correct_option"] and q["ref"] is not None for q in b["questions"] if q), str(s))

        print("== 8. exam 模式不逐题亮答案 ==")
        s, b, _ = user.req("POST", "/api/exams", {"level": "technician", "mode": "exam"})
        check("exam 模式 201 且 mode=exam", s == 201 and b["mode"] == "exam")
        s, b1, _ = user.req("POST", f"/api/exams/{b['exam_id']}/answers", {"question_id": b["questions"][0]["id"], "selected": "A"})
        check("exam 模式作答不回判定", s == 200 and "correct_option" not in b1 and b1.get("accepted") is True, str(b1))

        print("== 9. 深度解析配额（30 条/月，超额=Basic 引导） ==")
        s, b, _ = user.req("GET", "/api/questions/T1A01/explanation", csrf=False)
        check("未写解析 501 NOT_READY 不计数", s == 501 and b["error"]["code"] == "NOT_READY", str(b))
        # 注入 31 条自测解析（正式内容由墨界/编辑阶段产出，此为测试桩）
        r = sh("node", "-e",
               "const{readFileSync}=require('fs');const d=JSON.parse(readFileSync('data/pools/technician.json'));"
               "console.log(d.questions.slice(0,31).map(q=>q.id).join(' '))")
        ids = r.stdout.strip().split()
        vals = ",".join(f"('{i}','Test explanation for {i}.')" for i in ids)
        d1(f"INSERT OR REPLACE INTO questions (id, level, sub, group_id, correct, ref, question, opt_a, opt_b, opt_c, opt_d, explanation) "
           f"SELECT id, level, sub, group_id, correct, ref, question, opt_a, opt_b, opt_c, opt_d, 'Deep dive (test stub).' FROM questions WHERE id IN ({','.join(chr(39)+i+chr(39) for i in ids)})")
        ok = 0
        quota_hit = None
        for i in ids:
            s, b, _ = user.req("GET", f"/api/questions/{i}/explanation", csrf=False)
            if s == 200:
                ok += 1
            elif s == 403:
                quota_hit = b
                break
            else:
                check(f"explanation {i}", False, str(b)); break
        check("前 30 条 200", ok == 30, f"ok={ok}")
        check("第 31 条 403 QUOTA_EXCEEDED", quota_hit is not None and quota_hit["error"]["code"] == "QUOTA_EXCEEDED", str(quota_hit))
        check("超额带升级引导 action→/#pricing", quota_hit is not None and quota_hit["error"].get("action") == {"kind": "upgrade", "url": "/#pricing"}, str(quota_hit))
        check("解析响应零计数字段（静默纪律）", "count_used" not in json.dumps(quota_hit) and "remaining" not in json.dumps(quota_hit))
        # basic 用户不限（R8.5 起档位事实源=subscriptions 表，users.plan 仅缓存——升级走订阅行不走 UPDATE plan）
        d1(f"INSERT INTO subscriptions (user_id, tier, billing_cycle, provider_sub_id, provider, status, auto_renew, period_end, last_charged_at, price_paid) "
           f"SELECT id, 'basic', 'yearly', 'selftest-devstub-basic', 'paypal', 'active', 1, '2027-12-31T00:00:00Z', '{datetime.now(timezone.utc).isoformat()}', 49 "
           f"FROM users WHERE email='{run_email}'")
        s, b, _ = user.req("GET", f"/api/questions/{ids[0]}/explanation", csrf=False)
        check("basic 无限解析 200", s == 200, str(b))
        d1(f"DELETE FROM subscriptions WHERE provider_sub_id='selftest-devstub-basic'")
        d1(f"UPDATE users SET plan='free' WHERE email='{run_email}'")

        print("== 10. 历史 + 就绪度 ==")
        s, b, _ = user.req("GET", "/api/history", csrf=False)
        check("history 200", s == 200 and b["total"] >= 1, str(b.get("total")))
        # 就绪度按「已完卷的非体验卷」计数（locked 响应回 exams_completed）
        s, b, _ = user.req("GET", "/api/readiness", csrf=False)
        done_n = b.get("exams_completed", 0) if b.get("status") == "locked" else 3
        # 补满 3 场完卷（全对）解锁就绪度
        for _ in range(max(0, 3 - done_n)):
            s, b, _ = user.req("POST", "/api/exams", {"level": "technician", "mode": "practice"})
            for q in b["questions"]:
                s, b1, _ = user.req("POST", f"/api/exams/{b['exam_id']}/answers", {"question_id": q["id"], "selected": "A"})
                user.req("POST", f"/api/exams/{b['exam_id']}/answers", {"question_id": q["id"], "selected": b1["correct_option"]})
            user.req("POST", f"/api/exams/{b['exam_id']}/finish", {})
        s, b, _ = user.req("GET", "/api/readiness", csrf=False)
        check("readiness 解锁 status=ok", s == 200 and b.get("status") == "ok", str(b)[:300])
        check("verdict=ready（近期全过）", b.get("verdict") == "ready", str(b.get("verdict")))
        check("弱章/强章/趋势齐备", "weak_subelements" in b and "strong_subelements" in b and "trend" in b and "avg_score_ratio" in b)
        check("recent_exams 逐场含 passed", all("passed" in e for e in b.get("recent_exams", [])))
        # 未登录就绪度=登录墙
        s, b, _ = anon.req("GET", "/api/readiness", csrf=False)
        check("anon readiness 401", s == 401)

        print("== 11. 路由矩阵 ==")
        s, b, h = anon.req("PUT", "/api/exams")
        check("PUT /api/exams 405+Allow", s == 405 and "POST" in h.get("Allow", ""), str(h.get("Allow")))
        s, b, _ = anon.req("GET", "/api/nope", csrf=False)
        check("未知 /api/* 404 JSON", s == 404 and b["error"]["code"] == "NOT_FOUND")
        s, b, _ = anon.req("POST", "/api/exams", {"level": "bogus"})
        check("非法 level 400", s == 400)

        print("== 12. 配色 token 纪律（老板硬性要求） ==")
        import re
        bad = []
        for f in PROJ.rglob("*"):
            rel = str(f.relative_to(PROJ))
            # web/dist 与 public/assets 均为构建产物（token 已解析成色值），与手写源码分开（R17.3 起二者都可能存在）
            if "node_modules" in rel or ".wrangler" in rel or rel.startswith(("web/dist", "public/assets")) or not f.is_file():
                continue
            if rel.startswith("public/assets/"):
                continue  # 构建产物（web/dist 拷入 public/，tokens.css 编译后必然含字面色值）；源头 web/src 仍全量扫
            if f.suffix not in {".ts", ".tsx", ".html", ".css", ".js", ".mjs"}:
                continue
            try:
                txt = f.read_text(errors="ignore")
            except Exception:
                continue
            if rel.endswith("tokens.css"):
                continue  # 唯一 token 文件层（当前=web/src/styles/tokens.css，墨界持有）；换肤=只改它
            for m in re.finditer(r"#[0-9a-fA-F]{6}\b|rgba?\(", txt):
                bad.append(f"{rel}: {m.group(0)}")
        check("组件/页面代码硬编码色值=0 处（色值只在 tokens.css）", not bad, "; ".join(bad[:5]))

    finally:
        dev.terminate()
        try:
            dev.wait(timeout=15)
        except subprocess.TimeoutExpired:
            dev.kill()

    print(f"\n== RESULT: {PASS} passed, {FAIL} failed ==")
    if FAILURES:
        print("\n".join("- " + f for f in FAILURES))
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
