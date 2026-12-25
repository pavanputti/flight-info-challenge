# Monster Guest Arrivals

[Open Monster](https://cala-guest-arrivals.web.app/) · [Sign in](https://cala-guest-arrivals.web.app/login) · [Build and test results](https://github.com/pavanputti/flight-info-challenge/actions)

Monster lets resort guests share the last flight of their trip. Guests can enter the details themselves or import a confirmation, check the arrival information, and send it to the resort. The app uses Angular 19, TypeScript, Firebase Authentication, and Firebase Hosting.

## Try Monster with your own account

Open [Sign in](https://cala-guest-arrivals.web.app/login) and choose **Continue with Google**. Firebase creates your Monster account the first time you sign in. No shared credentials are required.

You can also [create an account](https://cala-guest-arrivals.web.app/signup) with your email and a password of at least eight characters. Open the verification link in your inbox, return to the Monster tab, and select **I’ve verified my email**. If the message hasn’t arrived, check spam or request another link after one minute. Returning guests can [reset their password](https://cala-guest-arrivals.web.app/forgot-password).

Under **Profile → View profile**, you can edit your display name or add a second sign-in method. Choose **Connect Google** or **Set password** and confirm your existing sign-in. Select the Google account matching the email shown. The Google chooser can offer other accounts. Linked methods share a Firebase user ID, even when the display names differ.

When adding an itinerary, select an airline and enter 1–4 digits with an optional final letter, such as `204A`. For example, choosing Delta Air Lines and entering `204` submits `DL 204`. Pasting `DL 204` also works. If the code differs, check the airline before submitting. For **Other airline**, enter the full flight number manually.

## Admin demo

Sign in through the same page with the privately supplied demo account. The admin dashboard uses 24 fictional reservations across three resorts in [dummy.json](public/dummy.json). Real guest submissions never enter this dataset.

1. Select **Delivery failed** and open MR-3103. Choose **Retry delivery** and check the new event in **Activity Log**.
2. Ask Mochi who needs a reminder. Open MR-3102 and select **Send reminder**. The reservation still needs flight details.
3. Open **Resort Partners** to review each resort's totals and filtered records. **Reset demo** restores the original examples.

All actions are simulations. No reminders or resort requests leave the browser. Demo changes sync across tabs in the same browser profile and reset each day at midnight in Cancún. The 48-hour filter includes overlapping arrival dates when a flight time is missing. The login uses a Firebase demo claim. The public fixture must never contain real guest information.

## Appearance

Monster opens in **Light** on first use. Select the sun or moon beside the language menu. **System** follows your device as it changes. **Light** and **Dark** override it. Monster remembers your choice in this browser across tabs and sign-ins. Switching appearance keeps your form entries intact.

## Desktop and mobile views

These screenshots use the Firebase Auth emulator and fictional reservations. Select any image for a larger view.

| Desktop | Mobile |
| --- | --- |
| [<img src="docs/screenshots/monster-guest-1366.png" width="580" alt="Guest flight form at 1366 pixels">](docs/screenshots/monster-guest-1366.png) | [<img src="docs/screenshots/monster-guest-390.png" width="170" alt="Guest flight form at 390 pixels">](docs/screenshots/monster-guest-390.png) |
| [<img src="docs/screenshots/monster-dashboard-1366.png" width="580" alt="Admin dashboard at 1366 pixels">](docs/screenshots/monster-dashboard-1366.png) | [<img src="docs/screenshots/monster-dashboard-390.png" width="170" alt="Admin dashboard at 390 pixels">](docs/screenshots/monster-dashboard-390.png) |
| [<img src="docs/screenshots/monster-reservations-1366.png" width="580" alt="Reservations by resort at 1366 pixels">](docs/screenshots/monster-reservations-1366.png) | [<img src="docs/screenshots/monster-reservations-390.png" width="170" alt="Reservations by resort at 390 pixels">](docs/screenshots/monster-reservations-390.png) |
| [<img src="docs/screenshots/monster-activity-es-1366.png" width="580" alt="Activity log in Spanish at 1366 pixels">](docs/screenshots/monster-activity-es-1366.png) | [<img src="docs/screenshots/monster-activity-es-390.png" width="170" alt="Activity log in Spanish at 390 pixels">](docs/screenshots/monster-activity-es-390.png) |

## Try the guest experience

1. Open [Add itinerary](https://cala-guest-arrivals.web.app/flight) in a signed-out browser. Monster redirects you to sign-in.
2. Choose **Continue with Google** or sign in with a verified email and password. After sign-in, the flight form opens directly.
3. Enter the flight manually or try the sample below. Use the date and local time at the arrival airport. The guest count includes you and ranges from 1 to 15.
4. Review the details. **Clear form** resets the draft. **Cancel** returns home.

**Submitting sends a real request to the challenge endpoint, even when running locally.** You can try the import, validation, and time picker without submitting. Use fictional details for a test submission.

After a successful submission, Monster shows a receipt with the local arrival time in AM/PM format. Choose **View itineraries** to see the confirmed flight or **Add itinerary** to start another.

## Try an overnight flight

Save this example as `flight.txt` or take a screenshot. Drop it onto the form or use **Choose file**.

```text
Delta DL 204
Departure: Jan 20, 2030 9:12 PM
Arrival: Jan 21, 2030 12:05 AM
Guests: 2
```

The form should show **Delta Air Lines**, **DL 204**, **January 21, 2030**, **12:05 AM**, and **2 guests**. The dates differ by one day, so this example checks whether the app picks the arrival date. The same case is covered in [the confirmation reader tests](jest/confirmation.test.ts).

Monster accepts one PDF, DOCX, TXT, JPG/JPEG, PNG, or WebP file up to 10 MB. It reads up to three PDF pages. For connecting flights, use the final flight segment. If a detail is missing or incorrect, edit the field, try another file, or choose **Enter manually** to restore the previous entries.

## Design decisions

- **Review before sending.** [Document processing](src/app/read-confirmation.ts) runs in the browser. Image recognition loads English and Spanish language data on demand. The attachment and raw text stay on the device. Only the reviewed flight fields are sent on submission.
- **Local arrival time.** The clock opens a [compact picker](src/app/time-picker.ts) with hour, minute, and AM/PM controls. **Done** applies the selection. **Cancel** or Escape discards it. Guests can also type directly. The app preserves the entered time without converting it to the device's time zone. The past-date check uses the device's calendar date because the form has no airport or time zone field.
- **Validation and recovery.** Guests can choose **Other airline** for a carrier outside the list. Names such as `9 Air` and `Jet2` are valid. Numbers alone are rejected. Field messages explain corrections, and an error summary links to invalid fields on submission.
- **Language and accessibility.** English and Spanish are available throughout the interface. Changing language updates open Monster tabs in the same browser profile without reloading. Form drafts and guest comments keep their original text. The app includes keyboard navigation, visible focus indicators, a skip link, and a pause control for the homepage video.

## Submission and history

[FlightService](src/app/flight.service.ts) sends a JSON POST to [flightInfoChallenge](https://us-central1-crm-sdk.cloudfunctions.net/flightInfoChallenge) with the required `candidate` and `token` headers. A sample request body is shown below.

```json
{
  "airline": "Delta Air Lines",
  "flightNumber": "DL 204",
  "arrivalDate": "2030-01-21",
  "arrivalTime": "00:05",
  "numOfGuests": 2,
  "comments": "We will be traveling with a stroller."
}
```

The service trims surrounding whitespace, uppercases the flight number, and omits blank comments. The form blocks duplicate clicks while a request is pending. Only a response of `true` produces a receipt. A rejection, network error, or 20-second timeout leaves the entries available for review. Monster does not automatically retry because a timeout can leave delivery uncertain.

**Edits and deletions affect your browser copy only.** The challenge API provides a submission endpoint without history, update, or delete operations. [Itineraries](src/app/itineraries.ts) stores confirmed flights in `localStorage` by verified user ID. Sign-in and confirmed flights persist across tabs and browser restarts. Sign out on shared devices to clear your list and end access across tabs. Guests should contact the resort to change an already submitted arrival.

The list sorts by airline, flight number, arrival date, or arrival time. Open a flight to see its details. The accompanying [city guides](src/app/destinations.ts) rotate through ten destinations for inspiration because the payload has no destination field.

### Mochi

Mochi is a bilingual, menu-driven assistant. It can find the most recently added flight or look up flights by airline, flight number, or arrival date in the current browser. No chat content goes to an AI service. The support form demonstrates validation and confirmation without sending or storing a support request. Ratings clear when the chat closes.

## Run locally

Use Node.js 22, npm, and the Firebase CLI. From the repository root, install the locked dependencies and start the Authentication emulator.

```sh
npm ci
firebase emulators:start --only auth --project demo-cala
```

In a second terminal, start Angular.

```sh
npm start
```

Open [localhost:4200](http://localhost:4200) and choose **Continue with Google** to use the emulator's test identity flow. [Session configuration](src/app/session.ts) connects localhost and 127.0.0.1 to the emulator on port 9099. The hosted app loads its configuration from Firebase Hosting. For email signup and password resets, open the links printed in the emulator terminal. The emulator covers authentication only.

## Test and build

| Command | Coverage |
| --- | --- |
| `npm run test:jest` | Registration, verification, provider linking, flight validation, confirmation parsing, support form, and Cancel navigation |
| `npm test -- --watch=false --browsers=ChromeHeadless` | Browser interactions, routing, uploads, responsive layouts, accessibility checks, and mocked submissions. Requires Chrome. |
| `npm run build` | Production build in `dist/flight-info-challenge/browser` |

GitHub Actions runs both test suites and the build on pushes and pull requests. It then checks the local pickup prototype and [tests guest and staff journeys](e2e/guest-tabs.cjs) with the Firebase Auth emulator and captures desktop and mobile views. Automated submission tests mock the challenge endpoint.

## Deploy

After explicit approval to publish, use the [release guide](docs/release.md) to deploy the tested main commit.

[Hosting configuration](firebase.json) rewrites application routes to `index.html` so direct links and refreshes work. [Route guards](src/app/app.routes.ts) require a verified email for the form, itineraries, and profile. The challenge headers are visible in the browser bundle. A production backend should verify the user's Firebase ID token and enforce access to each guest's records.

## Media

The homepage video was adapted from [a beach drone clip posted by EVO on Pinterest](https://www.pinterest.com/pin/986710599613688485/). The login page uses the supplied poolside photo. The original coastal photo, `cala.jpg`, is by [Antonio Araujo on Unsplash](https://unsplash.com/photos/tropical-resort-with-pool-beside-a-calm-ocean-bVNB68XJwqk).

## Developing a feature

Start with [AGENTS.md](AGENTS.md) for the approval process, [the project guide](docs/project-guide.md) for business rules and [the release guide](docs/release.md) for publishing the tested GitHub build. Assistants without automatic discovery can read the [feature delivery instructions](.agents/skills/feature-delivery/SKILL.md) directly.
