# B2B Lead Enrichment: Detect a Company's Tech Stack and Contacts — then Parse Invoices to JSON with Python

Two data jobs come up again and again in B2B operations:

1. **Lead enrichment** — given a company domain, work out which technologies the site runs (Shopify? WordPress? HubSpot? Google Analytics?) and which public contact channels it publishes, so outreach can be segmented and personalised.
2. **Invoice parsing** — turn invoice PDFs or plain-text invoices into structured JSON that accounting tools, spreadsheets and n8n workflows can consume without manual re-typing.

This tutorial implements both in dependency-light Python you can run today.

## Prerequisites

```bash
python -m pip install requests beautifulsoup4 pdfplumber
```

Python 3.10 or newer. `pdfplumber` is only needed for PDF invoices; the text parser works without it.

## Part 1: Tech-stack and contact detection from a domain

Most stack signals are visible in the homepage HTML and response headers: generator meta tags, CDN hostnames, analytics IDs and well-known script paths. Contacts published on the site itself — `mailto:` links, phone numbers, social profiles — are fair game for enrichment; always respect the site's terms, `robots.txt`, and privacy law in your jurisdiction, and never guess personal email addresses.

```python
import re
import requests
from bs4 import BeautifulSoup

HEADERS = {"User-Agent": "b2b-enrichment-tutorial/1.0"}

SIGNATURES = {
    "Shopify": [r"cdn\.shopify\.com", r"Shopify\.theme"],
    "WordPress": [r"/wp-content/", r"/wp-includes/"],
    "WooCommerce": [r"woocommerce"],
    "HubSpot": [r"js\.hs-scripts\.com", r"hsforms"],
    "Google Analytics": [r"googletagmanager\.com/gtag", r"G-[A-Z0-9]{6,}"],
    "Meta Pixel": [r"connect\.facebook\.net/.*/fbevents"],
    "Cloudflare": [r"cdn-cgi/"],
    "Next.js": [r"/_next/static/"],
    "Intercom": [r"widget\.intercom\.io"],
    "Stripe": [r"js\.stripe\.com"],
}

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"\+?\d[\d\s().-]{7,}\d")

def enrich_domain(domain: str) -> dict:
    url = domain if domain.startswith("http") else f"https://{domain}"
    response = requests.get(url, headers=HEADERS, timeout=30)
    response.raise_for_status()
    html = response.text
    soup = BeautifulSoup(html, "html.parser")

    stack = [name for name, patterns in SIGNATURES.items()
             if any(re.search(p, html, re.I) for p in patterns)]
    if "cloudflare" in response.headers.get("server", "").lower():
        stack.append("Cloudflare (header)")

    emails = sorted(set(EMAIL_RE.findall(html)))
    # Prefer role addresses the company publishes for contact.
    emails = [e for e in emails if not e.lower().endswith((".png", ".jpg", ".svg"))]
    phones = sorted({p.strip() for p in PHONE_RE.findall(soup.get_text(" "))})
    socials = sorted({
        a["href"] for a in soup.find_all("a", href=True)
        if any(s in a["href"] for s in ("linkedin.com/company", "x.com/", "twitter.com/", "facebook.com/"))
    })
    title = soup.title.get_text(strip=True) if soup.title else ""
    return {
        "domain": domain,
        "title": title,
        "tech_stack": sorted(set(stack)),
        "emails": emails,
        "phones": phones[:5],
        "social_profiles": socials,
        "contact_page": next((a["href"] for a in soup.find_all("a", href=True)
                               if "contact" in a["href"].lower()), None),
    }

if __name__ == "__main__":
    import json
    for domain in ["example.com"]:  # replace with your prospect list
        try:
            print(json.dumps(enrich_domain(domain), indent=2, ensure_ascii=False))
        except requests.RequestException as exc:
            print(domain, "failed:", exc)
```

### Turning signals into segments

- **Shopify + Meta Pixel + no email tool** → a strong prospect for email-marketing services.
- **WordPress + WooCommerce** → migration, speed or checkout-optimisation offers.
- **Next.js + Stripe** → a product-led SaaS company; pitch developer tools, not agency retainers.

Store each result as one JSON object per domain. Re-run monthly and diff `tech_stack`: a company that just added Shopify or HubSpot is showing buying intent right now.

### Scaling notes

Fetch homepages concurrently with a small thread pool, cache results by domain, and back off on HTTP 429/503. For thousands of domains, or sites behind heavy bot protection, use a hosted enrichment actor instead of maintaining your own crawler fleet — the output schema above is designed to match what those APIs return, so downstream code does not change.

