---
name: deployment
description: Publish an explicitly approved Cala change through GitHub checks and Firebase Hosting, or resume verification for a specific release.
---

Read AGENTS.md and docs/release.md. Verify the user approved publishing this scope. Inspect the complete outgoing commit range. Stage only intended paths and make focused commits. Stop at local commits if the user limited permission.

For an approved main push run git push origin main. Use bash scripts/release.sh --check "$(git rev-parse HEAD)" for verification only. For an approved app release use --deploy instead, once, with the reviewed full commit SHA. The script waits for matching CI, retrieves the tested build and checks remote main before publishing. Documentation or tooling alone needs no site release.

If a run fails, inspect its logs and fix within scope. Recheck the new commit. If the deployment result is ambiguous, compare hosted files using --verify before retrying. Never substitute a different SHA or deploy an untested local build. Report the run link, release result, routes checked and remaining limitations.
