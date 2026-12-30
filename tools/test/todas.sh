#!/bin/sh
# Todas las pruebas, un proceso por fichero y a la vez (unos 20 s): sh tools/test/todas.sh
cd "$(dirname "$0")/../.." || exit 1
for p in tools/test/*.test.ts; do f=$(basename "$p" .test.ts); (r=$(node --no-warnings --test --test-reporter=tap "$p" 2>&1); echo "$f: $(echo "$r" | grep -E '^# (pass|fail|skipped)' | tr '\n' ' ') $(echo "$r" | grep -E '^ *not ok' | cut -c1-160)") & done; wait
