#!/usr/bin/env python3
"""
Idempotentní importer:
  1) heslář (photo_category) z listu `main`
  2) pas_folder_mapping z listu `pas2amcr` (filter exact/close/broadMatch + validated=true)
     + 3 ruční mappingy: dagger, stirrup, axehead→axe
  3) photo z disku — iteruje IMAGES_ROOT/<pas_folder>/<file>
  4) přepočítá photo_category.has_photos
  5) seed institutions

Spustí se ze SvelteKit projektu:  python3 scripts/import.py
"""
import os
import re
import sys
from pathlib import Path

# .env loader (jednoduchý, ne magie)
def load_env(p: Path):
    if not p.exists():
        return
    for line in p.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        v = v.strip().strip('"').strip("'")
        os.environ.setdefault(k.strip(), v)

ROOT = Path(__file__).resolve().parent.parent
load_env(ROOT / ".env")

import openpyxl
import psycopg

XLSX = ROOT / "docs" / "vocab_ predmet_druh.xlsx"
DB_URL = os.environ["DATABASE_URL"]
IMAGES_ROOT = Path(os.environ["IMAGES_ROOT"])

VALID_RELS = {"skos:exactMatch", "skos:closeMatch", "skos:broadMatch"}
MANUAL_MAPPINGS = [
    # folder_slug, pas_label, amcr_term_en
    ("dagger", "Dagger", "dagger"),
    ("stirrup", "Stirrup", "stirrup"),
    ("axehead", "Axehead", "axe"),
]

INSTITUTIONS = [
    # (name, short_name, country)
    ("Archeologický ústav AV ČR, Praha", "ARÚP", "CZ"),
    ("Archeologický ústav AV ČR, Brno", "ARÚB", "CZ"),
    ("Univerzita Karlova — Filozofická fakulta", "FF UK", "CZ"),
    ("Masarykova univerzita — Filozofická fakulta", "FF MU", "CZ"),
    ("Západočeská univerzita v Plzni — FF", "ZČU", "CZ"),
    ("Univerzita Hradec Králové — FF", "UHK", "CZ"),
    ("Univerzita Jana Evangelisty Purkyně", "UJEP", "CZ"),
    ("Národní muzeum", "NM", "CZ"),
    ("Moravské zemské muzeum", "MZM", "CZ"),
    ("Nezávislý / amatér", None, "CZ"),
]


def slug(s: str) -> str:
    s = s.lower().strip()
    s = re.sub(r"\([^)]*\)", "", s)
    s = re.sub(r"[^a-z0-9]+", "_", s)
    return s.strip("_")


def read_xlsx():
    wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)

    # === main ===
    main = wb["main"]
    mrows = list(main.iter_rows(values_only=True))
    mhdr = mrows[1]
    mc = {n: i for i, n in enumerate(mhdr)}
    main_rows = []
    for r in mrows[2:]:
        if not r or not r[mc["id"]] or not r[mc["term_en"]]:
            continue
        main_rows.append({
            "id": r[mc["id"]],
            "cvat_id": int(r[mc["cvat_id"]]) if r[mc["cvat_id"]] is not None else None,
            "category_cs": r[mc["category_cs"]],
            "term_cs": r[mc["term_cs"]],
            "category_en": r[mc["category_en"]],
            "term_en": r[mc["term_en"]],
            "display_order": int(r[mc["order"]]) if r[mc["order"]] is not None else None,
        })

    # term_en → category_id (HES-…)
    termen_to_id = {r["term_en"]: r["id"] for r in main_rows}

    # === pas2amcr (filtered) ===
    pas = wb["pas2amcr"]
    prows = list(pas.iter_rows(values_only=True))
    phdr = prows[0]
    pc = {n: i for i, n in enumerate(phdr)}
    mappings = []  # (folder_slug, pas_label, amcr_category_id, source, relation)
    for r in prows[1:]:
        if not r or not r[pc["label"]]:
            continue
        if r[pc["mappingRelation"]] not in VALID_RELS:
            continue
        if r[pc["validated"]] is not True:
            continue
        target = r[pc["target"]]
        if not target or target not in termen_to_id:
            continue
        mappings.append((
            slug(r[pc["label"]]),
            r[pc["label"]],
            termen_to_id[target],
            "pas2amcr",
            r[pc["mappingRelation"]],
        ))

    # manual
    for folder_slug, pas_label, target in MANUAL_MAPPINGS:
        if target not in termen_to_id:
            print(f"!! manual mapping cíl '{target}' není v main.term_en — přeskočeno")
            continue
        mappings.append((folder_slug, pas_label, termen_to_id[target], "manual", None))

    return main_rows, mappings


