# DashDeck v1.0

A browser-based Geometry Dash collectible card game prototype built with HTML, CSS, JavaScript, and Firebase-ready architecture.

## Included in this build

- Dark neon responsive interface
- Dashboard and collection statistics
- Booster packs with random rarity and finish rolls
- Duplicate conversion to coins
- Permanent level discovery index
- Card finish fusion (three matching material cards)
- Local browser save using `localStorage`
- Firebase modular SDK setup and anonymous authentication hook
- Starter Cloud Function for secure online pack opening
- Firestore security rules

## Important v1.0 scope notes

This is a **playable foundation**, not a public-ready multiplayer economy yet.

- The included level catalog is sample data for UI testing, not an official GDDP import.
- Starter pack odds and coin rewards are the current prototype values.
- Extreme and Demon packs currently use the same sample catalog tier because the real GDDP tier taxonomy still needs to be imported and mapped.
- Marketplace, player-to-player trading, and leaderboards are shown as coming soon. They need additional transactional Cloud Functions before they can safely handle real cards or coins.
- Local demo pack rolls are not secure. Deploy the Cloud Function and import the catalog before enabling a real online economy.
- Verify GDDP data access, update rules, and thumbnail usage rights before publishing.

## Run locally

Because the app uses JavaScript modules, serve it through a local web server rather than opening `index.html` directly.

For example, with Node installed:

```bash
npx serve .
```

Then open the local URL printed in the terminal.

## Connect Firebase

1. Create a Firebase project.
2. Add a Web App in Project settings.
3. Copy the Firebase web configuration into `js/firebase.js`.
4. In Firebase Authentication, enable **Anonymous** sign-in for this prototype.
5. Create a Cloud Firestore database.
6. Install Firebase CLI and sign in:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
```

7. Install the Cloud Function dependencies (this build includes an `initializePlayer` function that provisions the starter account):

```bash
cd functions
npm install
cd ..
```

8. Deploy the function and rules:

```bash
firebase deploy --only functions,firestore:rules
```

9. Import documents into `cardCatalog/{levelId}`. Each document should contain at least:

```json
{
  "name": "Example Level",
  "creator": "Example Creator",
  "gddpTier": "Starter",
  "thumbnailUrl": ""
}
```

The `gddpTier` must match the pack's eligible tier configuration in `functions/index.js`.

## Data and security

Never let the browser decide authoritative balances, pack odds, card ownership, serial numbers, marketplace purchases, or trade outcomes. Those actions must be implemented in trusted Cloud Functions with Firestore transactions. Do not loosen the included Firestore rules to make client writes work.

## Project layout

```text
DashDeck/
├── index.html
├── styles.css
├── firebase.json
├── firestore.rules
├── js/
│   ├── app.js
│   ├── catalog.js
│   └── firebase.js
├── functions/
│   ├── index.js
│   └── package.json
└── data/
```

## Next production milestones

1. Import and validate the current GDDP catalog.
2. Add email/Google account linking so anonymous progress can be retained.
3. Complete server-side duplicate handling, fusion, missions, and achievements.
4. Build marketplace listing/purchase functions and direct trade escrow.
5. Add rate limits, audit logs, abuse prevention, and economy tests.
6. Replace placeholder card art with permitted level thumbnails.
