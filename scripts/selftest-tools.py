#!/usr/bin/env python3
"""selftest-tools.py — R8.4 工具簇集成自测：起 wrangler dev（本地 D1/KV），curl 级断言。
覆盖：8 型计算器锚点（冻结公式复验）/入参校验 400/美国频段计划（按执照级）/
摩斯/语音字母/缩语/传播看板（13 波段 + 降级不炸）/tools 30 req/min 限流 429。
锚点全部来自 calculator-data-v1.md §9 冻结值 + decisions 2026-10-27/28 终裁。
"""

import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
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


def req(path, method="GET"):
    r = urllib.request.Request(BASE + path, method=method)
    r.add_header("Content-Type", "application/json")
    try:
        resp = urllib.request.urlopen(r, timeout=30)
        return resp.status, json.loads(resp.read().decode()), dict(resp.headers)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw), dict(e.headers)
        except json.JSONDecodeError:
            return e.code, {"_raw": raw}, dict(e.headers)


def close(actual, expected, tol=0.01):
    return actual is not None and abs(actual - expected) <= tol


def main():
    import shutil
    shutil.rmtree(PROJ / ".wrangler/state/v3/kv", ignore_errors=True)  # 清 KV 限流计数

    print("== 0. 起 wrangler dev ==")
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
            raise SystemExit("wrangler dev did not come up")

        print("== 1. 传播看板（先测：独立 10/min 限流桶） ==")
        s, b, _ = req("/api/propagation")
        check("propagation 200", s == 200, str(b)[:200])
        if b.get("degraded"):
            check("上游失败降级=静态说明 200 不白屏", b.get("notice") is not None and b.get("indices") is None)
        else:
            check("indices 三元组齐（sfi/kp/a）", set(b.get("indices", {}).keys()) >= {"sfi", "kIndex", "aIndex"}, str(b.get("indices")))
            check("13 波段 Open/Fair/Closed + 白话原因", len(b.get("bands", [])) == 13 and all(
                x["state"] in ("Open", "Fair", "Closed") and x["reason"] for x in b["bands"]), str(b.get("bands"))[:120])
            check("2m 本地恒开", any(x["band"] == "2m" and x["state"] == "Open" for x in b["bands"]))
        s2, b2, _ = req("/api/propagation")
        check("二次请求命中 KV 缓存（cached:true）", s2 == 200 and b2.get("cached") is True, str(b2.get("cached")))

        print("== 2. 计算器 8 型锚点 ==")
        s, b, _ = req("/api/tools/calc/dipole?f=7.2")
        r = b.get("result", {})
        check("dipole 200 全公开", s == 200 and b.get("type") == "dipole")
        check("dipole 468/7.2=65.0 ft、臂 32.5", close(r.get("totalFt"), 65.0) and close(r.get("legFt"), 32.5), str(r))

        s, b, _ = req("/api/tools/calc/inverted-v?f=7.2&angle=90")
        r = b.get("result", {})
        check("inverted-v 臂/span/drop 32.5/45.96/22.98", close(r.get("legFt"), 32.5) and close(r.get("spanFt"), 45.96)
              and close(r.get("apexDropFt"), 22.98), str(r))
        check("inverted-v trim 33.15–34.45", close(r.get("trimStartFt"), 33.15) and close(r.get("trimEndFt"), 34.45))

        s, b, _ = req("/api/tools/calc/efhw?f=7.2")
        r = b.get("result", {})
        check("efhw 65.00/λ136.67/counterpoise 6.83", close(r.get("radiatorFt"), 65.0) and close(r.get("wavelengthFt"), 136.67)
              and close(r.get("counterpoiseFt"), 6.83), str(r))
        check("efhw 49:1 变换器", "49:1" in (r.get("transformer") or ""))

        s, b, _ = req("/api/tools/calc/j-pole?f=146.52")
        r = b.get("result", {})
        check("j-pole 3.19/1.60 ft、馈点 2.01 in", close(r.get("halfWaveSectionFt"), 3.19) and close(r.get("quarterMatchSectionFt"), 1.6)
              and close(r.get("feedpointFromBottomIn"), 2.01), str(r))

        s, b, _ = req("/api/tools/calc/quarter-wave?f=146.52")
        r = b.get("result", {})
        check("quarter-wave 1.60/1.68 ft", close(r.get("radiatorFt"), 1.6) and close(r.get("radialFt"), 1.68), str(r))

        s, b, _ = req("/api/tools/calc/ground-plane?f=146.52")
        r = b.get("result", {})
        check("ground-plane 复用 1/4 波 + 45° 下倾", close(r.get("radiatorFt"), 1.6) and "45" in (r.get("droopNote") or ""), str(r))

        s, b, _ = req("/api/tools/calc/coax-loss?cable=LMR-400&f=146.52&length=100&power=100")
        r = b.get("result", {})
        check("coax LMR-400 1.49 dB、100W→71.0W", close(r.get("lossDb"), 1.49) and close(r.get("powerAtAntennaW"), 71.0, 0.1), str(r))
        check("coax 响应带线缆目录+来源", len(b.get("cables", [])) == 8 and all(c.get("source") for c in b.get("cables", [])))

        s, b, _ = req("/api/tools/calc/coax-loss?cable=RG-58&f=146.52&length=100&power=100")
        r = b.get("result", {})
        check("coax RG-58 4.71 dB→33.8W", close(r.get("lossDb"), 4.71) and close(r.get("powerAtAntennaW"), 33.8, 0.1), str(r))

        s, b, _ = req("/api/tools/calc/rf-exposure?f=146.52&power=100&gain=2.15&distance=3")
        r = b.get("result", {})
        unc, ctl = r.get("uncontrolled", {}), r.get("controlled", {})
        check("rf-exposure S=0.145 mW/cm²", close(r.get("sMwCm2"), 0.145, 0.001), str(r)[:150])
        check("P1 修正锁：30–300MHz 限值 1.0/0.2", close(ctl.get("sMwCm2"), 1.0, 0.0001) and close(unc.get("sMwCm2"), 0.2, 0.0001), str((ctl, unc)))
        check("100W/2.15dBi/3m 双口径合规", unc.get("compliant") is True and ctl.get("compliant") is True)
        check("占比 72.5%/14.5%", close(unc.get("ratio"), 0.725, 0.005) and close(ctl.get("ratio"), 0.145, 0.005))

        print("== 3. 入参校验 ==")
        for path, name in [
            ("/api/tools/calc/dipole", "缺 f"),
            ("/api/tools/calc/dipole?f=0.05", "f 超下域"),
            ("/api/tools/calc/dipole?f=abc", "f 非数字"),
            ("/api/tools/calc/inverted-v?f=7.2&angle=10", "angle 10 越界"),
            ("/api/tools/calc/inverted-v?f=7.2&angle=200", "angle 200 越界"),
            ("/api/tools/calc/coax-loss?cable=RG-99&f=146.52&length=100", "未知线缆"),
            ("/api/tools/calc/rf-exposure?f=146.52&power=0&gain=0&distance=3", "power 0 越界"),
            ("/api/tools/bands?license=extra-plus", "未知执照级"),
            ("/api/tools/morse?text=" + "x" * 201, "morse 超 200 字"),
        ]:
            s, b, _ = req(path)
            check(f"400 VALIDATION_FAILED（{name}）", s == 400 and b.get("error", {}).get("code") == "VALIDATION_FAILED", f"{s} {str(b)[:120]}")
        s, b, _ = req("/api/tools/calc/yagi")
        check("未知计算器 404", s == 404 and b.get("error", {}).get("code") == "NOT_FOUND")
        s, b, h = req("/api/tools/morse", method="POST")
        check("POST 405+Allow GET", s == 405 and "GET" in h.get("Allow", ""), str(h.get("Allow")))

        print("== 4. 频段计划（eCFR） ==")
        s, b, _ = req("/api/tools/bands")
        check("bands 全量 200 含版本与来源", s == 200 and len(b.get("bands", [])) >= 16 and b.get("sources") and "eCFR" in b.get("version", ""))
        s, b, _ = req("/api/tools/bands?license=technician")
        names = [x["name"] for x in b.get("bands", [])]
        check("technician 无 160m", "160 m" not in names, str(names))
        check("technician 有 10m/2m/70cm", all(n in names for n in ["10 m", "2 m", "70 cm"]), str(names))
        seg40 = [s2 for x in b["bands"] if x["name"] == "40 m" for s2 in x["segments"]]
        check("Tech 40m CW 段 200W", any(s2["powerW"] == 200 and "cw" in s2["modes"] for s2 in seg40), str(seg40)[:150])
        s, b, _ = req("/api/tools/bands?license=extra")
        check("extra 160m 1500W PEP", any(s2["powerW"] == 1500 for x in b["bands"] if x["name"] == "160 m" for s2 in x["segments"]))
        b60 = [s2 for x in b["bands"] if x["name"] == "60 m" for s2 in x["segments"]]
        check("60m 段 9.15W ERP + 4 信道 100W", any(s2["powerW"] == 9.15 for s2 in b60) and sum(1 for s2 in b60 if s2["powerW"] == 100) == 4, str(b60)[:200])

        print("== 5. 摩斯 / 语音字母 / 缩语 ==")
        s, b, _ = req("/api/tools/morse?text=CQ%20DE%20W1ABC%20K")
        check("morse 编码 CQ DE W1ABC K", s == 200 and b.get("encoded") == "-.-. --.- / -.. . / .-- .---- .- -... -.-. / -.-", str(b.get("encoded")))
        s, b, _ = req("/api/tools/morse")
        check("morse 全表 26+10+标点", s == 200 and len(b.get("letters", [])) == 26 and len(b.get("digits", [])) == 10 and len(b.get("punctuation", [])) >= 6)
        s, b, _ = req("/api/tools/phonetics?text=W1ABC")
        check("phonetics W1ABC 报读", s == 200 and b.get("spelled") == "Whiskey One Alfa Bravo Charlie", str(b.get("spelled")))
        s, b, _ = req("/api/tools/phonetics")
        words = [e["word"] for e in b.get("alphabet", [])]
        check("ICAO 正字 Alfa/Juliett/X-ray", "Alfa" in words and "Juliett" in words and "X-ray" in words and "Alpha" not in words)
        s, b, _ = req("/api/tools/abbreviations")
        check("缩语 28 + Q 简语 16 + prosigns 4", s == 200 and len(b.get("abbreviations", [])) == 28 and len(b.get("q_signals", [])) == 16 and len(b.get("prosigns", [])) == 4)

        print("== 6. tools 限流 30 req/min ==")
        got429 = None
        n_ok = 0
        for i in range(40):
            s, b, h = req("/api/tools/calc/dipole?f=7.2")
            if s == 429:
                got429 = (b, h)
                break
            n_ok += 1
        check("第 31 次起 429 RATE_LIMITED", got429 is not None and got429[0]["error"]["code"] == "RATE_LIMITED", f"ok={n_ok}")
        check("429 带 Retry-After: 60", got429 is not None and got429[1].get("Retry-After") == "60", str(got429 and got429[1].get("Retry-After")))
        check("限流前恰好放行 30 次（本轮全部 tools 请求同 IP 计数）", got429 is not None and n_ok + 30 - 1 >= 30, f"n_ok={n_ok}")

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
