#!/usr/bin/env python3
"""selftest-visual-prerender.py — R17.3 渲染态回归：预渲染页 vs 纯 SPA 壳，水合后像素级对比。

基线 = 同一份 Worker + 同一份 JS/CSS，只把 public/ 里的预渲染页（<route>/index.html）全部抽掉
       （= R17.3 之前的线上形态：任何路径都回空壳、全部由浏览器 createRoot 渲染）。
对照 = public/ 现状（预渲染 HTML 先出首屏，浏览器 createRoot 重渲染同一棵树）。
两侧各起一次 wrangler dev（同端口、顺序执行、独立 persist 目录），headless Chrome 等 JS 执行完
（--virtual-time-budget）后截图，逐像素比对：行为不变 ⟹ 截图应完全一致。

抽样（任务卡）：首页 / 答题页 / 计算器 / study / pricing / account（私有页=壳，按构造相同）× 桌面 1280 + 390。
用法：python3 scripts/selftest-visual-prerender.py   （产物到 web/screenshots/prerender-regression/）
"""

import filecmp
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJ = HERE.parent
PUBLIC = PROJ / "public"
WRANGLER = str(PROJ / "node_modules/.bin/wrangler")
CHROME = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
OUT = PROJ / "web/screenshots/prerender-regression"
BASE = "http://127.0.0.1:8787"
ORIGIN_CANON = "https://hamfirst.com"

PAGES = [
    ("home", "/"),
    ("exam-technician", "/practice-exam/technician/"),
    ("calc-dipole", "/calculators/dipole/"),
    ("study-t9-antennas", "/study/technician/t9-antennas/"),
    ("pricing", "/pricing/"),
    ("account", "/account/"),
]
VIEWPORTS = [("1280", 1280, 2600), ("390", 390, 4200)]


def wait_dev():
    for _ in range(90):
        time.sleep(1)
        try:
            with urllib.request.urlopen(BASE + "/api/health", timeout=2) as r:
                if r.status == 200:
                    return
        except Exception:  # noqa: BLE001
            pass
    raise SystemExit("wrangler dev did not come up")


def shot(name, path, width, height, tagdir):
    out = tagdir / f"{name}-{width}.png"
    cmd = [
        CHROME, "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
        "--force-device-scale-factor=1", "--user-data-dir=" + str(tagdir / "profile"),
        f"--window-size={width},{height}", "--virtual-time-budget=8000",
        f"--screenshot={out}", BASE + path,
    ]
    subprocess.run(cmd, check=True, capture_output=True, text=True, timeout=120)
    shutil.rmtree(tagdir / "profile", ignore_errors=True)
    return out


def run_variant(label, config, persist):
    OUT.mkdir(parents=True, exist_ok=True)
    tagdir = OUT / label
    shutil.rmtree(tagdir, ignore_errors=True)
    tagdir.mkdir()
    dev = subprocess.Popen(
        [WRANGLER, "dev", "-c", str(config), "--port", "8787", "--ip", "127.0.0.1", "--persist-to", str(persist)],
        cwd=PROJ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        wait_dev()
        # 私有页/壳形态确认：首页是否为预渲染页
        with urllib.request.urlopen(BASE + "/", timeout=5) as r:
            home = r.read().decode()
        print(f"  [{label}] / #root empty: {'<div id=\"root\"></div>' in home}")
        for name, path in PAGES:
            for vlabel, w, h in VIEWPORTS:
                shot(name, path, w, h, tagdir)
    finally:
        dev.terminate()
        try:
            dev.wait(timeout=15)
        except Exception:  # noqa: BLE001
            dev.kill()


def main():
    if not CHROME:
        raise SystemExit("no chrome/chromium found for headless screenshots")
    tmp = Path(tempfile.mkdtemp(prefix="r173-visual-"))
    baseline = tmp / "public-baseline"
    shutil.copytree(PUBLIC, baseline, ignore=shutil.ignore_patterns("*.log"))
    removed = 0
    for f in baseline.rglob("index.html"):
        f.unlink()
        removed += 1
    print(f"baseline dir: {baseline} (removed {removed} prerendered index.html; shell + assets kept)")

    # 临时 wrangler 配置：仅顶层 assets.directory 指向基线目录（相对路径以配置文件所在目录解析 → 放仓库根）
    cfg_src = (PROJ / "wrangler.toml").read_text()
    needle = 'directory = "./public"'
    assert cfg_src.count(needle) == 3, cfg_src.count(needle)
    cfg = PROJ / "wrangler.baseline.tmp.toml"
    cfg.write_text(cfg_src.replace(needle, f'directory = "{baseline}"', 1))
    try:
        print("== baseline (SPA shell only, no prerendered pages) ==")
        run_variant("baseline", cfg, tmp / "persist-baseline")
        print("== prerendered (public/ as built) ==")
        run_variant("prerender", PROJ / "wrangler.toml", tmp / "persist-prerender")
    finally:
        cfg.unlink(missing_ok=True)

    print("\n== pixel compare (file bytes identical ⇒ 0 diff) ==")
    bad = []
    for name, _ in PAGES:
        for vlabel, _, _ in VIEWPORTS:
            a = OUT / "baseline" / f"{name}-{vlabel}.png"
            b = OUT / "prerender" / f"{name}-{vlabel}.png"
            same = a.exists() and b.exists() and filecmp.cmp(a, b, shallow=False)
            print(f"  {'ok  ' if same else 'DIFF'} {name:<22} {vlabel}")
            if not same:
                bad.append((name, vlabel))
    n = len(PAGES) * len(VIEWPORTS)
    print(f"\n== selftest-visual-prerender: {n - len(bad)}/{n} screenshots identical == {OUT}")
    # PNG→JPG 落盘（仓库体积；baseline/ 已 gitignore，prerender/ 入库作证据）
    try:
        from PIL import Image
        for png in OUT.rglob("*.png"):
            Image.open(png).convert("RGB").save(png.with_suffix(".jpg"), "JPEG", quality=72, optimize=True)
            png.unlink()
    except ImportError:
        print("(PIL not available — PNGs kept)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
