#!/usr/bin/env python3
"""FDA Recalls lite: search official openFDA enforcement reports (drug/device/food). No API key needed."""
import argparse, json, urllib.parse, urllib.request, urllib.error

def main():
    ap = argparse.ArgumentParser(description="Search FDA recall enforcement reports via openFDA")
    ap.add_argument("--category", choices=["drug", "device", "food"], default="drug")
    ap.add_argument("--query", default="", help="keyword in product description")
    ap.add_argument("--firm", default="", help="recalling firm contains")
    ap.add_argument("--classification", choices=["", "Class I", "Class II", "Class III"], default="")
    ap.add_argument("--from-date", default="", help="YYYYMMDD")
    ap.add_argument("--max-items", type=int, default=10)
    a = ap.parse_args()
    clauses = []
    if a.query: clauses.append(f'product_description:"{a.query}"')
    if a.firm: clauses.append(f'recalling_firm:"{a.firm}"')
    if a.classification: clauses.append(f'classification:"{a.classification}"')
    if len(a.from_date) == 8 and a.from_date.isdigit(): clauses.append(f"report_date:[{a.from_date} TO 99991231]")
    params = {"limit": str(max(1, min(100, a.max_items))), "sort": "report_date:desc"}
    if clauses: params["search"] = " AND ".join(clauses)
    url = f"https://api.fda.gov/{a.category}/enforcement.json?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "tokyo-data-labs fda-recalls-lite"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            print(json.dumps({"total": 0, "results": []})); return
        raise
    out = [{"recall_number": x.get("recall_number"), "classification": x.get("classification"),
            "status": x.get("status"), "recalling_firm": x.get("recalling_firm"),
            "product_description": x.get("product_description"), "reason_for_recall": x.get("reason_for_recall"),
            "report_date": x.get("report_date")} for x in data.get("results", [])]
    print(json.dumps({"total": data.get("meta", {}).get("results", {}).get("total"), "results": out}, indent=2))

if __name__ == "__main__":
    main()
