# Medicine identity data: provenance and limitations

## Source

Public JSON produced by the Bangladesh Medicine Dataset Analysis / BDMedData research project by Shakib Absar and colleagues.

- Repository: https://github.com/sabsar42/Bangladesh-Medicine-Data-Analysis
- Exact file: https://github.com/sabsar42/Bangladesh-Medicine-Data-Analysis/blob/5b63b46b5c6beaa32168b72fb71468e67dfb161f/datasets/allopathic.json
- Direct source: https://raw.githubusercontent.com/sabsar42/Bangladesh-Medicine-Data-Analysis/5b63b46b5c6beaa32168b72fb71468e67dfb161f/datasets/allopathic.json
- Last change to this repository file: 12 August 2025. Downloaded 1 January 2027. Exact collection date is **not established**.
- SHA-256: 527ec1d0c2dc61c7daba9b9b5988abd17219176e16eb0a693f66543e7eb1cb9c
- Screened bundled JSON SHA-256: d37b2434403bc9be12b45b1097e97df9facbecc0d29486d849da4a0e4f919374
- Git blob SHA-1: 32228bb9ee43128b4305a9e17ba6ec20376fec00
- Absar S., Ahmed I., Sakib S., Bhuiyan S.T., Rahman R., Alam S.B., Islam A. BDMedData: A Multi-Therapeutic Drug Dataset for Pharmacoinformatics and Public Health in Bangladesh. Scientific Data (2026). https://doi.org/10.1038/s41597-026-08643-9
- Research group overview: https://ccds.ai/projects/BDMedData
- The paper describes a CC0 release on Kaggle, collected December 2025. Kaggle download was inaccessible (HTTP 403). The public GitHub repository expressly invites use/share. Its file differs in date/schema from the paper's described release; do not assert byte identity or the exact same license for this copy. Only factual identity fields from government-register-derived data are included, with attribution; no research prose, clinical monographs or proprietary API content. Confirm rights before production/commercial redistribution.
- Official regulator: https://dgda.gov.bd/
- National interoperability reference: https://fhir.dghs.gov.bd/core/0.5.0/ValueSet-dgda-registered-drugs.html

## Screening

Original: 35,015 allopathic rows: 33,086 Human, 1,888 Veterinary, 41 R (unclear). Excluded all 1,929 non-Human rows. Also excluded any incomplete identity, malformed DAR, or DAR appearing more than once in the source (411 human rows). Included: 32,675 records with unique DAR. All 228,725 exported identity fields were checked against input source rows; zero conversion mismatches, allowing outer-space trimming. No synonym/strength/form guessing. The retained 98.76% of Human rows is **retention, not accuracy**. It is not current approval, marketing status, bioequivalence, or safety verification.

12,412 Human source rows contain literal zero prices; others lack a confirmed pack/unit basis. Some old retail and historical register figures differ. No historical prices are copied or inferred. Price calculations rely on user-entered, pharmacist-confirmed quotes only; the app does not validate their truth. See registry-audit.json for exact counts. No independent medical/identity accuracy audit has been performed.

## Review sample

validation-sample.csv is a deterministic random 200-record sample, all statuses **PENDING**, not a report of successful checks. Copy it to another file and have a qualified independent reviewer verify exact identities against current DGDA and approved manufacturer label. Record evidence, date, reviewer and notes. PASS requires all identity fields and current regulatory status to agree. FAIL if any conflict; UNVERIFIABLE if evidence is missing. Treat UNVERIFIABLE as non-pass. Do not replace sample rows. The check_audit.py script checks completeness and reports the sample match rate; it cannot verify that evidence is authentic. Even 200/200 identity matches would not guarantee prices, therapeutic equivalence, clinical advice or every other row. Do not publish an accuracy claim before independent review.

Product names retain original source spelling to avoid mistranslation. Bangla UI and limited search aliases are available.
