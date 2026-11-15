# Day Labels

Day Labels is a single-page personal time tracker. It represents the current day as a running 24-hour clock and records what you are doing through one active label at a time.

Data is local-first: without an account, all data stays on the current device in `localStorage`. An optional Supabase account can sync the same timeline across devices.

## Features

- **24-hour day clock** — tracks elapsed time since the start of the current day (00:00:00–23:59:59).
- **One active label at a time** — switch labels to record continuous blocks of time; falls back to the built-in *Unaccounted* label.
- **Labels** — create, rename, recolor, archive, and restore labels.
- **Blocks & timeline** — view blocks for a selected day, relabel a block, or split a block to correct history.
- **Totals** — per-label time totals for the selected day.
- **Day navigation** — move across days in the contiguous 24-hour day chain anchored at first launch.
- **Export** — download data as JSON (full persisted state) or CSV (blocks).
- **Theme toggle** — light/dark theme (device-local).
- **Guided tour** — first-run walkthrough with an option to restart it.
- **Optional account & sync** — sign in with email magic link (and Google if enabled) to sync shared state across devices.
  - Shared state includes anchor, labels, blocks, active label, and heartbeat.
  - Device-local state includes theme, session, and tour state.
  - First sign-in to a non-empty account prompts to **Merge** or **Replace** local data.
  - **Device handoff** — sign in another device via QR code or a handoff magic link.

## Concepts

The project uses a specific domain vocabulary (see [`GLOSSARY.md`](GLOSSARY.md)):

- **Day** — a contiguous 24-hour window in a chain starting at the local midnight of first launch (DST can shift local clock boundaries).
- **Label / Active label** — an activity tag; exactly one is active at a time.
- **Block** — a continuous span where one label was active; start/end are fixed once recorded (label can change or block can be split).
- **Gap** — time when no device was running; attributed through the open block.
- **Heartbeat** — last-seen timestamp while a block is open, used across devices.
- **Unaccounted** — built-in fallback label; archived-label time and unaccounted time roll into the unaccounted total.

## Tech stack

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) (build/dev) with `@` alias to `src/`
- [Tailwind CSS v4](https://tailwindcss.com/)
- [Vitest](https://vitest.dev/) + [Testing Library](https://testing-library.com/) (`jsdom`)
- [oxlint](https://oxc.rs/docs/guide/usage/linter.html) for linting
- [Supabase](https://supabase.com/) for optional auth/sync (`uqr` for handoff QR codes, `react-joyride` for the tour)

## Getting started

### Prerequisites

- Node.js and npm

### Install

```bash
npm install
```

### Run locally

```bash
npm run dev
```

The app runs as a local-only tracker unless Supabase environment variables are configured.

### Build

```bash
npm run build
```

### Preview production build

```bash
npm run preview
```

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check (`tsc -b`) and build for production |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run oxlint |
| `npm run typecheck` | Run TypeScript project build/check |
| `npm run test` | Run tests once (Vitest) |
| `npm run test:watch` | Run tests in watch mode |

## Environment variables (optional sync)

Copy [`.env.example`](.env.example) to `.env.local` and fill in values to enable accounts/sync:

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-or-publishable-key>
VITE_SUPABASE_GOOGLE_ENABLED=true
VITE_PUBLIC_APP_URL=https://your-app-url.example
```

Notes:
- Only public/anon keys belong in client env vars — never use a service role key.
- `VITE_PUBLIC_APP_URL` is optional; falls back to `window.location.origin` for handoff links/QR codes.
- If Supabase config is missing, auth/sync adapters fall back to a not-configured/offline runtime.

## Supabase setup

To use optional sync, provision the required tables, RLS policies, and RPC in your Supabase project:

1. Create a Supabase project and configure auth providers (email magic link, and optionally Google).
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL editor.
3. Set the client environment variables above.

Schema includes:
- `account_states` — shared state document per account
- `account_sessions` — coordinated rotated session credentials across devices
- `handoff_tokens` + `consume_handoff_token(...)` — one-time device handoff

## Project structure

```text
src/
  domain/      # Pure logic (no IO): days, labels, blocks, totals, heartbeat, etc.
  data/        # State, persistence, IO, sync/auth/export/runtime composition
  app/         # App shell/composition and app-level integration tests
  components/  # UI components and component tests
  hooks/       # React hooks
  testing/     # Test doubles and Vitest setup

docs/
  adr/         # Architecture decision records
  agents/      # Agent workflow/reference docs

supabase/
  schema.sql   # Supabase schema for optional sync
```

Layering rules (imports point one way): `domain/` has no IO; `data/` may import `domain/`; `app/`, `components/`, and `hooks/` may import `domain/` and `data/`. Tests live beside the code they exercise, with app-level integration tests in `src/app/`.

## Documentation

- [`GLOSSARY.md`](GLOSSARY.md) — domain language and definitions
- [`docs/adr/`](docs/adr/) — architecture decisions (local-first storage, 24-hour day chain, optional accounts/sync, etc.)
- [`AGENTS.md`](AGENTS.md) — repository guidance for coding agents

## License

No license file is included in this repository.
