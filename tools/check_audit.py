#!/usr/bin/env python3
"""Check completion of an independent identity audit. Does not certify clinical accuracy."""
import csv
import sys
from datetime import date
from pathlib import Path
if len(sys.argv)!=2:
    raise SystemExit("Usage: python tools/check_audit.py reviewed-sample.csv")
with Path(sys.argv[1]).open(encoding="utf-8-sig",newline="") as f:
    rows=list(csv.DictReader(f))
template=Path(__file__).resolve().parent.parent/"data"/"validation-sample.csv"
with template.open(encoding="utf-8-sig",newline="") as f:
    expected=list(csv.DictReader(f))
identity_fields=("dar","sourceRow","brand","generic","strength","form","manufacturer")
if len(rows)!=len(expected) or any(tuple(a[k] for k in identity_fields)!=tuple(b[k] for k in identity_fields) for a,b in zip(rows,expected)):
    raise SystemExit("Sample identities or order changed. Edit a copy of the original sample review fields only.")
done=[];issues=[]
for r in rows:
    status=r["status"].strip().upper()
    if status not in {"PASS","FAIL","UNVERIFIABLE"}: continue
    if not r["official_evidence_url_or_document"].strip() or not r["reviewer"].strip():
        issues.append(r["dar"]);continue
    try: date.fromisoformat(r["verified_date"].strip())
    except ValueError: issues.append(r["dar"]);continue
    done.append(status=="PASS")
print(f"Documented review entries: {len(done)}/{len(rows)}")
if issues: print(f"Completed-status rows missing evidence/reviewer/date: {len(issues)}")
if len(done)!=len(rows):
    print("Accuracy not estimable from this incomplete sample. Do not publish a 98% claim.")
    sys.exit(1)
passes=sum(done);n=len(done)
print(f"Sample identity match rate: {passes}/{n} ({passes/n:.2%})")
if passes==n and n>=149:
    lower=0.05**(1/n)
    print(f"One-sided 95% lower bound for sampled identity-match proportion (binomial approximation): {lower:.2%}.")
    print("This is evidence about snapshot identity only, not prices, stock, bioequivalence, clinical correctness, or every record.")
else:
    print("Correct issues, quarantine unresolved records, commission a fresh independent audit. Do not claim 98% accuracy.")
