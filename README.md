# Guest arrivals

Angular application for resort guests to share the last flight of their trip.

## Development

Use Node 22 and run `npm install`, then `npm start`. Open http://localhost:4200.

Run `npm test -- --watch=false --browsers=ChromeHeadless` with Chrome installed.
Run `npm run build` to produce the Firebase Hosting bundle.

Photography by [Antonio Araujo on Unsplash](https://unsplash.com/photos/tropical-resort-with-pool-beside-a-calm-ocean-bVNB68XJwqk).

## Navigation and history

The homepage is public. Firebase protects the profile, arrival form and itinerary list. The language menu switches between English and Spanish in place. The browser retains the selected language.

The challenge endpoint returns a boolean and provides no history API. Only confirmed flights appear in the itinerary list. The list uses session storage scoped to the current user and tab. Sign-out clears it. The list includes comments. Sort by airline, flight number, arrival date or local time. Filter by arrival date and time. Each entry has its own local ID. Editing or deleting an entry only changes the session copy and never sends a duplicate POST. To change information already submitted, contact the resort. The social links share the public homepage only.

## Local authentication

Run `firebase emulators:start --only auth --project demo-cala` in a separate terminal. Create a test account in the Auth emulator or use its Google sign-in flow. Local authentication is emulated, but submitting the form still contacts the challenge API. The automated tests mock those requests.

The read-only itinerary page rotates through ten bilingual city guides in `src/app/destinations.ts`. The flight payload has no destination, so the guide is travel inspiration independent of the flight.
