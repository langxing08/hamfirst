#!/usr/bin/env python3
"""selftest-seo.py — R9.2 自测：起 wrangler dev，curl 级断言 /sitemap.xml 与 /robots.txt。
覆盖：Content-Type=xml、<loc> 条数=公开路由清单数、每条 loc 相对 dev origin 200、
robots 含环境对应绝对 Sitemap URL（dev 缺省=请求 origin）、生成器 freshness（git diff 为空）。"""

import re
import subprocess
import sys
import time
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


def main():
    global PASS, FAIL
    print("== 0. 生成器 freshness（重跑生成器后 git diff 必须为空） ==")
    r = subprocess.run(["node", "scripts/gen-public-routes.mjs"], cwd=PROJ, capture_output=True, text=True)
    check("gen-public-routes rerun", r.returncode == 0, r.stderr[-300:])
    d = subprocess.run(["git", "diff", "--exit-code", "--", "src/seo/public-routes.generated.ts"],
                       cwd=PROJ, capture_output=True, text=True)
    check("manifest fresh (no drift vs web/src/main.tsx)", d.returncode == 0, d.stdout[-400:])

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
            raise SystemExit("wrangler dev did not come up")

        print("== 2. /sitemap.xml ==")
        with urllib.request.urlopen(BASE + "/sitemap.xml", timeout=5) as resp:
            sm = resp.read().decode()
            ctype = resp.headers.get("Content-Type", "")
        check("Content-Type is xml", ctype.split(";")[0].strip() == "application/xml", ctype)
        locs = re.findall(r"<loc>([^<]+)</loc>", sm)
        check("urlset skeleton", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' in sm)
        # R12.4：loc 数以生成清单为准（43 静态 + 15 /study/* = 58；真源=路由表）
        manifest = re.findall(r'"(/[^"]*)"', (PROJ / "src/seo/public-routes.generated.ts").read_text())
        check("loc count == manifest count", len(locs) == len(manifest),
              f"sitemap {len(locs)} vs manifest {len(manifest)}")
        check("loc uses request origin (dev default)", all(l.startswith("http://127.0.0.1:8787/") for l in locs), locs[0] if locs else "")
        check("no private/trade path in sitemap", not any("/account/" in l or "/checkout/" in l for l in locs))

        bad = []
        for l in locs:
            path = l.replace("http://127.0.0.1:8787", "") or "/"
            try:
                with urllib.request.urlopen(BASE + path, timeout=5) as resp:
                    if resp.status != 200:
                        bad.append(f"{path}->{resp.status}")
            except Exception as e:
                bad.append(f"{path}->{e}")
        check(f"every loc returns 200 ({len(locs)} URLs)", not bad, "; ".join(bad[:5]))

        print("== 3. /robots.txt ==")
        with urllib.request.urlopen(BASE + "/robots.txt", timeout=5) as resp:
            rb = resp.read().decode()
            rctype = resp.headers.get("Content-Type", "")
        check("robots Content-Type text/plain", rctype.startswith("text/plain"), rctype)
        check("robots Sitemap absolute URL (env origin)", "Sitemap: http://127.0.0.1:8787/sitemap.xml" in rb, rb)
        check("robots Sitemap line NOT commented", "# Sitemap" not in rb)
        check("robots allows all + disallows private", "Allow: /" in rb and "Disallow: /account/" in rb and "Disallow: /checkout/" in rb)
        check("static robots.txt removed (served by worker only)", not (PROJ / "public/robots.txt").exists())

    finally:
        dev.terminate()
        try:
            dev.wait(timeout=10)
        except Exception:
            dev.kill()

    print(f"\n== selftest-seo: {PASS} pass / {FAIL} fail ==")
    if FAILURES:
        print("\n".join(FAILURES))
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
