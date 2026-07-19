# Questions, levels, and decision logic

> Overview of Archaeotag's whole question flow — which questions we ask, in what order, by which
> role and difficulty. Generated from `src/lib/fieldQuestions.ts` and
> `src/routes/play/+page.server.ts`. **Keep this in sync when the code changes.**

---

## 1. One round on a single photo

Each photo is shown to the player in this order:

0. **PRE — attributes before the category (optional, `phase: 'pre'`):** questions we want
   unbiased by seeing the category options. Currently just **`recognizable`** ("Can you tell what
   the artifact is?") — asked **for every role**, independent of tier. The category answer then
   confirms whether the player really recognized it. (Implemented as a generic flag.)

1. **Q1 — Category (always):** "What is in the picture?"
   - 3 options (1 correct + 2 distractors from other categories) + a **"None of the choices fits"** button.
   - We **always know the correct answer** (from the thesaurus / CVAT polygon), so it is stored as
     **automatic gold** (`wasGold = true`) and scored correct/incorrect.
   - Distractors: `NUM_OPTIONS − 1 = 2` random other categories are picked, one random term from each.

2. **Q2…Qn — Follow-up attributes (by role):** after the category, **2 or 3** follow-up questions
   are shown (count depends on role, see §3). The player has already studied the photo, so these go
   quickly. They are ordered easiest-first and each offers a **"Not sure / Don't know"** option.

> **Note:** in **Learn mode** the follow-ups are not shown and answers are not saved — it's just for
> browsing and learning (the correct category + samples are revealed immediately).

### Answer types

| Type       | Options                                       | Note                                                       |
| ---------- | --------------------------------------------- | ---------------------------------------------------------- |
| **binary** | **No** / **Don't know** / **Yes**             | three-point scale; internally `false` / `unknown` / `true` |
| **enum**   | choice from specific options + **Don't know** | options listed in §4                                       |

The `unknown` (Don't know) value **is stored** but **does not count** toward accuracy.

---

## 2. Difficulty tiers

Each follow-up question has a tier based on the expertise required:

| Tier  | Who can answer                   | Character                                                 |
| ----- | -------------------------------- | --------------------------------------------------------- |
| **1** | anyone                           | surface, visual (photo/drawing, scale, labels, fragment…) |
| **2** | basic familiarity with the field | context, viewing angle, main subject                      |
| **3** | domain knowledge                 | extent of damage, recognizability of the artifact         |

---

## 3. Question distribution by role

During onboarding the player picks a role. The role determines **how many** follow-up questions
they get and **with what probability** from each tier (tier weights). The weights are **sampled
independently for each follow-up question** — it's not a fixed order but a probabilistic mix.

| Role           | UI label (CS / EN)         | Follow-ups |  Tier 1   | Tier 2 |  Tier 3  |
| -------------- | -------------------------- | :--------: | :-------: | :----: | :------: |
| `amateur`      | Amatér / Amateur           |     2      | **100 %** |  0 %   |   0 %    |
| `bc_student`   | Student Bc. / BA student   |     2      |   70 %    |  30 %  |   0 %    |
| `ma_student`   | Student Mgr. / MA student  |     2      |   30 %    |  70 %  |   0 %    |
| `phd_student`  | Doktorand / PhD student    |     3      |   15 %    |  35 %  | **50 %** |
| `academic`     | Akademik / Academic        |     3      |   10 %    |  30 %  | **60 %** |
| `professional` | Profesionál / Professional |     3      |   10 %    |  30 %  | **60 %** |

**Rationale:**

- **Amateur** — tier 1 only (cannot assess typology).
- **BA** — mostly tier 1, occasionally basic tier 2 (practice).
- **MA** — mix of tier 1 and tier 2, no expert tier 3.
- **PhD / academic / professional** — 3 questions, tier 3 dominates (damage, recognizability), but
  occasionally an easier one "for fun".

**Sampling (`followUpsForRole`)**: for each of `count` questions a tier is drawn by weight, then a
random unused question from that tier is picked. If a tier has no unused question left, it falls
back to another tier with non-zero weight (preserving the total count). Questions don't repeat
within one photo.

---

## 4. Full question wording (FIELD_META)

Ordered by tier. `key` = internal identifier (don't change it — it's stored in the DB).

### Tier 1 — surface / visual

| key         | Question (CS)                                                    | Question (EN)                                                      | Type   | Options               | Hint                                                                |
| ----------- | ---------------------------------------------------------------- | ------------------------------------------------------------------ | ------ | --------------------- | ------------------------------------------------------------------- |
| `type`      | Je to foto, nebo kresba?                                         | Is it a photo or a drawing?                                        | enum   | 📷 Foto / ✏️ Kresba   | —                                                                   |
| `scale`     | Je na fotce měřítko nebo pravítko?                               | Is there a scale bar or ruler in the photo?                        | binary | No / Don't know / Yes | Anything that lets you estimate size — a scale bar, ruler, or coin. |
| `markup`    | Jsou na fotce ručně dodané popisky, šipky nebo katalogová čísla? | Are there added labels, arrows, or catalogue numbers in the photo? | binary | No / Don't know / Yes | —                                                                   |
| `composite` | Je to složená fotka / tabulka s víc artefakty?                   | Is it a composite image / plate with several artifacts?            | binary | No / Don't know / Yes | —                                                                   |
| `occluded`  | Je artefakt částečně překrytý něčím jiným?                       | Is the artifact partially covered by something else?               | binary | No / Don't know / Yes | —                                                                   |
| `group`     | Je na fotce skupina více artefaktů (ne jen jeden)?               | Does the photo show a group of artifacts (not just one)?           | binary | No / Don't know / Yes | —                                                                   |

### Tier 2 — basic familiarity

| key         | Question (CS)                                    | Question (EN)                                                 | Type   | Options                                                                  | Hint                                                       |
| ----------- | ------------------------------------------------ | ------------------------------------------------------------- | ------ | ------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `truncated` | Je artefakt na okraji fotky (částečně useknutý)? | Is the artifact at the edge of the photo (partially cut off)? | binary | No / Don't know / Yes                                                    | Requires at least a basic grasp of typology.               |
| `fragment`  | Je to úlomek (např. střep), ne celý artefakt?    | Is it a fragment (e.g. a sherd), not a whole artifact?        | binary | No / Don't know / Yes                                                    | Requires knowing what the whole artifact should look like. |
| `context`   | Kde se artefakt nachází?                         | Where is the artifact?                                        | enum   | On a backdrop (isolated) / In find context / In hand / Other             | —                                                          |
| `view`      | Z jakého úhlu je artefakt focen?                 | From what angle is the artifact photographed?                 | enum   | Front / Side / Top or bottom / Profile / From multiple angles / Atypical | —                                                          |
| `iconic`    | Je artefakt hlavním subjektem fotky?             | Is the artifact the main subject of the photo?                | binary | No / Don't know / Yes                                                    | —                                                          |

### Tier 3 — domain knowledge

| key               | Question (CS)                         | Question (EN)                                     | Type   | Options                   | Hint                                                                         |
| ----------------- | ------------------------------------- | ------------------------------------------------- | ------ | ------------------------- | ---------------------------------------------------------------------------- |
| `damage`          | Jak je artefakt poškozen?             | How damaged is the artifact?                      | enum   | Undamaged / Minor / Major | Minor = light corrosion, scratches. Major = heavily corroded, lost contours. |
| `recognizable` ⭐ | Poznáš z fotky, co to je za artefakt? | Can you tell what the artifact is from the photo? | binary | No / Don't know / Yes     | Answer before you see the category options.                                  |

> ⭐ `recognizable` has `phase: 'pre'` — asked **before the category** for every role (outside the
> role-based sampling). All other questions are `phase: 'post'` (default) and sampled by role (§3).

### Enum option values (internal `value` → label CS / EN)

| Question  | value               | CS                     | EN                       |
| --------- | ------------------- | ---------------------- | ------------------------ |
| `type`    | `photo` / `drawing` | 📷 Foto / ✏️ Kresba    | 📷 Photo / ✏️ Drawing    |
| `context` | `background`        | Na pozadí (samostatně) | On a backdrop (isolated) |
| `context` | `in-situ`           | V nálezovém kontextu   | In find context          |
| `context` | `hand`              | V ruce                 | In hand                  |
| `context` | `other`             | Jinak                  | Other                    |
| `view`    | `front`             | Zepředu                | Front                    |
| `view`    | `side`              | Z boku                 | Side                     |
| `view`    | `top-bottom`        | Shora nebo zdola       | Top or bottom            |
| `view`    | `profile`           | Profil                 | Profile                  |
| `view`    | `multiple`          | Z více úhlů            | From multiple angles     |
| `view`    | `atypical`          | Atypicky               | Atypical                 |
| `damage`  | `none`              | Nepoškozen             | Undamaged                |
| `damage`  | `minor`             | Drobně                 | Minor                    |
| `damage`  | `major`             | Výrazně                | Major                    |

---

## 5. Categories / thesaurus (Q1)

Terms and categories come from the **AIS CR** thesaurus (imported into the `photo_category` table).
Each term has bilingual names: `termCs` / `termEn`, `categoryCs` / `categoryEn`. The UI shows the
variant for the active locale.

- **Random mode** — photos across all categories.
- **Specialty mode** — preferentially from the categories of interest picked at onboarding
  (`interestsCategories`); if none match, falls back to random.
- **Learn mode** — no scoring, allows repeats, reveals the correct category + samples immediately.

The encyclopedia (`/encyclopedia`) exposes the whole thesaurus for browsing and learning.

---

## 6. Answer storage (append-only)

Each answer is a separate row in the `answer` table: `userId`, `photoId`, `field` (`category` or a
FIELD_META key), `value`, `isCorrect` (category only), `wasGold`, `confidence`, `distractors`,
`durationMs`, `createdAt`.

The data is an **append-only log** — we don't store aggregates, so when a formula/score changes we
can recompute everything retroactively and trace who answered what (answer history on the profile,
the ability to discard answers from a dubious account).
