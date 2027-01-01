#!/usr/bin/env python3
"""Build a search-only Med&Co catalogue from the public DGDA-derived research JSON.

Use an authorized source file. This builder does not scrape or infer a unit,
route, release type, or price. Unknown or conflicting identifiers are excluded.
"""
import argparse
import collections
import csv
import hashlib
import json
from pathlib import Path
import random
import re

SOURCE_SHA = "527ec1d0c2dc61c7daba9b9b5988abd17219176e16eb0a693f66543e7eb1cb9c"
COMMIT = "5b63b46b5c6beaa32168b72fb71468e67dfb161f"
REPO = f"https://github.com/sabsar42/Bangladesh-Medicine-Data-Analysis/blob/{COMMIT}/datasets/allopathic.json"
UPSTREAM = "https://doi.org/10.1038/s41597-026-08643-9"
FIELDS = ("Brand Name","Generic Name","Strength","Dosage Description","Name of the Pharmaceutical")
REQUIRED = (*FIELDS,"DAR","SL","Use for","Retail Price(TK.)")
PLACEHOLDERS = {"","n/a","na","null","none","-","0","not found","unknown","not applicable"}
def valid(v):
    return isinstance(v,str) and v.strip().casefold() not in PLACEHOLDERS and not any(ord(c)<32 and c not in "\t\n\r" for c in v)
def main():
    p=argparse.ArgumentParser()
    p.add_argument("source",type=Path)
    p.add_argument("output",type=Path)
    p.add_argument("--allow-unpinned",action="store_true",help="requires your own review of source/license metadata; output marked user-supplied")
    a=p.parse_args()
    raw=a.source.read_bytes()
    digest=hashlib.sha256(raw).hexdigest()
    if digest!=SOURCE_SHA and not a.allow_unpinned:
        raise SystemExit("Source checksum differs. Review data rights/format; do not silently replace.")
    pinned=digest==SOURCE_SHA
    data=json.loads(raw)
    if not isinstance(data,list) or not data or not all(isinstance(x,dict) and all(k in x for k in REQUIRED) for x in data):
        raise SystemExit("Unexpected source schema.")
    counts=collections.Counter(str(x["Use for"]).strip() for x in data)
    dar_counts=collections.Counter(str(x["DAR"]).strip() for x in data)
    duplicates=collections.Counter()
    output=[]
    issues=[]
    for x in data:
        dar=str(x["DAR"]).strip()
        reasons=[]
        if str(x["Use for"]).strip()!="Human": reasons.append("recipient_not_explicit_human")
        if not re.fullmatch(r"[0-9]+-[0-9]+-[0-9]+",dar): reasons.append("malformed_dar")
        if dar_counts[dar]!=1: reasons.append("dar_not_unique_in_source")
        if not all(valid(x[k]) for k in FIELDS): reasons.append("missing_identity_field")
        if reasons:
            duplicates.update(reasons)
            issues.append({"sourceRow":x["SL"],"DAR":dar,"reasons":reasons})
            continue
        # Preserve the exact source values, including spellings, strength and form.
        # No price field is included in searchable data: price basis is unverified.
        output.append({"dar":dar,"sourceRow":str(x["SL"]),"brand":x["Brand Name"].strip(),"generic":x["Generic Name"].strip(),"strength":x["Strength"].strip(),"form":x["Dosage Description"].strip(),"manufacturer":x["Name of the Pharmaceutical"].strip(),"recipient":"Human"})
    if len({x["dar"] for x in output})!=len(output): raise SystemExit("Non-unique registration identifiers in output.")
    metadata={
        "name":"DGDA-derived research catalogue — pinned GitHub copy" if pinned else "User-supplied registry catalogue",
        "dataset":"Bangladesh Medicine Dataset Analysis / BDMedData research project",
        "sourceUrl":REPO if pinned else None,
        "paperUrl":UPSTREAM if pinned else None,
        "sourceCommit":COMMIT if pinned else None,
        "sourceFileCommitDate":"2025-08-12" if pinned else None,
        "sourceSHA256":digest,
        "sourceBlobSHA1":hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest(),
        "sourceAccessDate":"2027-01-01" if pinned else None,
        "dataAsOf":None,
        "sourceRows":len(data),
        "humanRows":counts.get("Human",0),
        "acceptedRows":len(output),
        "excludedRows":len(data)-len(output),
        "sourceRecipientCounts":dict(counts),
        "priceBasis":"not supplied; prices intentionally omitted",
        "validation":"structural screening only; not independent regulatory or clinical verification",
        "publishedReleaseNote":"The paper describes a December 2025 release. The accessible repository file was committed August 2025; we do not claim they are identical.",
    }
    a.output.parent.mkdir(parents=True,exist_ok=True)
    a.output.write_text(json.dumps({"schemaVersion":2,"country":"BD","metadata":metadata,"medicines":output},ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    human_quarantine=sum(1 for i in issues if "recipient_not_explicit_human" not in i["reasons"])
    # Join exported identities back to the exact input rows.
    by_row={str(x["SL"]):x for x in data}
    mapping={"dar":"DAR","brand":"Brand Name","generic":"Generic Name","strength":"Strength","form":"Dosage Description","manufacturer":"Name of the Pharmaceutical","recipient":"Use for"}
    mismatches=0
    for y in output:
        x=by_row.get(y["sourceRow"],{})
        mismatches+=sum(y[k]!=str(x.get(src,"")).strip() for k,src in mapping.items())
    if mismatches: raise SystemExit("Export/source field mismatch.")
    audit={"metadata":metadata,"humanRowsExcluded":human_quarantine,"exclusionReasonsNonexclusive":dict(duplicates),
           "rawHumanZeroPrice":sum(1 for x in data if str(x["Use for"]).strip()=="Human" and str(x["Retail Price(TK.)"]).strip()=="0"),
           "exportedRowsCheckedAgainstInput":len(output),
           "exportedIdentityFieldsChecked":len(output)*len(mapping),
           "exportedIdentityFieldMismatches":mismatches,
           "humanRowRetentionPercent":round(len(output)/counts["Human"]*100,4) if counts.get("Human") else None,
           "independentlyReviewedRows":0,"accuracyClaim":None,"automaticPriceComparisons":0,
           "note":"A valid row is not a verified/current medicine. Exclusion reasons may overlap."}
    (a.output.parent/"registry-audit.json").write_text(json.dumps(audit,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    # Provide a reproducible, unbiased identity validation sample, not pre-filled pass claims.
    sample=random.Random(20270101).sample(output,min(200,len(output)))
    with (a.output.parent/"validation-sample.csv").open("w",encoding="utf-8-sig",newline="") as f:
        keys=["dar","sourceRow","brand","generic","strength","form","manufacturer","status","official_evidence_url_or_document","verified_date","reviewer","notes"]
        w=csv.DictWriter(f,fieldnames=keys);w.writeheader()
        for row in sample:
            w.writerow({k:row[k] if k in row else "PENDING" if k=="status" else "" for k in keys})
    print(json.dumps(audit,indent=2,ensure_ascii=False))
if __name__=="__main__":main()
