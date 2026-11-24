#!/usr/bin/env python3
"""R8.11 全站跳转穷举：收集 src/ 全部内部链接目标 vs routes.tsx 路由表，死链必须=0。"""
import re, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'src'

main = (src / 'routes.tsx').read_text()
routes = set(re.findall(r"path:\s*'([^']+)'", main))
# 展开 /log/* 通配承接（/log/ 前缀均有 301 → /logbook/）
routes.add('/log/*')
wildcards = [r for r in routes if r.endswith('*')]

def route_match(path: str) -> bool:
    """literal / :param 段 / * 通配 三种路由模式匹配（R8.10 起 :level 路由落地）"""
    if path in routes:
        return True
    for r in routes:
        if ':' not in r:
            continue
        rx = '^' + '/'.join(
            ('[^/]+' if seg.startswith(':') else re.escape(seg)) for seg in r.split('/')
        ) + '/?$'
        if re.match(rx, path):
            return True
    return any(w != '*' and (path == w.rstrip('*') or path.startswith(w.rstrip('*'))) for w in wildcards)

links = {}  # href -> [file:line]
for f in sorted(src.rglob('*')):
    if f.suffix not in ('.ts', '.tsx') or f.name in ('main.tsx', 'routes.tsx'):
        continue
    for i, line in enumerate(f.read_text().splitlines(), 1):
        # 预渲染 head 模板（seo.ts renderHeadTags）里的 href="${attr(x)}" 不是站内链接目标
        line = re.sub(r'"\$\{[^"]*\}"', '"__tmpl__"', line)
        for m in re.finditer(r"""(?<![a-zA-Z])(?:href|to)\s*[=:]\s*\{?\s*["']([^"']+)["']""", line):
            if m.group(1) == "__tmpl__":
                continue
            links.setdefault(m.group(1), []).append(f'{f.relative_to(src)}:{i}')

dead = []
# R8.10 起 /practice-exam/* 路由已落地，不再有 PENDING 豁免——死链必须=0。
for href, where in sorted(links.items()):
    if href.startswith(('http', 'mailto:', 'tel:', '#', 'data:', '/api/')):
        continue
    path = href.split('#')[0].rstrip('*')
    if route_match(path):
        continue
    dead.append((href, where))

print(f'routes={len(routes)} internal-link-targets={len(links)}')
if dead:
    print(f'DEAD LINKS = {len(dead)}')
    for h, w in dead:
        print(' -', h, '<-', ', '.join(w[:3]))
    sys.exit(1)
print('DEAD LINKS = 0  ✓')

# R17.2：HTML 目录页 /sitemap/（src/data/sitemap.ts）必须列出 Worker /sitemap.xml 公开清单的
# 全部 URL（真源 ../src/seo/public-routes.generated.ts，由 scripts/gen-public-routes.mjs 生成）。
# 新增公开路由而忘了登记目录页 → FAIL；目录页多列清单外 URL → FAIL。
manifest = root.parent / 'src' / 'seo' / 'public-routes.generated.ts'
if not manifest.exists():
    print('WARN sitemap manifest not found, skip HTML sitemap coverage check')
else:
    src = manifest.read_text()
    # 只取 PUBLIC_ROUTES 数组（R17.1 后文件还含 PUBLIC_ROUTE_LASTMOD / SPA_ROUTES）
    m = re.search(r'export const PUBLIC_ROUTES[^=]*=\s*\[(.*?)\]', src, re.S)
    public = set(re.findall(r'"(/[^"]*)"', m.group(1))) if m else set()
    listed = {h for h, where in links.items() if any(f.startswith('data/sitemap.') for f in where)}
    # 本页自身不列（目录页不必链向自己）
    missing = sorted(public - listed - {'/sitemap/'})
    extra = sorted(listed - public - {'/sitemap/'})
    if missing or extra:
        print(f'FAIL HTML sitemap coverage: manifest={len(public)} listed={len(listed)}')
        for m in missing:
            print(' - missing from /sitemap/ page:', m)
        for e in extra:
            print(' - listed but not in manifest:', e)
        sys.exit(1)
    print(f'HTML sitemap coverage OK — {len(listed)} URLs ⊇ manifest {len(public)}  ✓')
