# CLAUDE.md

## Rules for Claude

- **Never use subagents** (the Agent tool, forks, or any delegated agent). Do all exploration, editing, and verification inline in the main session.
- When a task needs the owner to do something in the Firebase console or Firebase CLI, give detailed step-by-step directions (menu paths, button names, what success looks like, search terms for further help) or walk them through it interactively.
- This is a portfolio/demo project, not a commercial product: favor clarity and sound practices over heavy infrastructure.

## Project

Cork is a live corkboard for friends to share cool things: game screenshots, art they made, and other finds. Anyone can view without signing in. Pinning needs a username, password, and invite code (no email, no linked accounts). React 19 + TypeScript (strict) + Vite, backed by Firebase Firestore and Firebase password sign-in, deployed to GitHub Pages by GitHub Actions. It must stay on Firebase's free plan: hitting a limit should freeze the site, never cost money.

## Commands

```bash
npm run dev         # Vite dev server against the real project (needs .env.local)
npm run emulators   # local Firebase Auth + Firestore (needs Java 25+)
npm run dev:local   # Vite dev server against the emulators; touches nothing real
npm run lint        # ESLint
npm run typecheck   # tsc -b (strict)
npm test            # Vitest unit tests (jsdom), run once
npm run test:rules  # firestore.rules tests in the emulator (needs Java 25+)
npm run build       # typecheck + production build into dist/
```

## Layout

- `src/firebase.ts`: Firebase app, Firestore, Auth, emulator switch.
- `src/lib/accounts.ts`: sign up, sign in, and the `Session` the UI follows. Usernames map to `<name>@users.cork.invalid`, which is internal and never shown.
- `src/lib/rememberedMember.ts`: last signed-in member, so the page can show them at once. Display only; Firebase holds the real login.
- `src/lib/pins.ts`: pins, pictures, likes, and reports.
- `src/lib/board.ts`: freeze state and the over-quota check.
- `src/lib/shrinkImage.ts`: re-encodes uploads to at most 300 KB, which also strips EXIF.
- `src/lib/*.ts`: pure, unit-tested logic (`filterAndSort`, `validatePin`, `format`, `device`).
- `src/lib/theme.ts`: the theme list. Colors are custom properties in `src/style.css`; board textures are SVGs in `src/assets/textures/`. A new theme also needs its name in the inline script in `index.html`.
- `src/lib/pinLink.ts`: `#pin=<id>` links. The address bar decides which pin is open at full size.
- `src/lib/examplePins.ts`: built-in pins that fill a quiet board. Never stored in Firestore. Pictures must be public domain or CC0, never AI-generated, and listed in `src/assets/examples/README.md`. Icons come from System UIcons (public domain).
- `src/utils/wordFilter.ts` + `blockedWords.ts`: client-side profanity check. UX only; it isn't enforced by the rules.
- `src/components/`: `Card`, `PinImage`, `PinModal`, `AccountModal`, `AskModal` (confirm and report), `FilterBar`, `HelpModal`, `Modal` (shared accessible dialog shell), `Icon`, `Select` (themed drop-down; use it instead of `<select>`), `ErrorBoundary`.
- `firestore.rules`: the real enforcement. Deploy with `firebase deploy --only firestore:rules`.
- `tests/firestore.rules.test.ts`: tests for the rules.

## Conventions

- Keep components free of direct Firestore and Auth calls; go through `src/lib`.
- Writes use `runTransaction`, not batches: transactions fail when offline or over quota, batches wait forever.
- Creating or removing an uploaded pin must update `pins`, `images`, and `stats/board` together, and creating one also needs `activity` and `members`. The rules reject anything partial.
- Any change to the pin schema must be made in `types.ts`, `validatePin.ts`, `pins.ts`, `firestore.rules`, and the rules tests.
- `invites`, `admins`, and `config/board` are edited by the owner in the Firebase console only.
- Vite `base` is `/Cork/` (GitHub Pages subpath).
