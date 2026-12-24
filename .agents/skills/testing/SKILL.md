---
name: testing
description: Choose and execute Cala tests for acceptance criteria, regressions, browser interactions and responsive screenshots.
---

Read AGENTS.md. Map scenario IDs using docs/templates/test-cases.md. For defects reproduce before fixing where practical. Use Jest for business rules, Angular browser tests for interactions and accessible feedback, and e2e/transport.cjs for cross-tab pickup behavior. Reuse tests that already cover the behavior.

Use Node 22. Run npm run test:jest, npm test -- --watch=false --browsers=ChromeHeadless and npm run build for app changes. If Chrome is missing locally, verify that suite in CI. Use the auth emulator and mocked HTTP. The local form can contact a real endpoint.

For layout changes check narrow and wide viewports in both languages, keyboard use, error states and clipping. Distinguish emulation from physical device tests. Record failures and skipped cases. For release tooling run bash scripts/test-release.sh without production writes.
