#!/usr/bin/env python3
"""R8.11 全站跳转穷举：收集 src/ 全部内部链接目标 vs main.tsx 路由表，死链必须=0。"""
import re, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'src'

main = (src / 'main.tsx').read_text()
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
    if f.suffix not in ('.ts', '.tsx') or f.name == 'main.tsx':
        continue
    for i, line in enumerate(f.read_text().splitlines(), 1):
        for m in re.finditer(r"""(?<![a-zA-Z])(?:href|to)\s*[=:]\s*\{?\s*["']([^"']+)["']""", line):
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
