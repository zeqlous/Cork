# Cork: a shared wall for cool things

[![CI / Deploy](https://github.com/zeqlous/Cork/actions/workflows/deploy.yml/badge.svg)](https://github.com/zeqlous/Cork/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A live corkboard where friends pin game screenshots, art they made, and other things worth seeing. Anyone can look around. Pinning takes a username, a password, and an invite code. There is no email, no phone number, and no linked account.

**Live demo:** https://zeqlous.github.io/Cork/

![The Cork wall with example pins, in the Corkboard theme](public/screenshot.png)

## Features

- **Open to view.** Visitors browse, search, filter, open pictures full size, and share links without signing in. No account is created for them.
- **Upload, paste, or link.** Drop in a file, paste a screenshot, or use a link. Uploads are shrunk in the browser to 300 KB or less, which also strips hidden data such as photo location.
- **Live.** New pins, likes, and removals show up for everyone without a refresh.
- **Credit built in.** Every pin says whether it's the member's own work, or who made it.
- **Likes and reports.** One like per member per pin. Reports go only to the site owner.
- **Freezes itself.** The board stops taking pins when it is full, and stays viewable. See [Freezing](#freezing).
- **Six themes.** Corkboard, Green Felt, Linen, Vintage Darkroom, Cyber Pegboard, and Classic Metallic. Each is a board material with its own paper and pins, applied before first paint.
- **Stays signed in.** Reloading or reopening the browser keeps you signed in until you sign out, so sign out on shared computers.
- **Shareable pins.** Every pin has its own link that opens it full size, even if it is too old to be loaded on the board yet.
- **Example pins.** A quiet board is topped up to sixteen pins with labeled examples. Each real pin replaces one, and nothing is written to the database.
- **Accessible.** Dialogs trap and restore focus, cards and drop-downs work from the keyboard, errors are announced, and motion is reduced when the OS asks for it.

## Tech stack

| Layer | Choice |
|---|---|
| UI | React 19, TypeScript (strict) |
| Styling | Hand-written CSS with custom-property theming |
| Data and accounts | Firebase Firestore and Firebase password sign-in, on the free plan |
| Security | Firestore security rules, tested in the emulator |
| Fonts | Bricolage Grotesque and Figtree, served from the site itself |
| Build | Vite 8 |
| Testing | Vitest, Testing Library, Firebase rules-unit-testing |
| CI/CD | GitHub Actions, deploying `main` to GitHub Pages |

## How it works

| Collection | Holds | Who can read it |
|---|---|---|
| `pins` | Title, caption, category, credit, username, like count | Everyone |
| `images` | Uploaded pictures, one per pin, loaded as cards scroll into view | Everyone |
| `likes` | One document per member per pin | The member who liked |
| `members` | Username, invite code used, last pin time | That member |
| `reports` | Reports about pins | The site owner |
| `activity` | Who pinned what, when, time zone, device type | Firebase console only |
| `invites`, `admins`, `config` | Set by the site owner in the console | See `firestore.rules` |

- **Usernames without email.** Firebase's password sign-in needs an email address, so each username is stored as `name@users.cork.invalid`. The `.invalid` ending is reserved and can never receive mail.
- **Pictures in Firestore.** Firebase's file storage needs a paid plan. Pictures small enough for a Firestore document avoid that, and browsers cache them to save quota.
- **Pin links** look like `/Cork/#pin=<id>`. The address bar decides which pin is open, so Back closes it and no server routing is needed.
- **Signing in** is remembered by Firebase. The page also remembers the last username, so it can show you as signed in before the database answers. That is display only: the rules check every write.
- **Linked pictures** load only through the [images.weserv.nl](https://images.weserv.nl) proxy, so the sites hosting them never see visitors' IP addresses.

## Security and privacy

Firebase web config values are public by design. Access is controlled by [`firestore.rules`](firestore.rules), which enforces:

- Joining needs a valid invite code, and the name on a pin must match the signed-in account.
- Pins have exactly the expected fields, types, and lengths. Pictures must be WebP or JPEG, up to 300 KB.
- One pin per member every 30 seconds, and one like per member per pin.
- Pins can't be edited. Only their owner or the site owner can remove them.
- Every pin is saved together with its activity entry, or not at all.

**What is recorded:** username, and for each pin the time, time zone, and device type (such as "Windows"). Time zone and device come from the browser, so they can be faked. Cork doesn't record IP addresses. The help dialog tells members all of this.

The profanity filter runs in the browser for quick feedback and can be bypassed.

## Freezing

- **Full:** at 2,500 uploaded pictures (about 750 MB of the free 1 GB) new pins stop. Removing pins reopens the board.
- **By hand:** set `frozen` to `true` in `config/board`. Everything becomes read-only except removing pins.
- **Free allowance used up:** Firebase stops answering until the limit resets, and visitors see "Cork is frozen for now". With no billing account attached there is nothing to charge, so **keep the project on the Spark (free) plan**.

## Local setup

Needs Node.js 22+ and Java 25+ (for the Firebase emulators).

```bash
git clone https://github.com/zeqlous/Cork.git
cd Cork
npm install
npm run emulators   # in one terminal
npm run dev:local   # in another
```

This uses local emulators only. To create an account you need an invite code in the emulator:

```bash
curl -X PATCH -H "Authorization: Bearer owner" -H "Content-Type: application/json" -d '{"fields":{}}' \
  "http://127.0.0.1:8080/v1/projects/demo-cork/databases/(default)/documents/invites/friends-2026"
```

To run against a real project instead, copy `.env.example` to `.env.local`, fill it in, and use `npm run dev`.

## Firebase setup (one time)

In the [Firebase console](https://console.firebase.google.com/):

1. **Web app.** **Project settings** (gear icon) → **General** → **Your apps** → **Add app** → **Web**. Copy the config into `.env.local`.
2. **Firestore.** **Build** → **Firestore Database** → **Create database**.
3. **Password sign-in.** **Build** → **Authentication** → **Sign-in method** → **Email/Password** → turn on the first switch only (not "Email link") → **Save**.
4. **Rules.** **Firestore Database** → **Rules**, paste in `firestore.rules`, **Publish**. Or run `firebase deploy --only firestore:rules`.
5. **Invite code.** **Firestore Database** → **Data** → **Start collection** → collection ID `invites`. For **Document ID**, type the code itself: lowercase letters, numbers, and dashes, 4 to 40 characters. Pick something hard to guess. Add any field, such as `note`, and save. Delete the document to retire the code.
6. **Make yourself the site owner.** Create your account on the site, then copy its **User UID** from **Authentication** → **Users**. In Firestore, start a collection called `admins` with that UID as the document ID and any field. Reload the site and the back of every card, apart from the examples, has a **Remove** button.
7. **Deployment.** Add the six `VITE_FIREBASE_*` values as repository secrets under **Settings** → **Secrets and variables** → **Actions**, and set **Settings** → **Pages** → **Source** to **GitHub Actions**.

Merging to `main` deploys the site but not the rules. If `firestore.rules` changed, repeat step 4.

Remove pins on the site rather than in the console, so the picture is deleted and the upload counter stays right.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server against the project in `.env.local` |
| `npm run emulators` | Local Firebase Auth and Firestore |
| `npm run dev:local` | Dev server against the emulators |
| `npm test` | Unit and component tests |
| `npm run test:rules` | Security rules tests in the emulator |
| `npm run lint` / `npm run typecheck` | ESLint / strict TypeScript check |
| `npm run build` | Typecheck and production build into `dist/` |

## Known limits

- **Lost passwords can't be reset,** because there is no email to send a link to.
- **Moderation is by hand.** Nothing checks pictures automatically.
- **Animated GIFs become stills** when uploaded.
- **Search and filters** cover the pins loaded so far, not the whole wall.

## License

[MIT](LICENSE) for the code. The example pictures and the site icon's pushpin are [public domain or CC0](src/assets/examples/README.md). The other icons are from [System UIcons](https://github.com/CoreyGinnivan/system-uicons) (public domain), and the fonts are under the SIL Open Font License.
