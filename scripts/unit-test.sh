#!/usr/bin/env bash
# unit-test.sh — R8.4 单测：tsc 编译到 .test-out（CJS）→ node --test → 清理
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== unit tests (src/calc + src/data + propagation rules) =="
./node_modules/.bin/tsc -p tsconfig.test.json
echo '{"type":"commonjs"}' > .test-out/package.json
node --test .test-out/tests/ 2>&1 | tee unit-test-last.log
rm -rf .test-out
