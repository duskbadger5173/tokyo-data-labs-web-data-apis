# Turn Any Web Page into Clean Markdown for RAG — and Monitor Ecommerce Prices with Python

Raw HTML is a poor input for retrieval-augmented generation (RAG). Navigation menus, cookie banners, scripts and footers waste embedding tokens and pollute search results. Clean Markdown keeps headings, lists, tables and links in the order a human reads them, so chunking and citation become far more reliable.

This tutorial shows two production-friendly patterns:

1. Convert a web page to Markdown, split it into overlapping chunks, and store the chunks as JSON Lines ready for any vector database.
2. Monitor ecommerce prices — including Shopify stores through their public `products.json` feed — and emit an alert only when a price actually changes.

## Prerequisites

```bash
python -m pip install requests beautifulsoup4 markdownify
```

You need Python 3.10 or newer. No API key is required for the examples below; the hosted Tokyo Data Labs actors mentioned at the end are optional and handle JavaScript-heavy pages, proxies and scheduling for you.

## Part 1: Web page to Markdown for RAG

The key steps are: fetch with a descriptive user agent, remove boilerplate elements, prefer `<main>` or `<article>` over the whole body, then convert what remains to Markdown.

```python
import json
import re
import requests
from bs4 import BeautifulSoup
from markdownify import markdownify as md

HEADERS = {"User-Agent": "rag-tutorial/1.0 (+https://github.com/duskbadger5173/tokyo-data-labs-web-data-apis)"}

def fetch_markdown(url: str) -> str:
    response = requests.get(url, headers=HEADERS, timeout=30)
    response.raise_for_status()
    soup = BeautifulSoup(response.text, "html.parser")
    for tag in soup(["script", "style", "nav", "header", "footer", "aside", "form", "noscript"]):
        tag.decompose()
    main = soup.find("main") or soup.find("article") or soup.body
    markdown = md(str(main), heading_style="ATX", strip=["img"])
    markdown = re.sub(r"\n{3,}", "\n\n", markdown).strip()
    title = soup.title.get_text(strip=True) if soup.title else url
    return f"# {title}\n\nSource: {url}\n\n{markdown}"

def chunk_text(text: str, size: int = 1200, overlap: int = 150):
    """Yield overlapping character chunks, preferring paragraph boundaries."""
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            boundary = text.rfind("\n\n", start, end)
            if boundary > start + size // 2:
                end = boundary
        yield text[start:end].strip()
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)

if __name__ == "__main__":
    urls = ["https://example.com/"]  # replace with your documentation or blog URLs
    with open("chunks.jsonl", "w", encoding="utf-8") as out:
        for url in urls:
            markdown = fetch_markdown(url)
            for index, chunk in enumerate(chunk_text(markdown)):
                record = {"id": f"{url}#{index}", "url": url, "text": chunk}
                out.write(json.dumps(record, ensure_ascii=False) + "\n")
    print("Wrote chunks.jsonl — embed the 'text' field and upsert into your vector store.")
```

Run it with `python rag_markdown.py`. Each line of `chunks.jsonl` is a self-contained record: embed `text`, keep `url` as citation metadata, and use `id` for idempotent upserts so re-crawling a page updates rather than duplicates vectors.

### Practical RAG tips

- **Chunk on structure first.** Split on Markdown headings before falling back to character windows; a chunk that starts mid-table retrieves badly.
- **Keep the source URL in every chunk.** Citations are only trustworthy if each retrieved passage knows where it came from.
- **Re-crawl on a schedule and diff by hash.** Store a SHA-256 of the Markdown; only re-embed pages whose hash changed.
- **JavaScript-heavy pages** return an empty shell to `requests`. Use a headless-browser extractor (for example the hosted Website Content Crawler linked from this repository) and feed its Markdown into the same chunking code.

## Part 2: Ecommerce price monitoring

Shopify stores expose a public catalogue at `/products.json`. That makes price monitoring a simple polling job: fetch, normalise variants to `(product_id, variant_id, price)`, compare with the previous snapshot, and alert on changes.

```python
import json
import os
import requests

HEADERS = {"User-Agent": "price-monitor/1.0"}
SNAPSHOT = "prices.json"

def fetch_shopify_prices(store_url: str) -> dict:
    """Return {variant_id: {title, price, available}} for a Shopify store."""
    prices = {}
    page = 1
    while True:
        response = requests.get(
            f"{store_url.rstrip('/')}/products.json",
            params={"limit": 250, "page": page},
            headers=HEADERS,
            timeout=30,
        )
        response.raise_for_status()
        products = response.json().get("products", [])
        if not products:
            break
        for product in products:
            for variant in product.get("variants", []):
                prices[str(variant["id"])] = {
                    "title": f"{product['title']} — {variant['title']}",
                    "price": float(variant["price"]),
                    "available": bool(variant.get("available", True)),
                }
        page += 1
    return prices

def main(store_url: str) -> None:
    current = fetch_shopify_prices(store_url)
    previous = {}
    if os.path.exists(SNAPSHOT):
        with open(SNAPSHOT, encoding="utf-8") as fh:
            previous = json.load(fh)
    for variant_id, item in current.items():
        old = previous.get(variant_id)
        if old is None:
            print(f"NEW   {item['title']}: {item['price']}")
        elif old["price"] != item["price"]:
            direction = "DOWN" if item["price"] < old["price"] else "UP"
            print(f"{direction:5} {item['title']}: {old['price']} -> {item['price']}")
        elif old["available"] != item["available"]:
            print(f"STOCK {item['title']}: available={item['available']}")
    with open(SNAPSHOT, "w", encoding="utf-8") as fh:
        json.dump(current, fh, ensure_ascii=False, indent=2)
    print(f"Tracked {len(current)} variants from {store_url}")

if __name__ == "__main__":
    main("https://www.allbirds.com")  # replace with any Shopify store
```

Schedule it with cron, GitHub Actions, or n8n. For non-Shopify stores, the same snapshot-and-diff logic works if you replace `fetch_shopify_prices` with a scraper that returns the same dictionary shape — that separation keeps alerting code stable while extraction changes per site.

### Avoiding false alerts

- Compare prices as numbers, not strings, and store the currency alongside the amount.
- Ignore one-off parse failures: only alert when two consecutive runs agree on the new price.
- Respect `robots.txt`, rate limits and each site's terms; poll at a polite interval.

## Putting it together

The two patterns compose well: monitor a catalogue for price or copy changes, and when a product page changes, re-convert it to Markdown and refresh its RAG chunks. Your support bot then answers from current prices instead of stale embeddings.

## Go further

If you want this running in production without maintaining scrapers, proxies and schedulers yourself, Tokyo Data Labs offers ready-made web data APIs and implementation packs:

- **$99 — Starter pack:** https://bailongya.gumroad.com/l/losnqb
- **$199 — Pro pack:** https://bailongya.gumroad.com/l/fgpbnu

Questions or custom extraction needs? Email **bailongya080@gmail.com**.
