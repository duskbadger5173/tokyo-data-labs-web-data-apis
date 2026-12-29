#!/usr/bin/env python3
"""SEC EDGAR filings by ticker - official SEC public API, stdlib only.
Usage: python3 sec_edgar.py AAPL MSFT [--forms=10-K,10-Q,8-K] [--max=10]
Full hosted API version (pay-per-result): search "SEC EDGAR Company Filings API" on Apify Store by tokyo-data-labs.
"""
import json, sys, time, urllib.request

UA = {"User-Agent": "TokyoDataLabs sec-edgar-lite"}

def get_json(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())

def filings(ticker, forms=None, max_items=10):
    tickers = get_json("https://www.sec.gov/files/company_tickers.json")
    company = next((v for v in tickers.values() if v["ticker"].upper() == ticker.upper()), None)
    if not company:
        return []
    time.sleep(0.15)
    subs = get_json(f"https://data.sec.gov/submissions/CIK{company['cik_str']:010d}.json")
    recent = subs["filings"]["recent"]
    out = []
    for i, form in enumerate(recent["form"]):
        if forms and form.upper() not in forms:
            continue
        acc = recent["accessionNumber"][i]
        out.append({
            "ticker": ticker.upper(), "companyName": subs.get("name"), "cik": company["cik_str"],
            "form": form, "filingDate": recent["filingDate"][i],
            "accessionNumber": acc, "primaryDocument": recent["primaryDocument"][i],
            "filingUrl": f"https://www.sec.gov/Archives/edgar/data/{company['cik_str']}/{acc.replace('-', '')}/{recent['primaryDocument'][i]}",
        })
        if len(out) >= max_items:
            break
    return out

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    forms = None; max_items = 10
    for a in sys.argv[1:]:
        if a.startswith("--forms="): forms = {f.strip().upper() for f in a[8:].split(",") if f.strip()}
        if a.startswith("--max="): max_items = int(a[6:])
    result = [row for t in (args or ["AAPL"]) for row in filings(t, forms, max_items)]
    print(json.dumps(result, indent=2))
