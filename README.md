# Guest arrivals

Angular application for resort guests to share the last flight of their trip.

## Development

Use Node 22 and run `npm install`, then `npm start`. Open http://localhost:4200.

Run `npm run test:jest` to check Cancel navigation and unsaved edits in jsdom.
Run `npm test -- --watch=false --browsers=ChromeHeadless` with Chrome installed.
Run `npm run build` to produce the Firebase Hosting bundle.

Photography by [Antonio Araujo on Unsplash](https://unsplash.com/photos/tropical-resort-with-pool-beside-a-calm-ocean-bVNB68XJwqk).

## Navigation and history

The homepage is public. Firebase protects the profile, arrival form and itinerary list. The language menu switches between English and Spanish in place. The browser retains the selected language.

The challenge endpoint returns a boolean and provides no history API. Only confirmed flights appear in the itinerary list. The list uses session storage scoped to the current user and tab. Sign-out clears it. The list includes comments. Sort by airline, flight number, arrival date or local time. Each entry has its own local ID. Editing or deleting an entry only changes the session copy and never sends a duplicate POST. To change information already submitted, contact the resort. The social links share the public homepage only.

## Local authentication

Run `firebase emulators:start --only auth --project demo-cala` in a separate terminal. Create a test account in the Auth emulator or use its Google sign-in flow. Local authentication is emulated, but submitting the form still contacts the challenge API. The automated tests mock those requests.

The read-only itinerary page rotates through ten bilingual city guides in `src/app/destinations.ts`. The flight payload has no destination, so the guide is travel inspiration independent of the flight.

### Mochi

Mochi is a bilingual, menu-driven assistant. Flight lookups run in the current signed-in tab. The most recent flight is the last one added, independent of table sorting. No chat text or itinerary data goes to an AI service. The support form validates sample contact details and previews the confirmation. It does not store or send requests. Guests can follow the contact link for resort support. The optional rating stays in the current conversation and is cleared when the chat closes.

### Importing a flight

On Add itinerary, choose or drop a single PDF, DOCX, TXT, JPG, PNG or WebP file up to 10 MB. The reader runs locally and processes the first three PDF pages. Image recognition loads English and Spanish language files from the same site on demand. Cala sends only the reviewed form fields when the guest confirms. The attachment and raw text stay in the browser.

For a quick check, save the following as a text file or take a screenshot of it.

```text
Flight DL 204
Departure January 20, 2030 9:12 PM
Arrival January 21, 2030 12:05 AM
Guests: 2
```

Expect Delta Air Lines, DL 204, January 21 at 00:05, and two guests. The reader uses common airline codes and English or Spanish labels. For connecting trips, use a screenshot of the final leg. Review every field, especially ambiguous dates, times and passenger counts. Enter manually restores the fields from before the import.

### Comment translation

After typing a comment, choose English to Spanish (default) or Spanish to English. Translate uses the browser's Translator API when available. The first translation may require downloading a language pack. If automatic translation is unavailable, guests can type their own translation. The guest must check the inclusion box before Cala appends a labeled translation to the original in the single comments field. Editing the original clears the preview.

Run `npm run test:jest` for parsing and translation tests. The Chrome suite exercises document reading with synthetic fixtures.
