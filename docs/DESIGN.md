# ArchaeoTag — game design and architecture

This document summarizes **what ArchaeoTag is, why it exists, and how it should work**. It covers the vision, data sources, game mechanics, trust model, technical stack, and roadmap. It is a living document — update it whenever significant changes occur.

---

## 1. Vision and context

**Problem.** The Institute of Archaeology (and other institutions) has roughly **1 million artifact photos** in its archive. The team annotates them in CVAT, but cannot keep up — and on top of that wants to expand the number of annotated categories beyond what CVAT lets a single person enter.

**Solution.** ArchaeoTag is a **web game** in which users (students, academics, amateurs) guess attributes of artifact photos. The game is gamified (leaderboard, favorites, daily challenges planned), teaches archaeology along the way, and collects high-quality crowdsourced annotations.

**Target platform.** Mobile-first, **installable as a PWA** (Add to Home Screen). Casual play on public transit, between lectures, in the dorm. The same code runs on desktop.

**Language.** CZ and EN (Paraglide ready, full localization arrives with Milestone 4).

**Hosting.** Own server + own domain (HTTPS via Let's Encrypt).

---

## 2. Data sources

### 2.1 Controlled vocabulary / thesaurus (`data/*.csv`)

The vocabulary is stored as CSV files in `data/` (source, licence CC BY 4.0 and file description in
[`data/README.md`](../data/README.md)). They are an export of two sheets of the former working
spreadsheet `docs/vocab_predmet_druh.xlsx` (removed from the repository in December 2026, see git history):

| Sheet                             | Contents                                                                 | Use in ArchaeoTag                                                                   |
| --------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| **`main`** → `vocab_terms.csv`    | AMCR thesaurus — 207 terms in a 2-level tree (`category_cs` → `term_cs`) | **This is what is shown to players** as options for the question "What do you see?" |
| `pas2amcr` → `vocab_pas2amcr.csv` | Mapping of PAS labels (the folder name on disk) to AMCR terms            | **Internal** — translation between the disk structure and the thesaurus             |
| `lovec2amcr`, `amcr2pas`          | Cross-vocabulary mappings                                                | Not used, not exported                                                              |
| `cvat`, `fails`, `skos`           | Operational records / failed annotations                                 | Not used, not exported                                                              |

**Filter on `pas2amcr`:** we use only rows where `mappingRelation ∈ {skos:exactMatch, skos:closeMatch, skos:broadMatch}` **and** `validated = true`.

**Manual mappings** (missing from `pas2amcr`, stored in `data/vocab_pas_manual.csv`):

- `dagger → dagger`
- `stirrup → stirrup`
- `axehead → axe`

### 2.2 Photos (`$IMAGES_ROOT/`)

Structure: `images/<pas_folder_slug>/<filename>.jpg`

- **50 PAS folders** (47 from auto-mapping + 3 manual), after removing the unmapped ones (14 deleted: `ampulla`, `coin_hoard`, `unidentified_object`, …)
- **Cap of 2000 photos per AMCR term** (random sampling, seed=42) — to balance the distribution
- **57,821 photos total, 2 GB**
- **38 AMCR terms with photos** out of the 207 in the thesaurus
- **14 populated AMCR categories** (`součást oděvu`, `ozdoba`, `nástroj jemný`, `militaria`, …)

The path to the root folder is in `.env` as `IMAGES_ROOT`.

### 2.3 Key insight: category = free gold

**We know the category of every photo** from the name of the PAS folder. When we ask the player "What do you see?" and give them 5 options from the thesaurus, **we know the correct answer immediately**. This lets us:

1. Solve the **cold-start reliability** problem — from the very first session we know how reliable the player is
2. Filter **further questions** — if they miss the category, the other questions about that photo lose their meaning
3. Teach the player for free — if they miss, we show the correct answer + educational content

---

## 3. Annotation schema (`docs/imagetag_schema.json`)

14 fields we want to know about a photo. Split by difficulty:

| Field            | Values                                         | Difficulty                             | Whom to show it to                    |
| ---------------- | ---------------------------------------------- | -------------------------------------- | ------------------------------------- |
| `type`           | photo / drawing                                | trivial                                | everyone                              |
| `scale`          | bool                                           | trivial                                | everyone                              |
| `colorReference` | bool                                           | trivial                                | everyone                              |
| `markup`         | bool                                           | trivial                                | everyone                              |
| `composite`      | bool                                           | trivial                                | everyone                              |
| `truncated`      | bool                                           | easy                                   | everyone (after a short explanation)  |
| `occluded`       | bool                                           | easy                                   | everyone                              |
| `group`          | bool                                           | easy                                   | everyone                              |
| `fragment`       | bool                                           | easy                                   | everyone                              |
| `context`        | background / in-situ / hand / other            | easy–medium                            | everyone                              |
| `view`           | front / side / top-bottom / profile / atypical | medium                                 | student+                              |
| `iconic`         | bool (subjective)                              | medium                                 | everyone, but we measure the variance |
| `damage`         | none / minor / major                           | medium–higher                          | ideally student+                      |
| `recognizable`   | bool, context-dependent                        | higher (requires knowing the category) | student/expert                        |

**Implemented (M1–M2):** category-identification (from the thesaurus, not from the schema), `type`.
**Next (M3):** `scale` (with a confidence slider).

---

## 4. The atomic unit of the game

**`(photo, ONE question) → answer`** — not `(photo, all 14 fields)`.

> Asking the player to "rate the photo completely" = 14 clicks = frustration. Instead: one turn = 3–8 seconds.

### 4.1 Mini-batch — 2-3 atomic questions on the same photo

Once the player has the photo in view, it would be a waste to ask them only once. A **mini-batch** poses 2–3 questions about the same photo, **from easiest to hardest**, always with an "I'm not sure / I don't know" option:

1. **Q1 — Category** (always gold, 5 options from the thesaurus + "I don't know this category")
   - Reveal with educational content and 3 examples of that category
2. **Q2 — Trivial attribute** (e.g. photo/drawing) — no gold, stored for later aggregation
3. **Q3 — A field based on the player's skill** (M3+): newcomers get another trivial one, experts get fields like `damage`, `view`, `recognizable`

**Skip / "don't know" is always penalty-free.**

### 4.2 Confidence slider for boolean questions

For boolean questions (M3+) we do not use binary buttons but a **5-point scale**:

`Definitely no | Probably no | Don't know | Probably yes | Definitely yes`

- Psychologically more comforting (the player doesn't have to lie "yes" when they aren't sure)
- Dramatically more information per answer — someone who hits "definitely" gets a higher skill score than someone who hits "probably"
- "Don't know" doesn't count toward the weights, but it is a signal that the photo is hard

For enum questions (4+ options): just a choice among the options + a "don't know" button.

---

## 5. Game loop

```
┌─────────────┐
│   /signup   │  email+password or Google
│   /login    │
└──────┬──────┘
       │ (new account without a profile)
       v
┌──────────────┐
│ /onboarding  │  institution, role, categories and periods of interest
└──────┬───────┘
       │ (profile.onboardedAt = now)
       v
┌─────────────────┐
│        /        │  ←──┐  Mini-batch:
│   game screen   │    │   1. What do you see?  → reveal + edu
│                 │────┘   2. Photo/drawing?
│                 │        (3. Skill-based attribute — M3)
└─────────┬───────┘
          │
   bottom nav: /me  /leaderboard  /favorites
```

### 5.1 Routes (M1+M2)

| Route                  | Purpose                                                 |
| ---------------------- | ------------------------------------------------------- |
| `/`                    | Game (mini-batch)                                       |
| `/login`, `/signup`    | Authentication                                          |
| `/onboarding`          | Profile — required after first login                    |
| `/me`                  | My statistics + answers                                 |
| `/leaderboard`         | Top players                                             |
| `/favorites`           | Favorite photos                                         |
| `/api/photos/[id]/raw` | Serving binaries (auth-protected, cache 1 year)         |
| `/api/auth/*`          | Better-auth endpoints (incl. the Google OAuth callback) |
| `/demo/*`              | Stock demo from `sv create` (kept as a reference)       |

### 5.2 Route guard (`hooks.server.ts`)

1. Not logged in + `pathname ∉ publicPrefixes` → `/login`
2. Logged in without `profile.onboardedAt` + `pathname ≠ /onboarding` → `/onboarding`
3. API endpoints handle auth themselves (return 401, not an HTML redirect)

`publicPrefixes = ['/login', '/signup', '/api', '/demo']`.

### 5.3 Anti-duplication

The player does not see a photo they have already answered Q1 for (`field='category'`). Implemented via `notInArray` in the selection.

### 5.4 Prefetch of the next photo

`user_profile.next_photo_id` reserves the next photo already at the moment the current one is loaded. After `invalidateAll`, the player deterministically gets the same photo whose image has meanwhile been preloaded into the browser cache. The reveal panel + Q2 = the window during which we download the next photo.

---

## 6. Trust model (per-user × per-field reliability)

> **Plan for M3+**, already captured at the data level in the `answer` table.

### 6.1 Principles

- **Not a single overall score**, but a matrix `(user_id, field) → reliability`. One person is good at pottery, another at metal.
- **Prior based on role**: professor `Beta(8,2)`, PhD candidate `Beta(7,3)`, MA `Beta(6,4)`, BC `Beta(5,5)`, amateur `Beta(3,7)`
- **Admin verification** (`user_profile.is_verified`): raises the prior
- **Update via gold items**: every category question (gold) refines the score
- **Update via agreement with the consensus**: once a non-gold field converges, we retroactively add the signal (weaker than gold, but there is a lot of it)
- **Detection of dishonest clicking**: median response time, click patterns, IP throttling

### 6.2 Reliability feeds into

- **Weighted voting when converging the posterior** of non-gold fields
- **The leaderboard** (accuracy, not just the number of answers)
- **Per-user XP levels per category** ("Pottery Master lvl 12")
- **The allocator** — we give experts contested photos (escalation queue)

### 6.3 Auditability

- **The `answer` table is an append-only log**, never overwritten
- All derived data (reliability, posteriors, leaderboards) are **rematerialized tables** — recomputable at any time
- **The admin can exclude a specific user's answers** (fraud, bot) and recompute
- A change in the formula does not lose any data

---

## 7. Photo allocator

### 7.1 M1+M2 (current state)

- `ORDER BY random()` over the unseen photos (anti-duplication)
- Filter: `is_excluded = false`
- Acceptable up to 100k photos; beyond that it requires optimization

### 7.2 M3+ proposal

For each unconverged `(photo, field)` pair we maintain a priority:

```
score(photo, field, user) =
    H(posterior)                        # uncertainty — VOI (value of information)
  + α · interest_match(user, photo)     # boost by interest
  + β · skill_match(user, field)        # is it worth asking them?
  + γ · age_in_queue                    # anti-starvation
  - ∞ · already_answered(user, photo, field)
```

**Escalation queue:** if `(photo, field)` is still ~50/50 after 5 answers → queue for higher-level players.

---

## 8. Stopping rule (M3+)

Per field, not per photo:

- **Always a minimum of 3 answers**
- **Convergence:** weighted posterior of the winning category > 0.95 → `status = converged`
- **Cap of 30 answers:** even without consensus, we do not continue — flag as `contested`, manual review team
- **Disagreement boost:** posterior split 40/60 and `n ≥ 8` → escalation queue

On average = 5–8 answers for a typical photo, 15–25 for a borderline one, 30 for a truly contested one.

---

## 9. Game modes

### 9.1 Implemented (M1+M2)

- **Random** (default): mix according to the allocator

### 9.2 Planned

| Mode                     | Description                                                              | For whom                      |
| ------------------------ | ------------------------------------------------------------------------ | ----------------------------- |
| **Your specialty**       | only the fields/categories where the player has high skill               | experts                       |
| **Tutor — I'm learning** | gold items with an explanation after each answer                         | newcomers                     |
| **Speed round 60s**      | how many you can hit in a minute, trivial fields only                    | short sessions, leaderboard   |
| **Hard mode**            | only contested photos (escalation queue)                                 | advanced players, high points |
| **Daily challenge**      | 10 photos selected by the team, the same for everyone, daily leaderboard | community                     |
| **Duel**                 | 2 players online, the same 10 photos, who hits the consensus more often  | gamification                  |
| **Collector**            | a long-term quest ("50 photos of Roman pottery")                         | long-term motivation          |

### 9.3 Educational section (M4)

- **Encyclopedia** — browsing the thesaurus: category → sample photos + an expert description
- **Atlas of my specialization** — preferred periods: timeline + maps of find sites (later)

---

## 10. Engagement & gamification

### 10.1 Implemented

- **Leaderboard** (`/leaderboard`) — top 50 by correct answers
- **Statistics** (`/me`) — total, accuracy per category, last 20 answers
- **Favorites** (`/favorites`) — saved photos for later viewing

### 10.2 Planned

- **XP and levels per field/topic** — "Pottery Master lvl 12", "Hallstatt Specialist lvl 7"
- **Per-institution leaderboard** (Charles University vs. Masaryk University vs. University of West Bohemia — motivation for students)
- **Streaks** (5 days in a row = bonus)
- **Daily tasks** (e.g. "answer 20 photos from the Bronze Age")
- **"You changed the truth"** notification when your answer pushed the posterior past the convergence threshold
- **Post-answer edu** — a short fact about the artifact's category ("Hallstatt brooches with a wire bow were made in…")

---

## 11. Onboarding

After the first login (`onboardedAt IS NULL`):

1. **Role** — Bachelor / Master student / PhD candidate / Academic / Professional / Amateur
2. **Institution** — choose from a prepared list (10 institutions) or free text
3. **Interests (optional)**:
   - Artifact categories (chips from the thesaurus where at least one photo exists)
   - Periods (Paleolithic, Neolithic, Eneolithic, Bronze Age, Hallstatt, La Tène, Roman, Early Medieval, High Medieval, Modern era)

Submit → `onboardedAt = now`. The player can then enter `/`.

**Qualification round** (M3+): after onboarding, 15–25 gold questions with reveal, skill calibration, no gating into the first session but with a requirement for entry into the leaderboard.

---

## 12. Security and privacy

- **For logged-in users only** — all routes + APIs except login/signup are behind auth
- **Better-auth** (cookie session, email verification ready)
- **Google OAuth** via better-auth (`/api/auth/callback/google`)
- **Sanitization of the photo path** in `/api/photos/[id]/raw` — `path.resolve` verifies that the target is inside `IMAGES_ROOT`
- **Admin team** (`user_profile.is_admin`) — verifying people, gold curation, escalation review
- **`is_verified` flag** — admin marks known experts, raising their weight in the posteriors
- **Audit log** — the `answer` table is append-only, we always know who answered what and when
- **Email from `.env`** is not synced (no outbound mail in M1, we plan verification in M3+)

---

## 13. Technical stack

| Layer                | Choice                                                                   |
| -------------------- | ------------------------------------------------------------------------ |
| **Runtime**          | Bun                                                                      |
| **Framework**        | SvelteKit (Svelte 5, runes)                                              |
| **CSS**              | Tailwind v4 + forms + typography plugins                                 |
| **DB**               | Postgres (locally via Docker Compose, port **5437**)                     |
| **ORM**              | Drizzle (`drizzle-orm` + `drizzle-kit`)                                  |
| **Auth**             | better-auth (1.4.x) — email/password + Google OAuth                      |
| **PWA**              | `@vite-pwa/sveltekit`, manifest + service worker + CacheFirst for photos |
| **i18n**             | `@inlang/paraglide-js` (CZ/EN scaffolded, full translations in M4)       |
| **Linting**          | Prettier + ESLint + prettier-plugin-svelte                               |
| **Type check**       | `svelte-check`                                                           |
| **Image processing** | Python (psycopg, Pillow) — importer + PWA icons                          |

### 13.1 Project structure

```
archaeotag/
├── compose.yaml                 # postgres on port 5437
├── drizzle.config.ts
├── data/                        # vocabulary CSV (CC BY 4.0), see data/README.md
│   ├── vocab_terms.csv          # AMCR thesaurus (207 terms)
│   ├── vocab_pas2amcr.csv       # PAS label → AMCR term mapping
│   └── vocab_pas_manual.csv     # manual PAS folder mappings
├── docs/
│   ├── DESIGN.md                # this document
│   └── imagetag_schema.json     # 14 fields for annotation
├── scripts/
│   └── import.py                # vocabulary CSV + photos → DB (idempotent)
├── src/
│   ├── app.d.ts                 # App.Locals: user, session, profile
│   ├── app.html                 # meta viewport, PWA tags, theme color
│   ├── hooks.server.ts          # route guard (auth + onboarding redirect)
│   ├── lib/server/
│   │   ├── auth.ts              # better-auth config
│   │   └── db/
│   │       ├── index.ts         # drizzle client
│   │       ├── schema.ts        # all tables
│   │       └── auth.schema.ts   # better-auth generated
│   ├── lib/paraglide/           # i18n compiled outputs (gitignored)
│   ├── lib/assets/              # favicon, icons
│   └── routes/
│       ├── +layout.svelte       # bottom nav (mobile)
│       ├── +layout.server.ts    # data for the nav (user, onboarded, isAdmin)
│       ├── +page.svelte         # MAIN GAME
│       ├── +page.server.ts      # load + answer/toggleFavorite/signOut actions
│       ├── api/photos/[id]/raw/+server.ts
│       ├── login/, signup/, onboarding/
│       ├── me/, leaderboard/, favorites/
│       └── demo/                # untouched from sv create
├── static/
│   ├── favicon.png
│   └── icons/                   # 192, 512, 512-maskable, apple-touch
├── .env, .env.example
├── vite.config.ts               # PWA plugin, port 5179
└── package.json
```

### 13.2 Conventions

- **Port 5179** locally (not the default 5173 — it collides with another project)
- **`bun run dev`** runs everything including Paraglide compilation
- **`bun run check`** = `svelte-kit sync && svelte-check` (must be 0 errors)
- **`bun run db:push`** with `--force` (caution: dev only)
- **`python3 scripts/import.py`** is idempotent — safe to run at any time

---

## 14. DB schema

### 14.1 Tables (Drizzle definitions in `src/lib/server/db/schema.ts`)

| Table                                              | PK                  | Purpose                                                                                                         |
| -------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `user` (better-auth)                               | text                | authentication, email, name                                                                                     |
| `session`, `account`, `verification` (better-auth) | text                | session storage                                                                                                 |
| `user_profile`                                     | user_id (text)      | role, institution, interests, `is_admin`, `is_verified`, `next_photo_id` (prefetch reservation), `onboarded_at` |
| `institution`                                      | serial              | prepared institutions                                                                                           |
| `photo_category`                                   | text (HES-…)        | AMCR thesaurus — 207 terms                                                                                      |
| `pas_folder_mapping`                               | text (slug)         | PAS folder → AMCR category                                                                                      |
| `photo`                                            | serial              | individual photo, `relative_path`, `pas_folder`, `category_id`, `is_excluded`                                   |
| `answer`                                           | bigserial           | **append-only log**, all answers from all users to all fields                                                   |
| `favorite`                                         | (user_id, photo_id) | favorite photos                                                                                                 |

### 14.2 Planned tables

| Table                             | Purpose                                                                                                 | Milestone |
| --------------------------------- | ------------------------------------------------------------------------------------------------------- | --------- |
| `user_field_skill`                | rematerialized: per (user, field) → mean, variance, n_gold, n_total                                     | M3        |
| `field_posterior`                 | rematerialized: per (photo, field) → distribution, n_answers, status (pending/converged/contested/gold) | M3        |
| `question_batch`                  | log of mini-batches: which questions were asked in what order                                           | M3        |
| `achievement`, `user_achievement` | static badges + per-user earning                                                                        | M4        |
| `leaderboard_snapshot`            | weekly leaderboard snapshots for history                                                                | M4        |

### 14.3 `answer` table — schema

```sql
CREATE TABLE answer (
  id              bigserial PRIMARY KEY,
  user_id         text NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  photo_id        integer NOT NULL REFERENCES photo(id),
  field           text NOT NULL,            -- 'category' | 'type' | 'scale' | ...
  value           text NOT NULL,            -- category_id | 'photo' | 'true' | 'unknown' | ...
  is_correct      boolean,                  -- null if was_gold=false
  was_gold        boolean NOT NULL DEFAULT false,
  confidence      smallint,                 -- 0..4 for Likert, null for choice
  duration_ms     integer,
  distractors     text[],                   -- which options were shown (replay/analysis)
  created_at      timestamp DEFAULT now() NOT NULL
);
```

Indexes: `(user_id)`, `(photo_id, field)`, `(user_id, field)`.

---

## 15. Roadmap

### ✅ Milestone 1 — Minimal playable

- DB schema (institution, user_profile, photo_category, pas_folder_mapping, photo, answer, favorite)
- Python importer (thesaurus + 57,821 photos)
- Photo serving endpoint with path sanitization
- PWA scaffolding (manifest, SW, icons)
- Onboarding flow
- Game: 1 photo + "What do you see?" + 5 options + reveal
- Statistics + leaderboard + favorites (placeholder)
- Bottom mobile nav

### ✅ Milestone 2 — Mini-batch + UX

- Mini-batch Q1 (category) + Q2 (type)
- Generic `answer` action accepting a `field` parameter
- Favorite toggle with optimistic UI
- Prefetch of the next photo (`next_photo_id` reservation)
- Preload of 3 sample images during the reveal

### 🚧 Milestone 3 — Confidence + detail + reliability

- 3rd question of the mini-batch (`scale` with a 5-point confidence scale)
- Photo detail `/photo/[id]` — my + community answers
- Materialized `user_field_skill` (per-user × per-field reliability) — recompute after every answer
- Materialized `field_posterior` (weighted voting) for non-gold fields
- Tutorial / qualification round

### 📋 Milestone 4 — Modes and community

- Game modes: Your specialty, Speed round, Hard mode, Daily challenge
- Per-institution leaderboard + streaks + daily tasks
- Encyclopedia of categories (browsing the thesaurus with examples)
- Full i18n CZ/EN
- Admin panel (user verification, gold curation, escalation review)

### 📋 Milestone 5 — More fields + smart allocation

- Fields `damage`, `view`, `recognizable`, `context`, `iconic`, …
- Active learning allocator (priority queue with VOI)
- Escalation queue for contested photos
- Push notifications (Android Chrome — iOS from 16.4+)
- Duels (2 players online)

### 📋 Milestone 6+

- Atlas of specialization (timeline + maps of find sites)
- Cross-institutional competitions
- Export of annotated datasets for AI training
- API for the scientific community

---

## 16. Open questions / parking lot

- **Distractor strategy** for categories with a single term (`platidlo`/coin, `nádoba`/vessel, …) — we pick distractors from the whole thesaurus, not only from the 38 terms with photos. Open calibration: how many from a related category vs. unrelated?
- **Cap of 5000** on some PAS folders — comes from an earlier sampling on the server. We can add more photos if needed.
- **Email verification** — better-auth supports it, but we need outbound mail (SMTP). Disabled for now; we'll enable it in M3.
- **Push notifications on iOS** — possible from 16.4+, but only if the app is added to the home screen. Strategically: enable in M5, but design independently of them.
- **Measurable impact on annotation quality** — how to compare ArchaeoTag annotations with the team's CVAT annotations? Plan: after M3, take 100 photos annotated by both and compute Cohen's kappa.
