---
name: frontend-development
description: Implement approved Cala Angular UI changes, including responsive layouts, validation, navigation and accessible interactions.
---

Check approval in AGENTS.md and the current task. Locate the routed component in src/app/app.routes.ts. Compare sibling templates and styles before adding abstractions. Use the existing language helper for both languages. Preserve entered data when switching language.

Trace the effects of each action through component, service and storage. Keep original guest comments intact. Check add and edit entry points separately. Avoid changing the challenge payload or introducing a second request for a single submission.

Test the smallest useful interaction first. For UI work compare the reference on phone and desktop, including long labels, zoom, keyboard focus and error recovery. Update docs/project-guide.md when a durable rule changes.
