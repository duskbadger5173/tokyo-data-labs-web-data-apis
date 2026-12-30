#!/usr/bin/env python3
"""Lite CLI for the ClinicalTrials.gov official public API v2.

Usage:
    python3 clinical_trials.py "type 2 diabetes" [--status RECRUITING] [--max 10]
    python3 clinical_trials.py --intervention semaglutide --max 5
    python3 clinical_trials.py --sponsor "Mayo Clinic" --status COMPLETED

Prints one JSON object per trial (NCT ID, title, status, phase, sponsor, URL).
No API key required. Full hosted version with scheduling, datasets and exports
is available from Tokyo Data Labs on Apify (clinical-trials-api).
"""
import argparse
import json
import sys
import urllib.parse
import urllib.request

API = "https://clinicaltrials.gov/api/v2/studies"


def fetch(condition="", intervention="", sponsor="", statuses=None, max_items=20):
    params = {"format": "json", "countTotal": "true", "pageSize": str(min(100, max_items))}
    if condition:
        params["query.cond"] = condition
    if intervention:
        params["query.intr"] = intervention
    if sponsor:
        params["query.spons"] = sponsor
    if statuses:
        params["filter.overallStatus"] = "|".join(s.upper() for s in statuses)
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "TokyoDataLabs clinical-trials-lite"})
    with urllib.request.urlopen(req, timeout=60) as res:
        return json.load(res)


def to_item(study):
    p = study.get("protocolSection", {})
    ident = p.get("identificationModule", {})
    status = p.get("statusModule", {})
    design = p.get("designModule", {})
    return {
        "nctId": ident.get("nctId"),
        "briefTitle": ident.get("briefTitle"),
        "overallStatus": status.get("overallStatus"),
        "phases": design.get("phases", []),
        "leadSponsor": p.get("sponsorCollaboratorsModule", {}).get("leadSponsor", {}).get("name"),
        "conditions": p.get("conditionsModule", {}).get("conditions", []),
        "studyUrl": f"https://clinicaltrials.gov/study/{ident.get('nctId')}",
    }


def main():
    ap = argparse.ArgumentParser(description="Search ClinicalTrials.gov trials")
    ap.add_argument("condition", nargs="?", default="", help="condition / disease")
    ap.add_argument("--intervention", default="", help="drug or intervention")
    ap.add_argument("--sponsor", default="", help="sponsor name")
    ap.add_argument("--status", action="append", default=[], help="e.g. RECRUITING (repeatable)")
    ap.add_argument("--max", type=int, default=20, dest="max_items")
    args = ap.parse_args()
    if not (args.condition or args.intervention or args.sponsor):
        ap.error("provide a condition, --intervention or --sponsor")
    data = fetch(args.condition, args.intervention, args.sponsor, args.status, args.max_items)
    print(f"# total matching: {data.get('totalCount')}", file=sys.stderr)
    for study in data.get("studies", [])[: args.max_items]:
        print(json.dumps(to_item(study), ensure_ascii=False))


if __name__ == "__main__":
    main()
