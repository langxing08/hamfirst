#!/usr/bin/env bash
# seed.sh — 灌入本地 D1（migrations 先行）；远端：wrangler d1 execute DB --remote --file data/seed.sql（R11）
set -euo pipefail
cd "$(dirname "$0")/.."
./node_modules/.bin/wrangler d1 execute DB --local --file data/seed.sql -y
echo "--- row counts ---"
./node_modules/.bin/wrangler d1 execute DB --local --command "SELECT level, COUNT(*) n FROM questions GROUP BY level; SELECT COUNT(*) pools FROM pools;"
