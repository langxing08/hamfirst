#!/usr/bin/env python3
"""selftest-prerender.py — R17.3 预渲染产物自测：起 wrangler dev（静态目录 = public/），curl 级逐路由断言（不执行 JS）。

真源：src/seo/public-routes.generated.ts 的 PUBLIC_ROUTES（与 /sitemap.xml 同一份清单）。
前置：cd web && npm run build && npm run sync:public（否则第 0 步直接 FAIL 并给提示）。

覆盖：
  0. public/ 里每条非重定向公开路由都有 index.html；SEO 面包屑期望集从 web/src/seo.ts 经 esbuild 打包取得（单源，不手抄）
  1. 逐路由 GET 原始 HTML：200 + text/html；title×1 / description×1(≥50 字) / canonical×1(=https://hamfirst.com+自身路径) /
     og 六件套 / twitter:card / #root 非空 / <main> 内 H1≥1 / 正文可见字符阈值（/study/ ≥800，其余 ≥200）/
     恰好 1 个 module script + 1 个 stylesheet 且文件存在于 public/assets
  2. ld+json：每段都是合法 JSON；面包屑 BreadcrumbList 当且仅当 seo.ts 该路由有 crumbs（考试页用 :level 键）；
     /legal/faq/ 有 FAQPage；/study/* 有 Article + FAQPage（页面组件 <JsonLd/> 直接渲染在正文里，预渲染天然带出）
  3. title / canonical 跨路由唯一（canonical 必须等于自身路径 → 无重复内容形态）
  4. URL 形态：无尾斜杠与 /index.html 形态 307/308 到带尾斜杠 canonical（Workers html_handling=auto-trailing-slash）
  5. 私有页与未匹配路径不落预渲染页：public/account、public/checkout 不存在；/account/ 等私有页回空壳 public/spa-shell.html
     （字节相等，不是首页产物）；未知路径 404 + noindex + 同一空壳
  6. /pricing/ 计价披露（Waffo 店铺审核 t_a6b69881）：不执行 JS 的原始 HTML 里月付+年付价格、
     「Billed monthly or yearly. Renews automatically… Cancel anytime.」都在（两张付费卡各一处）
  7. /legal/terms/ 与 /legal/privacy/（R19.1，墨笔定稿 v2）：原始 HTML 的 <main> 里「Last Updated: … · Version 1.0」可见、
     定稿要点在（Terms §7 取消口径 D-2；Privacy v2 三处改动），无 <DEPLOY_DATE>/待确认/个人姓名/旧口径残留
"""

import html as htmlmod
import http.client
import json
import re
import subprocess
import sys
import time
import urllib.request
import urllib.error
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJ = HERE.parent
WEB = PROJ / "web"
BASE = "http://127.0.0.1:8787"
ORIGIN_CANON = "https://hamfirst.com"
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


def raw(method, path):
    """不跟随重定向的原始请求；返回 (status, headers dict(lower), body str)。"""
    conn = http.client.HTTPConnection("127.0.0.1", 8787, timeout=10)
    conn.request(method, path)
    r = conn.getresponse()
    body = r.read().decode("utf-8", "replace")
    out = (r.status, {k.lower(): v for k, v in r.getheaders()}, body)
    conn.close()
    return out


def visible_text(fragment):
    t = re.sub(r"<(script|style)[\s\S]*?</\1>", "", fragment)
    t = htmlmod.unescape(re.sub(r"<[^>]+>", " ", t))
    return re.sub(r"\s+", " ", t).strip()


def public_routes():
    src = (PROJ / "src/seo/public-routes.generated.ts").read_text()
    block = src.split("export const PUBLIC_ROUTES")[1].split("];")[0]
    routes = re.findall(r'"(/[^"]*)"', block)
    routes_src = (WEB / "src/routes.tsx").read_text()
    redirects = set(re.findall(r"\{\s*path:\s*'([^']*)'\s*,\s*element:\s*<Navigate\b", routes_src))
    return routes, redirects


