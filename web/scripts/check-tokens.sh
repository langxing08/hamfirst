#!/usr/bin/env bash
# ============================================================
# R8.2 静态断言（验收硬门）：
#  1) 组件/页面零硬编码色值 —— src 内除 tokens.css 外，
#     hex / rgb( / rgba( / hsl( 命中必须为 0（老板硬性要求）
#  2) 禁词扫描（PRD/decisions 禁词表）—— src + dist 命中必须为 0
#  3) Layout 单源 —— 页头/页脚组件仅在 layout/ 实现，页面零复制
# ============================================================
set -euo pipefail
cd "$(dirname "$0")/.."

fail=0

# ---- 1. 硬编码色值 ----
COLOR_HITS=$(grep -rnE '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(' \
  --include='*.ts' --include='*.tsx' --include='*.css' --include='*.html' \
  src index.html | grep -v 'src/styles/tokens.css' || true)
if [ -n "$COLOR_HITS" ]; then
  echo "FAIL 硬编码色值（tokens.css 之外）:"; echo "$COLOR_HITS"; fail=1
else
  echo "PASS 组件/页面硬编码色值 = 0（唯一色值文件 src/styles/tokens.css）"
fi

# ---- 2. 禁词表 ----
# 依据：moshuai-homepage-structure-tree（always free/forever/unlimited/Sign up/Export anytime）
#      + 全站终检 P1 项（$4.99/$9.99/STAY FREE）+ decisions 定价终稿否决词（money-back/dues/Get everything/Go all in）
BANNED='always free|forever free|unlimited|Sign up|sign-up|Export anytime|\$4\.99|\$9\.99|money-back|Money-Back|STAY FREE|dues|Get everything|Go all in'
BANNED_HITS=$(grep -rnEi "$BANNED" --include='*.ts' --include='*.tsx' --include='*.html' src index.html 2>/dev/null || true)
if [ -d dist ]; then
  BANNED_HITS="$BANNED_HITS$(grep -rEi "$BANNED" dist --include='*.html' --include='*.js' --include='*.css' 2>/dev/null || true)"
fi
if [ -n "$BANNED_HITS" ]; then
  echo "FAIL 禁词命中:"; echo "$BANNED_HITS"; fail=1
else
  echo "PASS 禁词扫描 = 0 命中"
fi

# ---- 3. Layout 单源 ----
# 页头/页脚结构标记只允许出现在 src/components/layout/
LAYOUT_HITS=$(grep -rln 'site-header\|site-footer' --include='*.tsx' --include='*.css' src \
  | grep -v 'src/components/layout/' | grep -v 'src/styles/layout.css' || true)
if [ -n "$LAYOUT_HITS" ]; then
  echo "FAIL 页头/页脚复制到 Layout 之外:"; echo "$LAYOUT_HITS"; fail=1
else
  echo "PASS Layout 单源（页头/页脚仅 src/components/layout/ 一处实现）"
fi

exit $fail
