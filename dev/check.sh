#!/bin/bash
# One command before every push:  dev/check.sh          (validate + core tests, ~3 min)
#                                 dev/check.sh all      (every test)
#                                 dev/check.sh flow v34 (just these)
# Needs: python3 with playwright (pip install playwright --break-system-packages; python3 -m playwright install chromium), node.
DEV="$(cd "$(dirname "$0")" && pwd)"; cd "$DEV/tests"
node "$DEV/validate.mjs" || exit 1
CORE="flow edit accounts update changes measures v34 v341 research_v346 habits_v343 supplements_v344"
if [ "$1" = "all" ]; then TESTS=$(ls *.py | grep -v clock | sed 's/\.py$//'); elif [ -n "$1" ]; then TESTS="$*"; else TESTS="$CORE"; fi
fail=0
for t in $TESTS; do
  "$DEV/up.sh" --fresh >/dev/null 2>&1
  out=$(timeout 300 python3 "$t.py" 2>&1 | grep -v "agent-proxy\|accounts.google\|If a host\|Allowed domains\|Use the Read\|^- .*connect_rejected")
  bad=$(echo "$out" | grep -iE "traceback|error:|assert|errors: \[|banner shown: False" | grep -v "errors: none")
  if [ -n "$bad" ]; then echo "FAIL $t"; echo "$out" | tail -15; fail=1; else echo "ok   $t"; fi
done
exit $fail
