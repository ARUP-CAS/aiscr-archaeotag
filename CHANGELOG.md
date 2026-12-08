# Changelog

All notable changes to ArchaeoTag are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.0] - unreleased

First public, citable release, archived in Zenodo. It covers the full feature set of the
application running at <https://archaeotag.aiscr.cz>.

### Game and annotation

- Classic round (`/play`): guess the object class of an artefact photo from the AMCR thesaurus,
  then answer short attribute questions; modes _random_, _specialty_ (player's interests) and
  _learn_ (unscored, with the correct answer and sample photos).
- Speed round (`/speed`): as many correct answers as possible in 60 seconds.
- Daily challenge (`/daily`): the same ten photos for everyone each day.
- Leaderboards by accuracy, contribution and speed, globally, by country and by institution.
- Photo detail, favourites, encyclopedia of the thesaurus, player profile with streaks,
  onboarding and tutorial; reporting of problematic photos.
- Photo credit and licence under every photo in all game modes (CC BY 4.0 for the Portable
  Antiquities Scheme); scored modes hide the record title so it cannot reveal the answer.

### Fixed

- Speed rounds were never saved, so the speed leaderboard stayed empty: the round summary query
  failed on every finished speed round. The page now also logs a failed save (#4).
- The photo report popover opened off-screen on narrow phones and was clipped by the photo
  card; it now always stays inside the viewport (#1).

### Platform

- SvelteKit 2 + Svelte 5, Drizzle ORM + PostgreSQL, better-auth (e-mail/password and Google),
  installable PWA, full Czech and English localisation (Paraglide).
- Security hardening: rate-limited login and signup, validated answers, bounded onboarding
  inputs, generic signup errors, self-hosted fonts and a strict Content Security Policy,
  database bound to localhost.
- Idempotent Python importer for the vocabulary, the PAS-to-AMCR mapping and photos.

### Release preparation

- Code licensed under the Apache License 2.0 (previously AGPL-3.0); `NOTICE` and per-file
  licensing in `REUSE.toml` for the font, partner logos and vocabulary data (#7).
- Vocabulary stored as CSV in `data/` with documented source (AMCR API) and CC BY 4.0
  licence; the XLSX working file and the `openpyxl` dependency were removed (#6).
- `SECURITY.md` and `CODEOWNERS` (#8).
- Continuous integration: lint, build and type check, plus REUSE, `CITATION.cff` and
  `.zenodo.json` checks (#13).
- `CITATION.cff`, `.zenodo.json` with the ATRIUM grant, and README sections on citation,
  authors and funding (#10, #12).
- Fixed fresh installs failing on the `uuid` override (#18).

[1.0.0]: https://github.com/ARUP-CAS/aiscr-archaeotag/releases/tag/v1.0.0
