# SEC EDGAR Filings by Ticker (lite)

Free, stdlib-only Python script that lists the latest SEC filings for any US-listed company by ticker, using the official SEC EDGAR public API (data.sec.gov). No API key, no scraping.

Usage: python3 sec_edgar.py AAPL MSFT --forms=10-K,10-Q,8-K --max=10

Output: JSON rows with form type, filing date, accession number and a direct sec.gov document URL.

Need this as a hosted API with pay-per-result pricing, scheduling and webhooks? See the full version on the Apify Store: search "SEC EDGAR Company Filings API" by tokyo-data-labs ($0.005 per filing, empty results free).

Data source: U.S. Securities and Exchange Commission EDGAR public APIs. Respect SEC fair-access guidance (the script already rate-limits itself).
