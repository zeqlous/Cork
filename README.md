# Cork: Real-Time Community Board

[![CI / Deploy](https://github.com/zeqlous/Cork/actions/workflows/deploy.yml/badge.svg)](https://github.com/zeqlous/Cork/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A real-time bulletin board where anyone can pin item listings as flippable polaroids. New posts appear live for every visitor. It's built with React 19, strict TypeScript, and Firebase.

**Live demo:** https://zeqlous.github.io/Cork/

![Cork board in the Cyber Polaroid theme](public/screenshot.png)

## Features

- **Real-time sync.** Listings stream in via a Firestore snapshot listener. A new post shows at the top immediately, using a locally estimated server timestamp, and everyone else sees it a moment later.
- **Search and sort.** Search runs instantly in the browser across title, description, and seller. Listings can be sorted by newest, oldest, name, or price in either direction.
- **Pagination.** The board loads the newest 24 listings, and "Load more" brings in the next 24, so reads stay bounded as the board grows.
- **Your posts, your control.** Each visitor gets an anonymous identity, and posts made from your browser show a *Remove* button.
- **Abuse protection.** Server-side security rules check every write, and each visitor can post at most once every 30 seconds. See [Security model](#security-model).
- **Three themes.** Classic Metallic, Cyber Polaroid, and Vintage Darkroom. Your choice is remembered and applied before first paint, so the page doesn't flash.
- **Accessible.** Modals close with Escape, trap focus, and return it afterwards. Form errors are announced to screen readers, focus rings show for keyboard users, cards flip with the keyboard, and animation is reduced when the OS asks for it.
- **Polished states.** Skeleton loaders, empty and no-results messages, a retryable error banner, and an error boundary as a last resort.

## Tech stack

| Layer | Choice |
|---|---|
| UI | React 19, TypeScript (strict, `noUncheckedIndexedAccess`) |
| Styling | Hand-written CSS with custom-property theming (Grid, Flexbox, 3D transforms) |
| Data | Firebase Firestore (realtime listener) and Firebase Anonymous Auth |
| Security | Firestore security rules (`firestore.rules`) |
| Build | Vite 8 (Rolldown), with vendor and Firebase split into long-cached chunks |
| Testing | Vitest, Testing Library, jsdom |
| CI/CD | GitHub Actions runs lint, tests, typecheck, and build on every push and PR, then deploys `main` to GitHub Pages |

## Architecture

```
src/
├── firebase.ts            Firebase init + ensureSignedIn() (lazy anonymous sign-in)
├── lib/
│   ├── posts.ts           All Firestore access: subscribe, create (batched), delete, normalize
│   ├── filterAndSort.ts   Pure search/sort logic
│   ├── validatePost.ts    Form validation (mirrors firestore.rules limits)
│   ├── format.ts          Price/date/URL formatting
│   └── theme.ts           Theme persistence
├── utils/wordFilter.ts    Client-side profanity check (UX only)
└── components/            Card, Modal (shared a11y shell), PostModal, HelpModal, ErrorBoundary
```

- **Components never call Firestore directly.** Everything goes through `lib/posts.ts`, and that module is the only place mocked in tests.
- **Reads are realtime and bounded.** `subscribeToPosts(count)` listens to `orderBy(timestamp desc) limit(count)`. "Load more" re-subscribes with a larger limit, which keeps every loaded post live (new posts and removals) through a single listener.
- **Old data keeps working.** Older documents stored price as a string (`"$15.00"`) and have no owner. `normalizePost` converts every document into a well-typed `Post`, so the UI never handles raw Firestore data.
- **Images are proxied** through [images.weserv.nl](https://images.weserv.nl), which resizes them to 500 px WebP. If the proxy fails, the card falls back to the original URL, then to a placeholder.

## Security model

Firebase web config values are public by design, since they ship in the JS bundle. Access is controlled by [`firestore.rules`](firestore.rules):

- **Anyone can read** listings.
- **Creating a listing requires signing in.** Every visitor is signed in silently and anonymously the first time they post. The document must contain exactly the expected fields with the right types and lengths. The price must be between $0 and $1,000,000, the image must be `https://` or null, the timestamp must equal the server time, and `ownerId` must match the caller.
- **The rate limit is enforced on the server.** Each post must be written in the same batch as `users/{uid}.lastPostAt = request.time`, and the rules reject it if the previous post was less than 30 seconds ago.
- **Listings can't be edited,** and only their owner can delete them.
- The profanity filter and form validation run in the browser purely for fast feedback. They can be bypassed, which is why the rules exist.

There's no rendering of user HTML. All user text goes through React's default escaping.

## Local setup

**Prerequisites:** Node.js 20+ and a Firebase project.

```bash
git clone https://github.com/zeqlous/Cork.git
cd Cork
npm install
cp .env.example .env.local   # then fill in your Firebase web config
npm run dev
```

### Firebase project setup (one-time)

1. **Create a web app.** In the [Firebase console](https://console.firebase.google.com/), open your project and go to **Project settings** (the gear icon) → **General** → **Your apps** → **Add app** → **Web**. Copy the config values into `.env.local`.
2. **Create Firestore.** Go to **Build** → **Firestore Database** → **Create database**.
3. **Enable Anonymous sign-in.** Go to **Build** → **Authentication** → **Get started** (if shown) → **Sign-in method** → **Anonymous** → **Enable** → **Save**.
4. **Deploy the security rules.** Install the Firebase CLI first.
   ```bash
   npm install -g firebase-tools
   firebase login
   cp .firebaserc.example .firebaserc   # then set your project ID
   firebase deploy --only firestore:rules
   ```
   Alternatively, paste the contents of `firestore.rules` into **Firestore Database** → **Rules** in the console and click **Publish**.
5. **For deployment,** add the six `VITE_FIREBASE_*` values as repository secrets under **Settings** → **Secrets and variables** → **Actions**, and set **Settings** → **Pages** → **Source** to **GitHub Actions**.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm test` | Run the Vitest suite once (`npm run test:watch` to watch) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Strict TypeScript check |
| `npm run build` | Typecheck and production build into `dist/` |

## Tests

Unit and component tests cover the logic most likely to regress:

- **Profanity filter:** leetspeak, symbols, multi-word phrases, and false-positive guards such as "Scunthorpe", "Bosch", and "jerry can".
- **Search and sort:** every sort mode, pending posts, and immutability.
- **Validation:** trimming, price bounds, URL scheme handling, and profanity in every field.
- **Document normalization:** legacy string prices and malformed documents.
- **`PostModal`:** dialog accessibility, field errors, input masking, a successful submit, the rate-limit message, and Escape to close.

## Build output

From `npm run build` (Vite 8):

| Chunk | Gzipped |
|---|---|
| App code + styles | ~18 kB |
| React vendor | ~68 kB |
| Firebase (Firestore + Auth) | ~167 kB |

The Firebase chunk is split out so it stays cached between deploys. Auth is set up with `initializeAuth` rather than `getAuth`, which leaves the unused popup and redirect sign-in code out of the bundle.

## License

[MIT](LICENSE)
