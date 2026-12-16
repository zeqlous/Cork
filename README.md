# Cork: Real-Time Community Board

[![CI / Deploy](https://github.com/zeqlous/Cork/actions/workflows/deploy.yml/badge.svg)](https://github.com/zeqlous/Cork/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A real-time bulletin board where anyone can pin item listings as flippable polaroids. New posts appear live for every visitor. It's built with React 19, strict TypeScript, and Firebase.

**Live demo:** https://zeqlous.github.io/Cork/

![Cork board in the Cyber Polaroid theme](public/screenshot.png)

## Features

- **Real-time sync.** Listings stream in via a Firestore snapshot listener. A new post shows at the top immediately, using a locally estimated server timestamp, and everyone else sees it a moment later.
- **Search, filter, and sort.** Search runs instantly in the browser across title, description, and seller. A filter bar narrows by price range, listings with a photo, or only your own listings. Listings can be sorted by newest, oldest, name, or price in either direction.
- **Pagination.** The board loads the newest 24 listings, and "Load more" brings in the next 24, so reads stay bounded as the board grows.
- **Your posts, your control.** Each visitor gets an anonymous identity, and posts made from your browser show a *Remove* button.
- **Abuse protection.** Server-side security rules check every write, and each visitor can post at most once every 30 seconds. See [Security model](#security-model).
- **Friendly posting form.** The price field shows the formatted amount as you type, up to $999,999,999.99, and pasting an image link shows a thumbnail so you can check it works before posting.
- **Three themes.** Vintage Darkroom (the default, lit by a faint red safelight), Cyber Polaroid, and Classic Metallic. Your choice is remembered and applied before first paint, so the page doesn't flash.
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
- **Creating a listing requires signing in.** Every visitor is signed in silently and anonymously the first time they post. The document must contain exactly the expected fields with the right types and lengths. The price must be between $0 and $999,999,999.99, the image must be `https://` or null, the timestamp must equal the server time, and `ownerId` must match the caller.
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
- **Search, filters, and sort:** every sort mode, price bounds, photo and "my listings" filters, pending posts, and immutability.
- **Validation:** trimming, price bounds, URL scheme handling, and profanity in every field.
- **Document normalization:** legacy string prices and malformed documents.
- **`PostModal`:** dialog accessibility, field errors, input masking, the live price preview, image link previews, a successful submit, the rate-limit message, and Escape to close.

## Build output

From `npm run build` (Vite 8):

| Chunk | Gzipped |
|---|---|
| App code + styles | ~20 kB |
| React vendor | ~68 kB |
| Firebase (Firestore + Auth) | ~167 kB |

The Firebase chunk is split out so it stays cached between deploys. Auth is set up with `initializeAuth` rather than `getAuth`, which leaves the unused popup and redirect sign-in code out of the bundle.

## Known limitations and scaling up

Cork is a demo, sized for a handful of friendly visitors. Here's what would change if it had to serve something like 100,000 users:

- **Posting limits.** The 30-second rate limit stops bursts, but not one person posting all day. A real board would cap posts per account per day, or make browsing free and posting paid or verified.
- **Real accounts.** Anonymous identities live in one browser, and clearing site data loses them. Sign-in with email or Google would let people manage their listings from any device and make bans meaningful.
- **Reporting and moderation.** A "Report" button that writes to a moderation queue, plus admin tools to hide posts and block users.
- **Server-side content filtering.** The word filter runs in the browser and can be bypassed. At scale, text and images would be checked in a Cloud Function (or a moderation API) before a post becomes visible.
- **Images.** Listings link to images hosted elsewhere, which can break or change. Uploads to Cloud Storage, with size limits and image moderation, would fix both.
- **Search.** Search and filters run over the loaded posts only. A large board would need server-side queries and composite indexes, or a search service such as Algolia or Typesense.
- **Translation.** Listings appear in whatever language they were written in. Automatic translation would help a multilingual audience.
- **Cost.** "Load more" re-reads the visible page each time. Cursor-based pages and caching would reduce Firestore reads at high traffic.

## License

[MIT](LICENSE)
