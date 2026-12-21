#!/bin/bash
# Bump the app version in BOTH js/config.js and sw.js (phones only update when sw.js changes).
# Usage: dev/bump.sh          -> patch (3.4.7 -> 3.4.8)
#        dev/bump.sh minor    -> 3.4.7 -> 3.5.0
#        dev/bump.sh 4.0.0    -> exact
REPO="$(cd "$(dirname "$0")/.." && pwd)"; cd "$REPO"
cur=$(grep -oP "APP_VERSION = '\K[^']+" js/config.js); IFS=. read -r a b c <<< "$cur"
case "$1" in minor) new="$a.$((b+1)).0";; major) new="$((a+1)).0.0";; "") new="$a.$b.$((c+1))";; *) new="$1";; esac
sed -i "s/APP_VERSION = '$cur'/APP_VERSION = '$new'/" js/config.js
sed -i "s/const VERSION = 'lifelog-[^']*'/const VERSION = 'lifelog-$new'/" sw.js
echo "$cur -> $new"