def expected_breadcrumb_keys():
    """seo.ts 经 esbuild 打成 ESM 后读取 SEO_ROUTES，返回有 crumbs 的 routeKey 集合（与 check-seo.mjs 同手法）。"""
    tmp = WEB / ".prerender-seo-expect.tmp.mjs"
    snippet = WEB / ".prerender-seo-build.tmp.mjs"
    snippet.write_text(
        "import { build } from 'esbuild'\n"
        f"await build({{ entryPoints: [{(WEB / 'src/seo.ts').as_posix()!r}], bundle: true, format: 'esm', outfile: {tmp.as_posix()!r}, define: {{ 'import.meta.env': 'undefined' }} }})\n"
    )
    try:
        subprocess.run(["node", snippet.as_posix()], cwd=WEB, check=True, capture_output=True, text=True)
        out = subprocess.run(
            ["node", "--input-type=module", "-e",
             f"const m = await import({tmp.as_uri()!r}); process.stdout.write(JSON.stringify(Object.entries(m.SEO_ROUTES).filter(([, v]) => v.crumbs && v.crumbs.length).map(([k]) => k)))"],
            cwd=WEB, check=True, capture_output=True, text=True,
        ).stdout
        return set(json.loads(out))
    finally:
        for f in (tmp, snippet):
            f.unlink(missing_ok=True)


def route_key(path):
    m = re.match(r"^/practice-exam/[a-z]+/$", path)
    return "/practice-exam/:level/" if m else path


