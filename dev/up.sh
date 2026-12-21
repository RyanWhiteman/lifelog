#!/bin/bash
# Serve a test copy of the app on :8765 and the mock Apps Script server on :8766.
# Test accounts named t12345 (t + digits) count as the owner in the served copy, so they get the owner routine.
# Usage: dev/up.sh            (re-run after every code change; it re-copies the repo)
#        dev/up.sh --fresh    (also restarts the mock server, wiping its accounts)
set -e
DEV="$(cd "$(dirname "$0")" && pwd)"; REPO="$(dirname "$DEV")"; SERVE="${SERVE:-/tmp/lifelog-serve}"
mkdir -p "$SERVE" && find "$SERVE" -mindepth 1 -delete && cp -r "$REPO/." "$SERVE/" && rm -rf "$SERVE/.git" "$SERVE/dev"
python3 - "$SERVE/js/config.js" <<'PY'
import sys; p=sys.argv[1]; c=open(p).read()
c=c.replace("export const OWNER_USERNAMES = [];","export const OWNER_USERNAMES = ['jordan'];")
c=c.replace("export const isOwner = (username) => OWNER_USERNAMES.includes(String(username || '').trim().toLowerCase());","export const isOwner = (username) => OWNER_USERNAMES.includes(String(username || '').trim().toLowerCase()) || /^t\\d+$/.test(String(username || ''));")
open(p,'w').write(c)
PY
[ "$1" = "--fresh" ] && pkill -f fake-gas-server.js || true
curl -s -o /dev/null http://localhost:8765/ || (cd "$SERVE/.." && nohup python3 -m http.server 8765 --directory "$SERVE" > /tmp/lifelog-http.log 2>&1 &)
curl -s -o /dev/null -X POST -d '{"action":"ping"}' http://localhost:8766/ || (nohup node "$DEV/fake-gas-server.js" "$REPO/apps-script/Code.gs" > /tmp/lifelog-gas.log 2>&1 &)
sleep 1.2