## Part 2: Invoice to structured JSON

Invoices look different everywhere, but the fields you need are consistent: invoice number, dates, seller, buyer, line items, subtotal, tax and total. A pragmatic parser extracts text (from PDF if needed), applies labelled-field regexes, and validates that line items add up before trusting the result.

```python
import json
import re
from decimal import Decimal, InvalidOperation

def money(value: str):
    try:
        return float(Decimal(value.replace(",", "").replace("$", "").strip()))
    except (InvalidOperation, AttributeError):
        return None

def parse_invoice_text(text: str) -> dict:
    def find(pattern, flags=re.I):
        match = re.search(pattern, text, flags)
        return match.group(1).strip() if match else None

    items = []
    # Lines like: "Web data API credits    2    49.00    98.00"
    item_re = re.compile(
        r"^(.+?)\s{2,}(\d+(?:\.\d+)?)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s*$",
        re.M,
    )
    for description, qty, unit, amount in item_re.findall(text):
        if description.lower().startswith(("subtotal", "total", "tax")):
            continue
        items.append({
            "description": description.strip(),
            "quantity": float(qty),
            "unit_price": money(unit),
            "amount": money(amount),
        })

    invoice = {
        "invoice_number": find(r"invoice\s*(?:no\.?|number|#)\s*[:#]?\s*([A-Za-z0-9-]+)"),
        "issue_date": find(r"(?:invoice date|issued|date)\s*[:]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{4})"),
        "due_date": find(r"due date\s*[:]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{4})"),
        "seller": find(r"(?:from|seller)\s*[:]?\s*(.+)"),
        "buyer": find(r"(?:bill to|buyer|customer)\s*[:]?\s*(.+)"),
        "currency": find(r"\b(USD|EUR|GBP|JPY)\b") or "USD",
        "line_items": items,
        "subtotal": money(find(r"subtotal\s*[:]?\s*\$?([\d,]+\.\d{2})") or ""),
        "tax": money(find(r"(?:tax|vat|gst)(?:\s*\(\d+%\))?\s*[:]?\s*\$?([\d,]+\.\d{2})") or ""),
        "total": money(find(r"(?<!sub)total(?: due)?\s*[:]?\s*\$?([\d,]+\.\d{2})") or ""),
    }
    # Validate: line items should reconcile with the subtotal.
    if items and invoice["subtotal"] is not None:
        summed = round(sum(i["amount"] or 0 for i in items), 2)
        invoice["items_match_subtotal"] = abs(summed - invoice["subtotal"]) < 0.01
    return invoice

def parse_invoice_pdf(path: str) -> dict:
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        text = "\n".join(page.extract_text() or "" for page in pdf.pages)
    return parse_invoice_text(text)

if __name__ == "__main__":
    sample = """
    Invoice No: INV-2026-0042
    Invoice Date: 2026-12-01
    Due Date: 2026-12-31
    From: Tokyo Data Labs
    Bill To: Example Retail K.K.
    Currency: USD
    Web data API credits    2    49.00    98.00
    Price monitoring setup  1    199.00   199.00
    Subtotal: 297.00
    Tax (10%): 29.70
    Total: 326.70
    """
    print(json.dumps(parse_invoice_text(sample), indent=2, ensure_ascii=False))
    # For a real PDF: print(json.dumps(parse_invoice_pdf("invoice.pdf"), indent=2))
```

Expected output includes `"invoice_number": "INV-2026-0042"`, two line items, `"total": 326.7` and `"items_match_subtotal": true`.

### Making the parser trustworthy

- **Validate arithmetic.** If items, tax and total do not reconcile, route the invoice to a human instead of posting it automatically.
- **Normalise dates and currencies** at parse time; downstream systems should never guess formats.
- **Keep the raw text** alongside the JSON so every extracted field can be audited.
- **Scanned invoices** need OCR before this step; hosted invoice-parser APIs bundle OCR, layout detection and the JSON schema in one call.

## Putting it together

Enrichment tells you *who* to talk to and *what* they run; invoice parsing closes the loop once they buy. Both outputs are plain JSON, so they drop straight into CRMs, spreadsheets, MCP tools and n8n workflows.

## Go further

Skip the maintenance and run these as hosted APIs with Tokyo Data Labs implementation packs:

- **$99 — Starter pack:** https://bailongya.gumroad.com/l/losnqb
- **$199 — Pro pack:** https://bailongya.gumroad.com/l/fgpbnu

Questions or custom extraction needs? Email **bailongya080@gmail.com**.
