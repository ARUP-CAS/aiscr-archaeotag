# Archaeotag

A mobile-first web game for crowdsourced annotation of archaeological artifact photos, built
with the Institute of Archaeology of the Czech Academy of Sciences (Brno & Prague) within the
**AIS CR** (Archaeological Information System of the Czech Republic).

Players guess what an artifact is and answer quick attribute questions; their answers become
high-quality annotations for research and machine learning. The app is installable as a PWA and
fully localized in **English and Czech**.

Live: <https://archaeotag.aiscr.cz>

## Tech stack

- **SvelteKit 2 + Svelte 5** (runes), TypeScript, Tailwind CSS
- **Better-auth** (email/password + Google OAuth), cookie sessions
- **Drizzle ORM + PostgreSQL**
- **Paraglide JS** (`@inlang/paraglide-js`) for i18n (en/cs)
- **@vite-pwa/sveltekit** for the installable PWA
- **adapter-node**, deployed behind Caddy on a GCP VM; photos in a GCS bucket

## Getting started

Prerequisites: [Bun](https://bun.sh), Docker (for local Postgres).

```sh
bun install
cp .env.example .env        # then fill in the values (see below)
bun run db:start            # local Postgres via docker compose (port 5437)
bun run db:push             # apply the Drizzle schema
bun run dev                 # http://localhost:5179
```

### Environment

See `.env.example`. Key variables:

- `DATABASE_URL` — Postgres connection string
- `ORIGIN` — app origin (e.g. `http://localhost:5179` in dev)
- `BETTER_AUTH_SECRET` — `openssl rand -hex 32`
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — optional, for Google sign-in
- `IMAGES_ROOT` — local path to the artifact images (dev), or
- `GCS_BUCKET` / `GCS_PREFIX` — GCS-backed photo storage (production)

## Scripts

| Command             | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `bun run dev`       | Start the dev server (port 5179)                    |
| `bun run build`     | Production build (also compiles Paraglide messages) |
| `bun run preview`   | Preview the production build                        |
| `bun run check`     | `svelte-kit sync` + `svelte-check` (type check)     |
| `bun run lint`      | Prettier check + ESLint                             |
| `bun run format`    | Prettier write                                      |
| `bun run db:push`   | Push the Drizzle schema to the DB                   |
| `bun run db:studio` | Drizzle Studio                                      |

> Note: Paraglide compiles messages into `src/lib/paraglide/` during the Vite build, so after
> editing `messages/*.json` run `bun run build` (not just `bun run check`).

## Internationalization

UI strings live in `messages/en.json` + `messages/cs.json` (keyed `<area>_<name>`). Use
`import * as m from '$lib/paraglide/messages'` and call `m.key()`. DB-backed vocabulary (artifact
terms, categories) is localized server-side via `$lib/locale.ts`; the legal pages (`/privacy`,
`/terms`) are intentionally Czech-only. New visitors are detected by browser language with an
English fallback; the choice is stored in a cookie and on the user profile.

## Documentation

- [`docs/DESIGN.md`](docs/DESIGN.md) — vision, data sources, game mechanics, trust model, stack, roadmap
- [`docs/questions-and-levels.md`](docs/questions-and-levels.md) — the question flow, tiers, role-based difficulty, and full question wording
- [`docs/imagetag_schema.json`](docs/imagetag_schema.json) — JSON Schema for the artifact annotation attributes

## Data import

One-off / idempotent scripts (Python) under `scripts/`:

- `import.py` — import the vocabulary (CSV in [`data/`](data/README.md)) + photos; needs only `psycopg`
- `import_institutions.py` — sync institutions from the AIS CR OAI-PMH endpoint
- `exclude_placeholder_images.py` — exclude PAS placeholder images by content hash

## License

- **Code** — [Apache License 2.0](LICENSE) (SPDX: `Apache-2.0`). See [NOTICE](NOTICE).
- **Artifact photos & vocabulary data** — not covered by the code license. They are
  distributed under their own Creative Commons terms per source (see `src/lib/license.ts`):
  Portable Antiquities Scheme (PAS) images under **CC BY 4.0**, and AMCR / AIS CR images
  under **CC BY-NC 4.0**. Attribution is rendered in-app for each photo.

Third-party material in this repository is not covered by the code license:

- **Inter** font in `static/fonts/` — © The Inter Project Authors, SIL Open Font License 1.1 (`OFL-1.1`).
- **Logos and emblems** in `static/` (AIS CR, ATRIUM, MAIA, Institute of Archaeology of the CAS
  in Brno and Prague, Czech Academy of Sciences, EU emblem) — trademarks or official marks of
  their owners, all rights reserved.
- **Vocabulary data** in `data/` (AMCR thesaurus and PAS mapping) — CC BY 4.0 (`CC-BY-4.0`),
  source documented in [`data/README.md`](data/README.md).

Per-file licensing follows the [REUSE](https://reuse.software/) specification: see
[`REUSE.toml`](REUSE.toml) and the license texts in [`LICENSES/`](LICENSES).
