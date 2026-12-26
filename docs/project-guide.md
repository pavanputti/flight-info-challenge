# Monster project guide

Read the relevant source and tests before relying on this map. Paths below are relative to src/app.

| Area | Start here | Behavior to preserve |
| --- | --- | --- |
| Navigation and access | app.routes.ts, app.component.ts, session.ts | Home is public. Pickup prototypes are localhost-only. Profile, flight and itinerary routes require verified access. |
| Accounts | account.ts, login.ts, sign-in-methods.ts | Link methods through authenticated ownership checks. Display names do not identify accounts. |
| Flight form | flight.ts, flight.html, time-picker.ts, flight-validation.ts | Track the final flight. Arrival date cannot be in the past. Include the traveler in the 1–15 guest range. |
| Import | flight-import.ts, read-confirmation.ts, confirmation.ts | Review extracted values before sending. Allow retry and manual entry. |
| Submission and list | flight.service.ts, itineraries.ts, trip-list.ts, trip-detail.ts | New submissions use the challenge POST. Tabs in the same browser share a guest-specific copy. Edit and delete affect that copy. |
| Appearance | appearance.ts, app.component.html, ../_theme.scss | Light is the default. System follows the device. Explicit preferences persist on this browser across sessions and tabs. Use shared colors for components. |
| Language and help | language.ts, mochi.ts, support-form.ts | Sync English and Spanish across tabs without reloading. Preserve drafts and original guest comments. |
| Pickup demo | transport.ts, demo-pickups.ts, flight-tracking.ts | Use fictional data. Driver and guest views share browser updates. Delays update the pickup time and alerts silently. |

## Decisions and reasons

- The challenge supplies a submission endpoint. Local list edits cannot promise to update resort records.
- Only the last flight is known. A flight delay comes from simulated events. A missed flight requires a guest report because flight status cannot establish who boarded.
- Public demo views let a reviewer see both sides without a staff account. They must stay separate from real itineraries.
- Keep approval in the conversation. GitHub tests each push. The approved release command selects the exact tested build, keeping Firebase credentials on the release machine.

When changing a rule, update its row and append the decision, reason and relevant test or commit. Use git log for the chronological record.

- Use Firebase local persistence so protected links open in new tabs. Scope local flights by verified UID and clear them on sign-out or account switch. See the itinerary storage tests.

- Read the current browser language on storage changes and page restoration so stale events cannot override a newer choice. See language.spec.ts and e2e/guest-tabs.cjs.

## Staff demo

The shared login resolves the Firebase token claim `calaDemoAdmin: true` in session.ts. Only a trusted administrator should issue this demo claim. Never infer it from the email address or a local preference. Keep the demo role isolated from any future production roles. The route guard protects navigation only. The public JSON fixture must contain fictional records exclusively. Any future real records require server-side authorization.

Guest login opens the welcome page at / with Add itinerary linking to /flight. Staff login opens /admin/dashboard. Use src/app/admin/reservations.ts for delivery transitions, desk.ts for simulated changes and admin.ts for dashboard, reservations, partners, reservation history and staff Mochi. Test both roles with e2e/guest-tabs.cjs. The guest POST remains separate from all simulations.
