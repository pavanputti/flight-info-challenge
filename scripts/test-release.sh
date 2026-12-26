#!/usr/bin/env bash
# Isolated release tests. All remote commands are local stand-ins.
set -euo pipefail
base=$(mktemp -d)
trap 'rm -rf "$base"' EXIT
export base
mkdir "$base/scripts" "$base/bin"
cp scripts/{release,package-hosting}.sh "$base/scripts/"
cp firebase.json "$base/"
cd "$base"
export PATH="$base/bin:$PATH"
export GITHUB_SHA=0123456789012345678901234567890123456789
out=dist/flight-info-challenge/browser
mkdir -p "$out"
echo '<script src="main-X.js"></script>' > "$out/index.html"
echo 'app' > "$out/main-X.js"
bash scripts/package-hosting.sh
cat > bin/git <<'STUB'
#!/bin/bash
case "$1" in rev-parse) echo "$GITHUB_SHA";; branch) echo main;; status) exit 0;; *) exit 1;; esac
STUB
cat > bin/gh <<'STUB'
#!/bin/bash
case "$1 $2" in
  api*) echo "${REMOTE:-$GITHUB_SHA}";;
  'run list') echo 42;;
  'run watch') exit 0;;
  'run view') echo "$GITHUB_SHA main push ${RESULT:-success}";;
  'run download') cp hosting.tar.gz hosting.sha256 "${!#}/";;
  *) exit 1;;
esac
STUB
cat > bin/firebase <<'STUB'
#!/bin/bash
test "$*" = 'deploy --only hosting --project cala-guest-arrivals --non-interactive' || exit 1
grep -q '"site": "monster-guest-arrivals"' firebase.json || exit 1
echo deploy >> "$base/calls"
STUB
cat > bin/curl <<'STUB'
#!/bin/bash
[[ "$4" == https://monster-guest-arrivals.web.app/* ]] || exit 1
asset=${4##*/}
asset=${asset%%\?*}
case "$asset" in flight|transport) asset=index.html;; esac
cp "$base/dist/flight-info-challenge/browser/$asset" "$6"
STUB
chmod +x bin/*
reject() { if bash scripts/release.sh --deploy "$1"; then echo 'Unexpected release' >&2; exit 1; fi; }
reject bad
REMOTE=old reject "$GITHUB_SHA"
RESULT=failure reject "$GITHUB_SHA"
bash scripts/release.sh --check "$GITHUB_SHA"
bash scripts/release.sh --verify "$GITHUB_SHA"
test ! -e calls
bash scripts/release.sh --deploy "$GITHUB_SHA"
rm "$out/main-X.js"
bash scripts/package-hosting.sh
reject "$GITHUB_SHA"
echo corrupt >> hosting.tar.gz
reject "$GITHUB_SHA"
test "$(cat calls)" = deploy
echo 'Release checks passed'
