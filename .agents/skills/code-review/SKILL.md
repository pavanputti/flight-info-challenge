---
name: code-review
description: Review a Cala change against approved scenarios before committing, or provide a read-only review when requested.
---

Read the proposal and inspect git status, both staged and unstaged diffs and new files. Trace each scenario from the visible action to the stored or submitted result. Look for accidental duplicate POSTs, stale session data, missing translations, keyboard traps, blocked submit controls and accidental use of real records in the demo.

Check regressions, meaningful assertions, leaked credentials, unrelated files and changed dependencies. Run git diff --check and git diff --cached --check. For a standalone review, report findings by severity with file and reproduction steps and stop. In approved delivery, fix scoped issues, rerun checks and report unresolved risks before release.