def main():
    global PASS, FAIL
    print("== 0. 产物前置（public/ 必须已同步预渲染页） ==")
    routes, redirects = public_routes()
    targets = [r for r in routes if r not in redirects]
    skipped = [r for r in routes if r in redirects]
    print(f"      manifest {len(routes)} routes · prerender targets {len(targets)} · redirect skipped {skipped}")
    missing = []
    assets = {p.name for p in (PROJ / "public/assets").glob("*")} if (PROJ / "public/assets").exists() else set()
    for r in targets:
        f = PROJ / "public" / ("index.html" if r == "/" else f"{r.lstrip('/')}index.html")
        if not f.exists():
            missing.append(r)
    check(f"public/ has a prerendered page for all {len(targets)} routes", not missing,
          f"missing {len(missing)}: {missing[:5]} — 先跑 cd web && npm run build && npm run sync:public")
    if missing:
        sys.exit(1)
    crumb_keys = expected_breadcrumb_keys()
    print(f"      seo.ts routes with crumbs: {len(crumb_keys)}")

    print("== 1. 起 wrangler dev（静态目录 public/） ==")
    dev = subprocess.Popen(
        [WRANGLER, "dev", "--port", "8787", "--ip", "127.0.0.1"],
        cwd=PROJ, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
    )
    try:
        for _ in range(90):
            time.sleep(1)
            try:
                if raw("GET", "/api/health")[0] == 200:
                    break
            except Exception:
                pass
        else:
            raise SystemExit("wrangler dev did not come up")

        print("== 2. 逐路由原始 HTML（不执行 JS） ==")
        rows, titles, canons = [], {}, {}
        for r in targets:
            errs = []
            try:
                st, h, body = raw("GET", r)
            except Exception as e:  # noqa: BLE001
                rows.append((r, 0, 0, 0, [f"request failed: {e}"]))
                continue
            ctype = h.get("content-type", "")
            t = re.findall(r"<title>(.*?)</title>", body, re.S)
            d = re.findall(r'<meta name="description" content="([^"]*)" />', body)
            c = re.findall(r'<link rel="canonical" href="([^"]*)" />', body)
            og_keys = ["og:title", "og:description", "og:url", "og:image", "og:type", "og:site_name"]
            og_missing = [k for k in og_keys if not re.search(r'<meta property="' + k + r'" content="[^"]+" />', body)]
            twitter = bool(re.search(r'<meta name="twitter:card" content="[^"]+" />', body))
            main_m = re.search(r"<main\b[^>]*>([\s\S]*?)</main>", body)
            main_html = main_m.group(1) if main_m else ""
            chars = len(visible_text(main_html))
            h1 = len(re.findall(r"<h1\b", main_html))
            floor = 800 if r.startswith("/study/") else 200
            js = re.findall(r'<script type="module" crossorigin src="(/assets/[^"]+)"', body)
            css = re.findall(r'<link rel="stylesheet" crossorigin href="(/assets/[^"]+)"', body)
            # ld+json（head 面包屑 + 正文 <JsonLd/>）
            lds = []
            for m in re.finditer(r'<script type="application/ld\+json"[^>]*>([\s\S]*?)</script>', body):
                try:
                    lds.append(json.loads(m.group(1)).get("@type", "?"))
                except Exception:  # noqa: BLE001
                    lds.append("INVALID")
            key = route_key(r)
            exp_ld = (["BreadcrumbList"] if key in crumb_keys else [])
            if r == "/legal/faq/":
                exp_ld.append("FAQPage")
            if r.startswith("/study/"):
                exp_ld += ["Article", "FAQPage"]
            # ---- 断言 ----
            if st != 200:
                errs.append(f"status={st}")
            if not ctype.startswith("text/html"):
                errs.append(f"ctype={ctype}")
            if len(t) != 1 or not t[0].strip():
                errs.append(f"title x{len(t)}")
            if len(d) != 1 or len(htmlmod.unescape(d[0])) < 50:
                errs.append(f"description x{len(d)}")
            if len(c) != 1 or htmlmod.unescape(c[0]) != ORIGIN_CANON + r:
                errs.append(f"canonical={c}")
            if og_missing:
                errs.append(f"og missing={og_missing}")
            if not twitter:
                errs.append("twitter:card missing")
            if not main_html:
                errs.append("no <main>")
            if h1 < 1:
                errs.append("no <h1> in <main>")
            if chars < floor:
                errs.append(f"main text {chars} < {floor}")
            if len(js) != 1 or len(css) != 1:
                errs.append(f"assets js={js} css={css}")
            else:
                for a in js + css:
                    if a.rsplit("/", 1)[-1] not in assets:
                        errs.append(f"asset not in public/assets: {a}")
            if sorted(lds) != sorted(exp_ld):
                errs.append(f"ld+json={lds} expected={exp_ld}")
            else:
                # 面包屑末项必须等于本页 canonical（ld 与 head 不分叉）
                for m in re.finditer(r'<script type="application/ld\+json"[^>]*>([\s\S]*?)</script>', body):
                    obj = json.loads(m.group(1))
                    if obj.get("@type") == "BreadcrumbList" and obj["itemListElement"][-1]["item"] != ORIGIN_CANON + r:
                        errs.append(f"breadcrumb last item != canonical: {obj['itemListElement'][-1]['item']}")
            rows.append((r, chars, h1, len(lds), errs))
            titles.setdefault(t[0] if t else "", []).append(r)
            canons.setdefault(htmlmod.unescape(c[0]) if c else "", []).append(r)

        failed = [(r, e) for r, _, _, _, e in rows if e]
        check(f"all {len(targets)} routes: 200 + head 六件套/canonical/ld+json/#root 非空/H1/正文阈值/资产引用", not failed,
              "; ".join(f"{r}: {e}" for r, e in failed[:4]))
        print("      route                                            chars h1 ld  result")
        for r, chars, h1, nld, e in rows:
            print(f"      {r:<48} {chars:>5} {h1:>2} {nld:>2}  {'FAIL ' + '; '.join(e) if e else 'ok'}")
        dup_t = {k: v for k, v in titles.items() if len(v) > 1}
        check("title unique per route", not dup_t, str(list(dup_t.items())[:3]))
        dup_c = {k: v for k, v in canons.items() if len(v) > 1}
        check("canonical unique per route and == own path", not dup_c, str(list(dup_c.items())[:3]))

        print("== 3. URL 形态：无尾斜杠 / index.html → 307 到 canonical ==")
        bad = []
        for r in targets:
            if r == "/":
                forms = ["/index.html"]
                want = "/"
            else:
                forms = [r.rstrip("/"), r + "index.html"]
                want = r
            for f in forms:
                st, h, _ = raw("GET", f)
                if st not in (301, 307, 308) or h.get("location", "") not in (want, BASE + want):
                    bad.append(f"{f}->{st} {h.get('location', '')}")
        check(f"non-canonical forms redirect to trailing-slash canonical ({sum(1 for r in targets if r != '/') * 2 + 1} probes)", not bad,
              "; ".join(bad[:4]))

        print("== 4. 私有页与未匹配路径不落预渲染页（壳 = public/spa-shell.html，不是首页产物） ==")
        check("public/account, public/checkout do not exist",
              not (PROJ / "public/account").exists() and not (PROJ / "public/checkout").exists())
        shell_file = PROJ / "public/spa-shell.html"
        check("public/spa-shell.html exists (empty-root shell written by prerender.mjs)", shell_file.exists())
        shell = shell_file.read_text() if shell_file.exists() else ""
        check("shell has empty #root and no page body", bool(re.search(r'<div id="root"></div>', shell)), "")
        home = raw("GET", "/")[2]
        check("home / is a prerendered page (non-empty #root body, differs from shell)",
              '<div id="root"></div>' not in home and home != shell)
        acc_st, _, acc = raw("GET", "/account/")
        check("/account/ served 200 as empty shell (bytes == spa-shell.html, not home)", acc_st == 200 and acc == shell,
              f"status={acc_st} ==shell:{acc == shell} ==home:{acc == home}")
        for p in ["/account/subscription/", "/checkout/", "/practice-exam/technician/review/"]:  # /practice-exam/ 自 R17.10 起为 301
            st, _, b = raw("GET", p)
            check(f"{p} served 200 as empty shell", st == 200 and b == shell, f"status={st} ==shell:{b == shell}")
        nf_st, nf_h, unknown = raw("GET", "/nope-r173-not-a-route/")
        check("unknown path → 404 + X-Robots-Tag noindex + empty shell (not a prerendered page)",
              nf_st == 404 and "noindex" in nf_h.get("x-robots-tag", "") and unknown == shell,
              f"status={nf_st} robots={nf_h.get('x-robots-tag', '')} ==shell:{unknown == shell}")
        check("unknown path has no file in public/", not (PROJ / "public/nope-r173-not-a-route").exists())

        print("== 5. /pricing/ 无 JS 可读（Waffo 店铺审核 t_a6b69881）：月付+年付价格、自动续订/取消说明都在原始 HTML 里 ==")
        pr_st, _, pricing = raw("GET", "/pricing/")
        ptext = visible_text(pricing)
        need = ["$4.9", "/month", "$49", "/year", "$9.9", "$99",
                "Billed monthly or yearly.", "Renews automatically until you turn it off.", "Cancel anytime."]
        miss = [s for s in need if s not in ptext]
        check(f"/pricing/ 200 + 原始 HTML 含双周期价格与计费说明（{len(need)} 项，不执行 JS）", pr_st == 200 and not miss,
              f"status={pr_st} missing={miss}")
        check("/pricing/ 另一周期价格行 or $4.9/month 与 or $9.9/month 各恰好 1 处（不靠切换按钮才出现）",
              ptext.count("or $4.9/month") == 1 and ptext.count("or $9.9/month") == 1,
              f"or $4.9/month x{ptext.count('or $4.9/month')} or $9.9/month x{ptext.count('or $9.9/month')}")
        check("/pricing/ 计费说明在两张付费卡各 1 处（Free 卡无）",
              ptext.count("Billed monthly or yearly.") == 2, f"x{ptext.count('Billed monthly or yearly.')}")

        print("== 6. /legal/terms/ 与 /legal/privacy/（R19.1 定稿 v2）：不执行 JS 的原始 HTML 里版本行可见、无占位符/个人姓名/旧口径 ==")
        for r, must in [
            ("/legal/terms/", ["Last Updated:", "Version 1.0", "15. CONTACT",
                               "until the end of the period you paid for",  # v2 §7 D-2（旧 D-1「takes effect right away」不得回潮）
                               "counted from the day the paid period ends", "Waffo is the merchant of record",
                               'href="/legal/privacy/"', 'href="/legal/disclaimers/"']),
            ("/legal/privacy/", ["Last Updated:", "Version 1.0", "13. CONTACT", "Waffo Pancake",
                                 "located in North America", "After a cancelled plan ends",  # v2 三处改动
                                 'href="https://waffo.com/en/privacy-policy"', 'href="https://plausible.io/privacy"',
                                 'href="https://www.paypal.com/webapps/mpp/ua/privacy-next"',
                                 'href="https://policies.google.com/privacy"', 'href="https://tools.google.com/dlpage/gaoptout"']),
        ]:
            lst, _, lb = raw("GET", r)
            lmain = re.search(r"<main\\b[^>]*>([\\s\\S]*?)</main>", lb)
            ltext = visible_text(lmain.group(1) if lmain else lb)
            # 纯文本要点查 <main> 可见文本；href=… / https://… 查原始 HTML 属性
            lmiss = [s for s in must
                     if (s[5:] if s.startswith("href=") else s) not in (lb if s.startswith(("href=", "https://")) else ltext)]
            lred = re.findall(r"DEPLOY_DATE|待确认|Dennis|Dong|takes effect right away|within 72 hours|located in the United States", lb)
            check(f"{r} 200 + 原始 HTML 含版本行与定稿要点（{len(must)} 项）", lst == 200 and not lmiss,
                  f"status={lst} missing={lmiss}")
            check(f"{r} 无 <DEPLOY_DATE>/待确认/个人姓名/旧口径（D-1、72 小时、United States）残留", not lred, str(lred[:5]))

    finally:
        dev.terminate()
        try:
            dev.wait(timeout=10)
        except Exception:  # noqa: BLE001
            dev.kill()

    print(f"\n== selftest-prerender: {PASS} pass / {FAIL} fail ==")
    if FAILURES:
        print("\n" + "\n".join(FAILURES))
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
