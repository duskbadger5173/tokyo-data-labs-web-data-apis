#!/usr/bin/env python3
"""Crossref Works lite client (official public REST API, no key needed).

Usage:
    python3 crossref_works.py "large language models" [max_items]
    python3 crossref_works.py --author "Yoshua Bengio" [max_items]

Prints one JSON object per line: doi, title, type, journal, date,
authors, citation count, license URLs, DOI link.
Full hosted version (scheduling, datasets, pay-per-result) is maintained
by Tokyo Data Labs on Apify as crossref-works-api.
"""
import json
import sys
import urllib.parse
import urllib.request

# No select param: reference-count/subtitle/subject are not valid selects
# on the Crossref works route and make it return HTTP 400.


def search(query="", author="", max_items=20):
    params = {"rows": min(100, max_items)}
    if query:
        params["query.bibliographic"] = query
    if author:
        params["query.author"] = author
    url = "https://api.crossref.org/works?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "TokyoDataLabs crossref-lite"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.load(resp)
    out = []
    for w in data.get("message", {}).get("items", [])[:max_items]:
        parts = (w.get("published") or {}).get("date-parts", [[]])[0]
        out.append({
            "doi": w.get("DOI"),
            "title": (w.get("title") or [None])[0],
            "type": w.get("type"),
            "containerTitle": (w.get("container-title") or [None])[0],
            "publishedDate": "-".join(str(p) for p in parts) or None,
            "authors": [" ".join(filter(None, [a.get("given"), a.get("family")]))
                        for a in w.get("author", [])],
            "isReferencedByCount": w.get("is-referenced-by-count"),
            "licenseUrls": [l.get("URL") for l in w.get("license", []) if l.get("URL")],
            "url": w.get("URL"),
        })
    return data.get("message", {}).get("total-results"), out


if __name__ == "__main__":
    args = sys.argv[1:]
    author = ""
    if args[:1] == ["--author"]:
        author, args = args[1], args[2:]
    query = args[0] if args and not author else ""
    max_items = int(args[1]) if len(args) > 1 else 20
    total, items = search(query=query, author=author, max_items=max_items)
    print(f"# total matching: {total}", file=sys.stderr)
    for item in items:
        print(json.dumps(item, ensure_ascii=False))
