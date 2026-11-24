#!/usr/bin/env python3
"""selftest-seo.py — R9.2 自测：起 wrangler dev，curl 级断言 /sitemap.xml 与 /robots.txt。
覆盖：Content-Type=xml、<loc> 条数=公开路由清单数、每条 loc 相对 dev origin 200、
robots 含环境对应绝对 Sitemap URL（dev 缺省=请求 origin）、生成器 freshness（git diff 为空）。
R17.1 追加：sitemap 每条 lastmod；真 404（未知路由 404 状态码+壳、/llms.txt 404 纯文本）；
www→apex 301（含 query、含 /api/*）；/log/→/logbook/ 301（含 query、子路径映射）。
R17.10 追加：/practice-exam/ 不入 sitemap 且 Worker 侧 301 → /practice-exam/technician/（query 保留；应用无 hub 页）。
R17.3 追加：页面路径先进 Worker（run_worker_first "/*" 减静态资源）——预渲染页 /pricing/ 经 Worker 透传且带安全头、
www→apex 301 对预渲染页仍生效；/pricing、/index.html 由 html_handling 规范化 307；/assets/*、/spa-shell.html 仍由资产层直出。"""

import http.client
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


def raw(method, path, host=None):
    """不跟随重定向的原始请求（301/404 断言用）；返回 (status, headers dict, body str)。"""
    conn = http.client.HTTPConnection("127.0.0.1", 8787, timeout=5)
    headers = {"Host": host} if host else {}
    conn.request(method, path, headers=headers)
    r = conn.getresponse()
    body = r.read().decode("utf-8", "replace")
    out = (r.status, {k.lower(): v for k, v in r.getheaders()}, body)
    conn.close()
    return out


def committer_today() -> str:
    """「今天」= 提交者日历日，与 manifest lastmod（git %cs）同口径；不随运行机器 TZ 变（t_07c6d847）。

    原 time.strftime("%Y-%m-%d") 取运行机器本地日：CST 机器正确，西半球 TZ 机器会把
    CST 当天提交的 lastmod 误判为未来。改为读 git 最近提交的 %cI 偏移，把 now 平移到
    提交者时区后取日历日；git 不可用时回退本地日。
    """
    off_min = None
    try:
        iso = subprocess.run(["git", "log", "-1", "--format=%cI"], cwd=PROJ, capture_output=True, text=True).stdout.strip()
        m = re.search(r"([+-])(\d{2}):?(\d{2})$", iso)
        if m:
            off_min = (-1 if m.group(1) == "-" else 1) * (int(m.group(2)) * 60 + int(m.group(3)))
    except Exception:
        pass
    if off_min is None:
        return time.strftime("%Y-%m-%d")
    import datetime as _dt
    d = _dt.datetime.fromtimestamp(time.time() + off_min * 60, _dt.timezone.utc)
    return d.strftime("%Y-%m-%d")


