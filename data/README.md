# Vocabulary data

CSV files (UTF-8, comma-separated, header row) read by `scripts/import.py`.

| File                   | Contents                                                                                                                                               | Used for                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `vocab_terms.csv`      | AMCR object-class thesaurus: 207 terms in a two-level tree (`category_*` → `term_*`), Czech and English labels, `cvat_id`, display `order`             | `photo_category` (the answer options shown to players)                                                                                |
| `vocab_pas2amcr.csv`   | Mapping of Portable Antiquities Scheme (PAS) object-type labels to AMCR terms (`target` = `term_en`), with SKOS `mappingRelation` and `validated` flag | `pas_folder_mapping`; the importer keeps only `skos:exactMatch`, `skos:closeMatch` and `skos:broadMatch` rows with `validated = true` |
| `vocab_pas_manual.csv` | Three manual mappings of PAS photo folders missing from `vocab_pas2amcr.csv` (dagger, stirrup, axehead → axe)                                          | `pas_folder_mapping` with `mapping_source = 'manual'`                                                                                 |

## Source

- **AMCR thesaurus** "Druh předmětu / Object Class" of the Archaeological Map of the Czech Republic
  (AMCR), published through the AMCR API (OAI-PMH set `heslo:predmet_druh`,
  <https://api.aiscr.cz/2.1/oai?verb=ListRecords&metadataPrefix=oai_amcr&set=heslo:predmet_druh>).
  Each term identifier resolves as `https://api.aiscr.cz/id/<id>`, e.g.
  <https://api.aiscr.cz/id/HES-000709>.
- **PAS labels** in `vocab_pas2amcr.csv` and `vocab_pas_manual.csv` are object-type terms of the
  Portable Antiquities Scheme terminology (<https://finds.org.uk/datalabs/terminology/>). The
  mapping of these labels to AMCR terms (`mappingRelation`, `validated`) was made for
  ArchaeoTag.
- The files are an unfiltered export of the columns used by the importer from the sheets `main`
  and `pas2amcr` of the working spreadsheet `docs/vocab_predmet_druh.xlsx` (in the repository
  until December 2026, still available in git history), exported on 8 December 2026.

## License

The vocabulary data are licensed under the
[Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)
licence (CC BY 4.0). Attribution: Archaeological Information System of the Czech Republic (AIS CR),
Institute of Archaeology of the Czech Academy of Sciences, Prague and Brno. The PAS object-type
labels are credited to the Portable Antiquities Scheme (<https://finds.org.uk/>).
