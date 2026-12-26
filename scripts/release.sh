#!/usr/bin/env bash
# Called by the assistant only within an approved task. No default production action.
set -euo pipefail
cd "$(dirname "$0")/.."
fail() { echo "$*" >&2; exit 1; }
mode=${1:-}
sha=${2:-}
case "$mode" in --check|--verify|--deploy) ;; *) fail 'Choose --check, --verify or --deploy and a full commit SHA.';; esac
[[ $# == 2 && "$sha" =~ ^[0-9a-f]{40}$ ]] || fail 'Expected a full commit SHA.'
repo=pavanputti/flight-info-challenge
project=cala-guest-arrivals
site=monster-guest-arrivals
current() {
  [[ "$(git rev-parse HEAD)" == "$sha" ]] || fail 'Local HEAD differs.'
  [[ "$(git branch --show-current)" == main ]] || fail 'Expected main.'
  [[ -z "$(git status --porcelain)" ]] || fail 'Working tree must be clean.'
  [[ "$(gh api "repos/$repo/git/ref/heads/main" --jq .object.sha)" == "$sha" ]] || fail 'Remote main differs.'
}
current
run=''
for i in {1..18}; do
  run=$(gh run list -R "$repo" --workflow check.yml --branch main --event push --commit "$sha" --limit 1 --json databaseId --jq '.[0].databaseId // empty')
  [[ -n "$run" ]] && break
  sleep 5
done
[[ "$run" =~ ^[0-9]+$ ]] || fail 'No matching push check found.'
echo "https://github.com/$repo/actions/runs/$run"
gh run watch "$run" -R "$repo" --interval 10 --exit-status
result=$(gh run view "$run" -R "$repo" --json headSha,headBranch,event,conclusion --jq '[.headSha,.headBranch,.event,.conclusion] | join(" ")')
[[ "$result" == "$sha main push success" ]] || fail 'CI result mismatch.'
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
gh run download "$run" -R "$repo" -n "hosting-$sha" -D "$tmp"
(cd "$tmp" && shasum -a 256 -c hosting.sha256)
mkdir -p "$tmp/dist/flight-info-challenge/browser"
out="$tmp/dist/flight-info-challenge/browser"
tar -xzf "$tmp/hosting.tar.gz" -C "$out"
[[ -s "$out/index.html" && "$(cat "$out/release.txt")" == "$sha" ]] || fail 'Missing or incorrect build.'
bundle=$(grep -Eo 'main-[a-zA-Z0-9_-]+\.js' "$out/index.html" | head -1)
[[ -s "$out/$bundle" ]] || fail 'Main bundle missing.'
current
echo "Checked Hosting build $sha"
if [[ "$mode" == --check ]]; then exit 0; fi
if [[ "$mode" == --deploy ]]; then
  cli=$(command -v firebase || true)
  if [[ -z "$cli" ]]; then cli="$PWD/../work/cli/node_modules/.bin/firebase"; fi
  [[ -x "$cli" ]] || fail 'Firebase CLI unavailable.'
  cp firebase.json "$tmp/"
  (cd "$tmp" && "$cli" deploy --only hosting --project "$project" --non-interactive) || fail 'Deploy returned an error. Use --verify before retrying.'
fi
for attempt in 1 2 3; do
  ok=true
  for asset in release.txt index.html "$bundle" flight transport; do
    ref="$asset"
    case "$asset" in flight|transport) ref=index.html;; esac
    if ! curl --max-time 25 -fsS "https://$site.web.app/$asset?release=$sha" -o "$tmp/live" || ! cmp -s "$tmp/live" "$out/$ref"; then
      ok=false
      break
    fi
  done
  if [[ "$ok" == true ]]; then echo "Verified $sha at https://$site.web.app/"; exit 0; fi
  sleep 4
done
fail "Live verification failed for $asset. Check Hosting before retrying."
