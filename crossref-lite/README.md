# Crossref Works lite

Free lite client for the official [Crossref](https://www.crossref.org) public REST API — search 150M+ scholarly works by keyword or author, no API key needed. By Tokyo Data Labs.

```bash
python3 crossref_works.py "large language models" 5
python3 crossref_works.py --author "Yoshua Bengio" 5
```

Output: one JSON object per line with DOI, title, type, journal, publication date, authors, citation count, license URLs and DOI link.

The hosted version (scheduling, full datasets, author/affiliation/abstract fields, pay-per-result at $0.005/work, empty runs free) runs on Apify as **crossref-works-api** by tokyo-data-labs.

Data source: Crossref official public REST API. Metadata completeness depends on publisher deposits.
