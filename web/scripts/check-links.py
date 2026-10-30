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

links = {}  # href -> [file:line]
for f in sorted(src.rglob('*')):
    if f.suffix not in ('.ts', '.tsx') or f.name == 'main.tsx':
        continue
    for i, line in enumerate(f.read_text().splitlines(), 1):
        for m in re.finditer(r"""(?<![a-zA-Z])(?:href|to)\s*[=:]\s*\{?\s*["']([^"']+)["']""", line):
            links.setdefault(m.group(1), []).append(f'{f.relative_to(src)}:{i}')

dead = []
# 前站已知缺口：模拟器簇（/practice-exam/*）前端属另一张 R8 派工卡，未落地前为已知待建项，
# 不计入本卡死链口径（本卡新增页面/链接不得出现在本列表之外）。
PENDING_PREFIX = ('/practice-exam',)
pending = []
for href, where in sorted(links.items()):
    if href.startswith(('http', 'mailto:', 'tel:', '#', 'data:', '/api/')):
        continue
    path = href.split('#')[0].rstrip('*')
    if href in routes or path in routes:
        continue
    if any(w != '*' and (path == w.rstrip('*') or path.startswith(w.rstrip('*'))) for w in wildcards):
        continue
    if href.startswith(PENDING_PREFIX):
        pending.append((href, where))
        continue
    dead.append((href, where))

print(f'routes={len(routes)} internal-link-targets={len(links)}')
if pending:
    print(f'PENDING (pre-existing, exam cluster card) = {len(pending)}')
    for h, w in pending:
        print(' ·', h, '<-', ', '.join(w[:3]))
if dead:
    print(f'DEAD LINKS = {len(dead)}')
    for h, w in dead:
        print(' -', h, '<-', ', '.join(w[:3]))
    sys.exit(1)
print('DEAD LINKS = 0  ✓')
