#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_SHA:-}" =~ ^[0-9a-f]{40}$ ]] || exit 1
out=dist/flight-info-challenge/browser
test -s "$out/index.html"
printf '%s\n' "$GITHUB_SHA" > "$out/release.txt"
tar -czf hosting.tar.gz -C "$out" .
shasum -a 256 hosting.tar.gz > hosting.sha256
