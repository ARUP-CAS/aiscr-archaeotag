#!/usr/bin/env python3
"""
Vyřazení placeholder / duplicitních obrázků z datasetu.

Britský PAS používá pro záznamy bez vlastní fotky generický placeholder (malý 80×80 JPEG),
který se v datasetu objevuje byte-identicky pod stovkami různých záznamů napříč kategoriemi.
Takový obrázek nechceme ve hře ukazovat — tento skript ho najde podle obsahu (MD5) a označí
dotčené fotky `is_excluded = true`.

Idempotentní: opakované spuštění nic nerozbije. Spusť ze SvelteKit projektu:
    python3 scripts/exclude_placeholder_images.py            # vyřadí známý placeholder
    python3 scripts/exclude_placeholder_images.py --report   # jen report, nic nemění
    python3 scripts/exclude_placeholder_images.py --min 50    # vyřadí KAŽDÝ hash s ≥50 výskyty

Vyžaduje lokální přístup k obrázkům (IMAGES_ROOT). Pro produkci spusť proti stejnému adresáři
obrázků a stejné DATABASE_URL (relative_path je sdílený identifikátor).
"""
import hashlib
import os
import sys
from pathlib import Path

def load_env(p: Path):
    if not p.exists():
        return
    for line in p.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

ROOT = Path(__file__).resolve().parent.parent
load_env(ROOT / ".env")

import psycopg

DB_URL = os.environ["DATABASE_URL"]
IMAGES_ROOT = Path(os.environ["IMAGES_ROOT"])

# Známý britský PAS placeholder (80×80, ~1.6 kB), potvrzeno 458× v current datasetu.
KNOWN_PLACEHOLDER_MD5 = "6575d94c150de18f8a6a392f34d485b7"

IMG_EXT = {".jpg", ".jpeg", ".png"}

def md5(path: Path) -> str:
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def main():
    report_only = "--report" in sys.argv
    min_count = None
    if "--min" in sys.argv:
        min_count = int(sys.argv[sys.argv.index("--min") + 1])

    print(f"Skenuji obrázky v {IMAGES_ROOT} …")
    by_hash: dict[str, list[str]] = {}
    n = 0
    for p in IMAGES_ROOT.rglob("*"):
        if p.is_file() and p.suffix.lower() in IMG_EXT:
            rel = str(p.relative_to(IMAGES_ROOT))
            by_hash.setdefault(md5(p), []).append(rel)
            n += 1
    print(f"  zhashováno {n} souborů, {len(by_hash)} unikátních obsahů")

    dups = sorted(((h, paths) for h, paths in by_hash.items() if len(paths) >= 2),
                  key=lambda x: -len(x[1]))
    print(f"\nDuplicitní skupiny (≥2 výskyty): {len(dups)}")
    for h, paths in dups[:15]:
        flag = "  ← známý placeholder" if h == KNOWN_PLACEHOLDER_MD5 else ""
        print(f"  {len(paths):4d}×  {h}{flag}")

    # Které hashe vyřadit?
    if min_count is not None:
        targets = [h for h, paths in dups if len(paths) >= min_count]
        print(f"\nRežim --min {min_count}: vyřazuji {len(targets)} hashů.")
    else:
        targets = [KNOWN_PLACEHOLDER_MD5] if KNOWN_PLACEHOLDER_MD5 in by_hash else []
        print(f"\nVyřazuji známý placeholder ({KNOWN_PLACEHOLDER_MD5}).")

    rel_paths = [rp for h in targets for rp in by_hash.get(h, [])]
    print(f"Dotčených souborů: {len(rel_paths)}")

    if report_only or not rel_paths:
        print("(report-only / nic k vyřazení — DB nezměněna)")
        return

    with psycopg.connect(DB_URL) as conn, conn.cursor() as cur:
        cur.executemany(
            "UPDATE photo SET is_excluded = true WHERE relative_path = %s AND is_excluded = false",
            [(rp,) for rp in rel_paths],
        )
        conn.commit()
        cur.execute("SELECT count(*) FROM photo WHERE is_excluded")
        total = cur.fetchone()[0]
    print(f"Hotovo. Celkem vyřazených fotek v DB: {total}")

if __name__ == "__main__":
    main()
