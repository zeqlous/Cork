# CLAUDE.md

## Rules for Claude

- **Never use subagents** (the Agent tool, forks, or any delegated agent). Do all exploration, editing, and verification inline in the main session.
- When a task needs the owner to do something in the Firebase console or Firebase CLI, give detailed step-by-step directions (menu paths, button names, what success looks like, search terms for further help) or walk them through it interactively.
- This is a portfolio/demo project, not a commercial product: favor clarity and sound practices over heavy infrastructure.

## Project

Cork is a real-time bulletin board for item listings. React 19 + TypeScript (strict) + Vite, backed by Firebase Firestore and Firebase Anonymous Auth, deployed to GitHub Pages by GitHub Actions.

## Commands

```bash
npm run dev        # Vite dev server (needs .env.local, see .env.example)
npm run lint       # ESLint
npm run typecheck  # tsc -b (strict)
npm test           # Vitest (jsdom), run once
npm run build      # typecheck + production build into dist/
```

## Layout

- `src/firebase.ts`: Firebase app, Firestore, Auth, and `ensureSignedIn()` (lazy anonymous sign-in).
- `src/lib/posts.ts`: all Firestore access (`subscribeToPosts`, `createPost`, `deletePost`, `normalizePost`).
- `src/lib/*.ts`: pure, unit-tested logic (`filterAndSort`, `validatePost`, `format`).
- `src/utils/wordFilter.ts` + `blockedWords.ts`: client-side profanity check. This only improves UX; `firestore.rules` is the real enforcement.
- `src/components/`: `Card`, `Modal` (shared accessible dialog shell), `PostModal`, `HelpModal`, `ErrorBoundary`.
- `firestore.rules`: schema validation, owner-only delete, per-user post rate limit. Deploy with `firebase deploy --only firestore:rules`.
- `.github/workflows/deploy.yml`: lint, typecheck, test, and build on every push/PR; deploys to Pages from `main` only.

## Conventions

- Keep components free of direct Firestore calls; go through `src/lib/posts.ts`.
- Price is stored as a number. Legacy docs have strings like `"$15.00"`, and `normalizePost` handles both.
- Any change to the item schema must be made in three places: `types.ts`, `validatePost.ts`, and `firestore.rules`.
- Vite `base` is `/Cork/` (GitHub Pages subpath).
