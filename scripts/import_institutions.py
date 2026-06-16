#!/usr/bin/env python3
"""
Sync the `institution` table with the AIS CR OAI-PMH endpoint.

Endpoint: https://api.aiscr.cz/2.2/oai?verb=ListRecords&metadataPrefix=oai_dc&set=organizace

The response is OAI-PMH XML wrapping Dublin Core metadata. Pagination uses <resumptionToken>.
We extract:
  - ORG-xxxxxx external id
  - canonical Czech name (the second <dc:title xml:lang="cs">; the first is generic header)
  - English name (first <dc:title xml:lang="en">)
  - address, email, IČO from <dc:description> / <dc:identifier>

Upsert by external_id. Idempotent — safe to rerun.
"""
import os
import re
import sys
import time
import unicodedata
import urllib.request
import urllib.parse
from pathlib import Path
from xml.etree import ElementTree as ET


def _normalize_name(s: str) -> str:
    """Diacritics-stripped, lowercased, punctuation→space, whitespace-collapsed.

    Must stay in sync with normalizeInstitutionName() in src/lib/institutions.ts so the
    dedup key matches between import and the in-app "create institution" flow.
    """
    s = unicodedata.normalize("NFD", s or "")
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return re.sub(r"\s+", " ", s)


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

import psycopg

BASE_URL = "https://api.aiscr.cz/2.2/oai"
NS = {
    "oai": "http://www.openarchives.org/OAI/2.0/",
    "dc": "http://purl.org/dc/elements/1.1/",
    "oai_dc": "http://www.openarchives.org/OAI/2.0/oai_dc/",
}

ORG_ID_RE = re.compile(r"^ORG-\d{6}$")
ADDRESS_RE = re.compile(r"^Adresa:\s*(.+)$")
EMAIL_RE = re.compile(r"^Email:\s*(.+)$")
ICO_RE = re.compile(r"^IČO:\s*(.+)$")


def fetch(params: dict) -> ET.Element:
    url = f"{BASE_URL}?{urllib.parse.urlencode(params)}"
    print(f"  GET {url}")
    req = urllib.request.Request(url, headers={"Accept": "application/xml"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        body = resp.read()
    return ET.fromstring(body)


def parse_record(rec: ET.Element) -> dict | None:
    """Extract fields from one <record>. Returns None if not a valid org record."""
    dc = rec.find(".//oai_dc:dc", NS)
    if dc is None:
        return None

    external_id: str | None = None
    titles_cs: list[str] = []
    titles_en: list[str] = []
    address: str | None = None
    email: str | None = None
    ico: str | None = None

    # Identifiers — first ORG-xxxxxx is the external id; IČO is "IČO: NNN".
    for el in dc.findall("dc:identifier", NS):
        text = (el.text or "").strip()
        if ORG_ID_RE.match(text):
            external_id = text
            continue
        m = ICO_RE.match(text)
        if m:
            ico = m.group(1).strip()

    if not external_id:
        return None

    # Titles: first <dc:title xml:lang="cs"> is the generic header "AMČR - organizace …".
    # We skip that one and take the rest.
    for el in dc.findall("dc:title", NS):
        lang = el.get("{http://www.w3.org/XML/1998/namespace}lang") or ""
        text = (el.text or "").strip()
        if not text:
            continue
        if text.startswith("AMČR - organizace"):
            continue
        if lang == "cs":
            titles_cs.append(text)
        elif lang == "en":
            titles_en.append(text)

    # Descriptions — Adresa / Email / Telefon
    for el in dc.findall("dc:description", NS):
        text = (el.text or "").strip()
        if not text:
            continue
        m = ADDRESS_RE.match(text)
        if m:
            address = m.group(1).strip()
            continue
        m = EMAIL_RE.match(text)
        if m:
            email = m.group(1).strip()

    if not titles_cs:
        return None

    return {
        "external_id": external_id,
        "name": titles_cs[0],
        "short_name": titles_cs[1] if len(titles_cs) > 1 else None,
        "name_en": titles_en[0] if titles_en else None,
        "address": address,
        "email": email,
        "ico": ico,
    }


def main():
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        sys.exit("DATABASE_URL not set")

    records: list[dict] = []
    params: dict = {
        "verb": "ListRecords",
        "metadataPrefix": "oai_dc",
        "set": "organizace",
    }

    while True:
        root = fetch(params)
        list_records = root.find("oai:ListRecords", NS)
        if list_records is None:
            print("  (no ListRecords in response)")
            break

        for rec in list_records.findall("oai:record", NS):
            parsed = parse_record(rec)
            if parsed:
                records.append(parsed)

        token = list_records.find("oai:resumptionToken", NS)
        if token is None or not (token.text or "").strip():
            break

        # Continue paging with the token. Other params are dropped per OAI-PMH spec.
        params = {"verb": "ListRecords", "resumptionToken": token.text.strip()}
        time.sleep(0.3)  # be polite

    print(f"\nParsed {len(records)} organisations.\n")

    with psycopg.connect(db_url, autocommit=False) as conn:
        with conn.cursor() as cur:
            for r in records:
                # Dedup key — must match normalizeInstitutionName() in src/lib/institutions.ts.
                r["name_normalized"] = _normalize_name(r["name"])
                cur.execute(
                    """
                    INSERT INTO institution
                      (external_id, name, short_name, name_en, address, email, ico, country,
                       name_normalized, source)
                    VALUES (%(external_id)s, %(name)s, %(short_name)s, %(name_en)s,
                            %(address)s, %(email)s, %(ico)s, 'CZ',
                            %(name_normalized)s, 'aiscr')
                    ON CONFLICT (external_id) DO UPDATE SET
                      name            = EXCLUDED.name,
                      short_name      = EXCLUDED.short_name,
                      name_en         = EXCLUDED.name_en,
                      address         = EXCLUDED.address,
                      email           = EXCLUDED.email,
                      ico             = EXCLUDED.ico,
                      name_normalized = EXCLUDED.name_normalized,
                      updated_at      = now()
                    """,
                    r,
                )
            # Tidy up: any institution without an external_id is part of the old hand-seeded
            # list. We only delete those that no user has selected, so we don't break FKs.
            cur.execute(
                """
                DELETE FROM institution
                WHERE external_id IS NULL
                  AND id NOT IN (SELECT institution_id FROM user_profile WHERE institution_id IS NOT NULL)
                """
            )
            removed = cur.rowcount
            conn.commit()
    print(f"Upserted {len(records)} rows.")
    print(f"Removed {removed} old hand-seeded rows without users.")


if __name__ == "__main__":
    main()