def main():
    print(f"DB:           {DB_URL}")
    print(f"IMAGES_ROOT:  {IMAGES_ROOT}")
    print(f"XLSX:         {XLSX}")
    print()

    main_rows, mappings = read_xlsx()
    print(f"Heslář:         {len(main_rows)} termů")
    print(f"Mappingy:       {len(mappings)} (z toho ručních: {sum(1 for m in mappings if m[3]=='manual')})")

    # PAS složky na disku
    if not IMAGES_ROOT.is_dir():
        sys.exit(f"!! IMAGES_ROOT neexistuje: {IMAGES_ROOT}")
    disk_folders = sorted(p.name for p in IMAGES_ROOT.iterdir() if p.is_dir())
    print(f"PAS složek na disku: {len(disk_folders)}")
    mapping_slugs = {m[0] for m in mappings}
    unmapped_folders = [f for f in disk_folders if f not in mapping_slugs]
    if unmapped_folders:
        print(f"!! {len(unmapped_folders)} složek na disku nemá mapping (přeskočím): {unmapped_folders}")
    print()

    with psycopg.connect(DB_URL, autocommit=False) as conn:
        with conn.cursor() as cur:
            # --- institutions (idempotentně) ---
            for name, short, country in INSTITUTIONS:
                cur.execute(
                    "INSERT INTO institution (name, short_name, country) VALUES (%s, %s, %s) "
                    "ON CONFLICT DO NOTHING",
                    (name, short, country),
                )
            print(f"institution: seed dokončen")

            # --- photo_category (upsert) ---
            for r in main_rows:
                cur.execute(
                    """
                    INSERT INTO photo_category (id, cvat_id, category_cs, term_cs, category_en, term_en, display_order)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (id) DO UPDATE SET
                      cvat_id = EXCLUDED.cvat_id,
                      category_cs = EXCLUDED.category_cs,
                      term_cs = EXCLUDED.term_cs,
                      category_en = EXCLUDED.category_en,
                      term_en = EXCLUDED.term_en,
                      display_order = EXCLUDED.display_order
                    """,
                    (r["id"], r["cvat_id"], r["category_cs"], r["term_cs"],
                     r["category_en"], r["term_en"], r["display_order"]),
                )
            print(f"photo_category: {len(main_rows)} upsertnuto")

            # --- pas_folder_mapping (upsert) ---
            for folder_slug, pas_label, cat_id, src, rel in mappings:
                cur.execute(
                    """
                    INSERT INTO pas_folder_mapping (folder_slug, pas_label, amcr_category_id, mapping_source, mapping_relation)
                    VALUES (%s, %s, %s, %s, %s)
                    ON CONFLICT (folder_slug) DO UPDATE SET
                      pas_label = EXCLUDED.pas_label,
                      amcr_category_id = EXCLUDED.amcr_category_id,
                      mapping_source = EXCLUDED.mapping_source,
                      mapping_relation = EXCLUDED.mapping_relation
                    """,
                    (folder_slug, pas_label, cat_id, src, rel),
                )
            print(f"pas_folder_mapping: {len(mappings)} upsertnuto")

            # --- photo (idempotentně) ---
            inserted = 0
            skipped = 0
            slug_to_cat = {m[0]: m[2] for m in mappings}
            for folder in disk_folders:
                cat_id = slug_to_cat.get(folder)
                if not cat_id:
                    continue
                folder_path = IMAGES_ROOT / folder
                rows = []
                for f in sorted(folder_path.iterdir()):
                    if not f.is_file():
                        continue
                    rel = f"{folder}/{f.name}"
                    rows.append((cat_id, folder, rel, f.name))
                # batch insert
                cur.executemany(
                    """
                    INSERT INTO photo (category_id, pas_folder, relative_path, filename)
                    VALUES (%s, %s, %s, %s)
                    ON CONFLICT (relative_path) DO NOTHING
                    """,
                    rows,
                )
                # rowcount po executemany je per-row v psycopg3; raději spočtu deltu zvlášť
                inserted += len(rows)
            print(f"photo: insert pokus o {inserted} (existující ignorovány)")

            # --- has_photos materialized ---
            cur.execute(
                """
                UPDATE photo_category
                SET has_photos = EXISTS (
                  SELECT 1 FROM photo WHERE photo.category_id = photo_category.id
                )
                """
            )
            print(f"photo_category.has_photos přepočítáno")

            conn.commit()

        # statistiky
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM photo_category WHERE has_photos = true")
            (n_cat_with_photos,) = cur.fetchone()
            cur.execute("SELECT COUNT(*) FROM photo_category")
            (n_cat_total,) = cur.fetchone()
            cur.execute("SELECT COUNT(*) FROM photo")
            (n_photos,) = cur.fetchone()
            cur.execute("SELECT COUNT(*) FROM pas_folder_mapping")
            (n_map,) = cur.fetchone()
            cur.execute("SELECT COUNT(*) FROM institution")
            (n_inst,) = cur.fetchone()

    print()
    print("=== Final stav ===")
    print(f"  institution:      {n_inst}")
    print(f"  photo_category:   {n_cat_total}  (s fotkami: {n_cat_with_photos})")
    print(f"  pas_mapping:      {n_map}")
    print(f"  photo:            {n_photos}")


if __name__ == "__main__":
    main()