def main():
    global PASS, FAIL
    print("== 0. 生成器 freshness（重跑生成器后 git diff 必须为空） ==")
    r = subprocess.run(["node", "scripts/gen-public-routes.mjs"], cwd=PROJ, capture_output=True, text=True)
    check("gen-public-routes rerun", r.returncode == 0, r.stderr[-300:])
    d = subprocess.run(["git", "diff", "--exit-code", "--", "src/seo/public-routes.generated.ts"],
                       cwd=PROJ, capture_output=True, text=True)
    check("manifest fresh (no drift vs web/src/routes.tsx)", d.returncode == 0, d.stdout[-400:])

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
        # 只数 PUBLIC_ROUTES 数组块（R17.1 起生成文件还含 LASTMOD 映射与 SPA_ROUTES，不能全文件匹配）
        gen_src = (PROJ / "src/seo/public-routes.generated.ts").read_text()
        manifest = re.findall(r'"(/[^"]*)"', gen_src.split("export const PUBLIC_ROUTES")[1].split("];")[0])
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

        # ---- R17.1：sitemap lastmod + hub ----
        print("== 2b. R17.1 sitemap lastmod；R17.10 /practice-exam/ 不入 sitemap（服务端 301） ==")
        lms = re.findall(r"<lastmod>([^<]+)</lastmod>", sm)
        check(f"every <url> has <lastmod> ({len(locs)} URLs)", len(lms) == len(locs), f"{len(lms)} lastmod vs {len(locs)} loc")
        check("lastmod format YYYY-MM-DD", all(re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) for d in lms), ",".join(d for d in lms if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d))[:200])
        check("lastmod not all identical (not deploy time)", len(set(lms)) > 1, f"{len(set(lms))} distinct")
        check("lastmod not in the future", max(lms) <= committer_today(), f"{max(lms)} > committer today {committer_today()}")
        check("R17.10 /practice-exam/ (301 address) NOT in sitemap", "<loc>http://127.0.0.1:8787/practice-exam/</loc>" not in sm)
        check("/practice-exam/technician/ in sitemap", "<loc>http://127.0.0.1:8787/practice-exam/technician/</loc>" in sm)
        check("/log/ (redirect) NOT in sitemap", "<loc>http://127.0.0.1:8787/log/</loc>" not in sm)
        for probe in ["/", "/pricing/", "/practice-exam/technician/", "/study/iss-sstv/"]:
            st, _, body = raw("GET", probe)
            check(f"sitemap loc {probe} served 200 shell", st == 200 and "<div id=\"root\">" in body, f"{st}")

        # ---- R17.1：真 404 ----
        print("== 2c. R17.1 true 404 ==")
        st, h, body = raw("GET", "/nope-xyz-404")
        check("unknown route → HTTP 404", st == 404, str(st))
        check("404 body = SPA shell (现有 404 页面渲染容器)", h.get("content-type", "").startswith("text/html") and "<div id=\"root\">" in body, h.get("content-type", ""))
        check("404 carries X-Robots-Tag: noindex", "noindex" in h.get("x-robots-tag", ""), h.get("x-robots-tag", ""))
        st, h, body = raw("HEAD", "/nope-xyz-404")
        check("HEAD unknown route → 404", st == 404, str(st))
        st, h, body = raw("GET", "/favicon.ico")
        check("missing static-looking file (/favicon.ico) → 404", st == 404, str(st))
        st, h, body = raw("GET", "/llms.txt")
        check("/llms.txt → explicit 404", st == 404, str(st))
        check("/llms.txt NOT SPA shell (text/plain)", h.get("content-type", "").startswith("text/plain") and "<html" not in body.lower(), h.get("content-type", ""))
        # R17.3：/pricing 已有预渲染页 → 无尾斜杠形态由 html_handling 规范化 307 到 /pricing/（经 Worker 透传资产层裁决）
        st, h, _ = raw("GET", "/pricing")
        check("known route /pricing (no slash) → 307 /pricing/ (html_handling)", st == 307 and h.get("location") == "/pricing/", f"{st} {h.get('location')}")
        for probe in ["/account/", "/account/subscription/", "/checkout/", "/practice-exam/technician/review/"]:
            st, h, body = raw("GET", probe)
            check(f"known route {probe} still 200 shell", st == 200 and "<div id=\"root\"></div>" in body, str(st))
        # R17.10：/practice-exam/ 不是页面（路由表 Navigate、应用无 hub）→ Worker 侧 301 到 technician，query 保留
        for probe, want in [("/practice-exam/", "/practice-exam/technician/"),
                            ("/practice-exam", "/practice-exam/technician/"),
                            ("/practice-exam/?chapter=T3", "/practice-exam/technician/?chapter=T3")]:
            st, h, _ = raw("GET", probe)
            check(f"{probe} → 301 {want}", st == 301 and h.get("location") == want, f"{st} {h.get('location')}")
        for probe in ["/practice-exam/technician/", "/practice-exam/general/", "/practice-exam/extra/"]:
            st, h, body = raw("GET", probe)
            check(f"exam level page {probe} unaffected (200)", st == 200, str(st))
        st, h, _ = raw("GET", "/pricing/")
        check("worker-served page keeps _headers security headers (nosniff+HSTS)",
              "nosniff" in h.get("x-content-type-options", "") and "includeSubDomains" in h.get("strict-transport-security", ""),
              f"{h.get('x-content-type-options')} / {h.get('strict-transport-security')}")
        # 资产层直出的静态文件（run_worker_first 排除项）：etag + _headers 规则生效
        st, h, _ = raw("GET", "/og-image.png")
        check("static file still served by asset layer (etag)", st == 200 and "etag" in h, f"{st} {h.get('cache-control')}")
        # 空壳模板不是页面：/spa-shell.html 被 html_handling 去扩展名 307 → /spa-shell 落真 404（noindex），不会以 200 裸露
        st, h, _ = raw("GET", "/spa-shell.html")
        check("/spa-shell.html (direct) → 307 /spa-shell, not a 200 page", st == 307 and h.get("location") == "/spa-shell", f"{st} {h.get('location')}")
        st, h, _ = raw("GET", "/spa-shell")
        check("/spa-shell → 404 + noindex (shell template is not a page)", st == 404 and "noindex" in h.get("x-robots-tag", ""), f"{st} {h.get('x-robots-tag')}")
        st, h, _ = raw("GET", "/index.html")
        check("/index.html → 307 / (html_handling，首页唯一规范 URL)", st == 307 and h.get("location") == "/", f"{st} {h.get('location')}")
        assets_js = sorted(p.name for p in (PROJ / "public/assets").glob("*.js"))
        if assets_js:
            st, h, _ = raw("GET", f"/assets/{assets_js[0]}")
            check("hashed asset served by asset layer (cache-control immutable from _headers)", st == 200 and "immutable" in h.get("cache-control", ""), f"{st} {h.get('cache-control')}")

        # ---- R17.1：301 ----
        print("== 2d. R17.1 301 (www→apex, /log/→/logbook/) ==")
        st, h, _ = raw("GET", "/pricing/?utm=1&x=2", host="www.hamfirst.com")
        check("www.hamfirst.com/pricing/?utm=1&x=2 → 301 https://hamfirst.com/pricing/?utm=1&x=2", st == 301 and h.get("location") == "https://hamfirst.com/pricing/?utm=1&x=2", f"{st} {h.get('location')}")
        st, h, _ = raw("GET", "/api/auth/google/start?redirectTo=%2Faccount%2F", host="www.hamfirst.com")
        check("www /api/auth/google/start → 301 apex (OAuth 不破)", st == 301 and h.get("location") == "https://hamfirst.com/api/auth/google/start?redirectTo=%2Faccount%2F", f"{st} {h.get('location')}")
        st, h, _ = raw("GET", "/pricing/", host="hamfirst.com")
        check("apex host NOT redirected", st == 200 and "location" not in h, str(st))
        st, h, _ = raw("GET", "/log/?q=1")
        check("/log/?q=1 → 301 /logbook/?q=1", st == 301 and h.get("location") == "/logbook/?q=1", f"{st} {h.get('location')}")
        st, h, _ = raw("GET", "/log/first-30-days/?q=1")
        check("/log/first-30-days/?q=1 → 301 /logbook/first-30-days/?q=1", st == 301 and h.get("location") == "/logbook/first-30-days/?q=1", f"{st} {h.get('location')}")
        st, h, _ = raw("GET", "/log/nope?x=2")
        check("/log/nope?x=2 → 301 /logbook/?x=2", st == 301 and h.get("location") == "/logbook/?x=2", f"{st} {h.get('location')}")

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
