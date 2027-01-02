#!/usr/bin/env python3
"""USAspending lite: search official U.S. federal awards. No API key needed."""
import argparse, json, urllib.request

FIELDS = ["Award ID", "Recipient Name", "Award Amount", "Description", "Start Date", "End Date",
          "Awarding Agency", "Contract Award Type", "NAICS Code", "NAICS Description",
          "Place of Performance State Code", "Place of Performance City Name"]

def main():
    ap = argparse.ArgumentParser(description="Search U.S. federal awards via USAspending.gov")
    ap.add_argument("--keyword", default="", help="keyword in award description, e.g. software")
    ap.add_argument("--recipient", default="", help="recipient name contains")
    ap.add_argument("--naics", default="", help="NAICS code, e.g. 541512")
    ap.add_argument("--state", default="", help="place-of-performance state code, e.g. CA")
    ap.add_argument("--start-date", default="2026-10-01", help="YYYY-MM-DD")
    ap.add_argument("--end-date", default="2027-01-02", help="YYYY-MM-DD")
    ap.add_argument("--max-items", type=int, default=10)
    a = ap.parse_args()
    filters = {"time_period": [{"start_date": a.start_date, "end_date": a.end_date}],
               "award_type_codes": ["A", "B", "C", "D"]}
    if a.keyword: filters["keywords"] = [a.keyword]
    if a.recipient: filters["recipient_search_text"] = [a.recipient]
    if a.naics: filters["naics_codes"] = [a.naics]
    if a.state: filters["place_of_performance_locations"] = [{"country": "USA", "state": a.state.upper()}]
    body = {"subawards": False, "limit": max(1, min(100, a.max_items)), "page": 1,
            "sort": "Award Amount", "order": "desc", "fields": FIELDS, "filters": filters}
    req = urllib.request.Request(
        "https://api.usaspending.gov/api/v2/search/spending_by_award/",
        data=json.dumps(body).encode(),
        headers={"User-Agent": "tokyo-data-labs usaspending-lite", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    print(json.dumps({"results": data.get("results", [])}, indent=2))

if __name__ == "__main__":
    main()
