# Tokyo Data Labs — Web Data APIs

**BOOTH:** [n8n Workflow Pack](https://tokyo-data-labs.booth.pm/items/9525679) · [Price & Restock Monitor](https://tokyo-data-labs.booth.pm/items/9525721) · [Obsidian AI Clipper](https://tokyo-data-labs.booth.pm/items/9525740)

## 🚀 n8n Templates (import-ready JSON)

| Template | What it does | Import |
|---|---|---|
| **RAG Markdown** | URL → clean Markdown for chunking / vector stores | [01-rag-web-to-markdown.json](n8n-templates/01-rag-web-to-markdown.json) |
| **E-commerce Price Alert** | Hourly product-page check → email on price change | [02-ecommerce-price-change-alert.json](n8n-templates/02-ecommerce-price-change-alert.json) |
| **B2B Domain → Sheets/CSV** | Domain intel → Google Sheets + CSV export | [03-b2b-domain-to-sheets-csv.json](n8n-templates/03-b2b-domain-to-sheets-csv.json) |

**MCP endpoint:** `https://tokyo-data-labs-api.bailongya080.workers.dev/mcp` · **RapidAPI:** https://rapidapi.com/user/bailongya080 · **Apify:** https://apify.com/tokyo-data-labs · **Gumroad:** [$99 rush](https://bailongya.gumroad.com/l/losnqb) / [$199 rush](https://bailongya.gumroad.com/l/fgpbnu) / [$299 done-for-you n8n + custom data pipeline (72h)](https://bailongya.gumroad.com/l/gvrjvp) · **Urgent custom scraper:** bailongya080@gmail.com

## Quick links / 速查表

| Platform | Product | Link |
|---|---|---|
| RapidAPI R1 | Japan Business & Data Normalizer API | https://rapidapi.com/%E7%83%9F%E7%81%B0%E7%BC%B8%E4%B8%8D%E5%90%88%E6%A0%BC/api/japan-business-data-normalizer-api |
| RapidAPI R2 | Invoice & Receipt Structured JSON Parser API | https://rapidapi.com/%E7%83%9F%E7%81%B0%E7%BC%B8%E4%B8%8D%E5%90%88%E6%A0%BC/api/invoice-receipt-structured-json-parser-api |
| RapidAPI R3 | Cross-Border E-Commerce Landed Cost & Profit API | https://rapidapi.com/%E7%83%9F%E7%81%B0%E7%BC%B8%E4%B8%8D%E5%90%88%E6%A0%BC/api/cross-border-e-commerce-landed-cost-profit-api |
| RapidAPI R4 | Clean Web-to-Markdown RAG Extractor API | https://rapidapi.com/%E7%83%9F%E7%81%B0%E7%BC%B8%E4%B8%8D%E5%90%88%E6%A0%BC/api/clean-web-to-markdown-rag-extractor-api |
| RapidAPI R5 | B2B Domain Tech Stack & Public Contacts API | https://rapidapi.com/%E7%83%9F%E7%81%B0%E7%BC%B8%E4%B8%8D%E5%90%88%E6%A0%BC/api/b2b-domain-tech-stack-public-contacts-api |
| RapidAPI R6-R10 bundle | Tokyo Data Labs Utilities API (Email/Web/FX/PDF/Site Audit) | https://rapidapi.com/%E7%83%9F%E7%81%B0%E7%BC%B8%E4%B8%8D%E5%90%88%E6%A0%BC/api/tokyo-data-labs-utilities-api |
| Apify | SaaSHub Software Alternatives Scraper | https://apify.com/tokyo-data-labs/saashub-software-alternatives-scraper |
| Apify | B2B Website Tech Stack & Contact Scanner | https://apify.com/tokyo-data-labs/b2b-website-tech-stack-contact-scanner |
| Apify | Ecommerce Price Change Diff Monitor | https://apify.com/tokyo-data-labs/ecommerce-price-change-diff-monitor |
| Apify | Website SEO & Broken Links Audit API | https://apify.com/tokyo-data-labs/website-seo-broken-links-audit-api |
| Apify | AI Clean Markdown Web Extractor | https://apify.com/tokyo-data-labs/ai-clean-markdown-web-extractor |
| Apify | EU/US Website Compliance & Security Scanner | https://apify.com/tokyo-data-labs/eu-us-website-compliance-security-scanner |
| Gumroad rush | $99 urgent delivery | https://bailongya.gumroad.com/l/losnqb |
| Gumroad rush | $199 urgent delivery | https://bailongya.gumroad.com/l/fgpbnu |
| Gumroad | CleanMD Pro $12 | https://bailongya.gumroad.com/l/cleanmd-pro |
| Gumroad | Obsidian CleanMD Clipper Pro $19 | https://bailongya.gumroad.com/l/cleanmd-clipper-obsidian |
| 计算器 | Zapier to n8n Calculator | https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/zapier-to-n8n-calculator/ |
| Email | Contact | bailongya080@gmail.com |




Japan & Shopify web data APIs on [Apify](https://apify.com/tokyo-data-labs). **$0.005 / item**, MCP & n8n ready. Clean structured JSON for AI agents, lead generation, market research and automation — no scrapers to maintain.

| API | What you get | Price | Try |
|---|---|---|---|
| SUUMO Japan Real Estate | Rental & sale listings: price, layout, station, URL | $0.005/item | [Try](https://apify.com/tokyo-data-labs/suumo-japan-real-estate-scraper) |
| Tabelog Japan Restaurants | Ratings, genres, stations, local-lead data | $0.005/item | [Try](https://apify.com/tokyo-data-labs/tabelog-japan-restaurants-scraper) |
| Japan Government Tenders & Subsidies | JGrants + KKJ tenders, awards, subsidies | $0.005/item | [Try](https://apify.com/tokyo-data-labs/japan-government-tenders-subsidies) |
| Shopify Product, Price & Stock Monitor | Products, prices, stock availability | $0.005/item | [Try](https://apify.com/tokyo-data-labs/shopify-product-price-stock-monitor) |

## 1. SUUMO Japan Real Estate & Rental Listings API

[![Try on Apify](https://img.shields.io/badge/Try%20on-Apify-blue)](https://apify.com/tokyo-data-labs/suumo-japan-real-estate-scraper)

Scrape SUUMO Japan real estate and rental listings with prices, layouts, stations and URLs. **Pricing: $0.005/item.**

Sample output shape (see the Actor page for the exact schema):

```json
{"title": "Example listing", "price": "...", "layout": "2LDK", "station": "...", "url": "https://suumo.jp/..."}
```

## 2. Tabelog Japan Restaurants, Ratings & Local Leads API

[![Try on Apify](https://img.shields.io/badge/Try%20on-Apify-blue)](https://apify.com/tokyo-data-labs/tabelog-japan-restaurants-scraper)

Scrape Tabelog Japan restaurants with ratings, genres, stations and local lead data. **Pricing: $0.005/item.**

```json
{"name": "Example restaurant", "rating": 3.5, "genre": "...", "station": "...", "url": "https://tabelog.com/..."}
```

## 3. Japan Government Tenders & Subsidies API (JGrants + KKJ)

[![Try on Apify](https://img.shields.io/badge/Try%20on-Apify-blue)](https://apify.com/tokyo-data-labs/japan-government-tenders-subsidies)

Japan government tenders, awards, subsidies and company enrichment in one API. **Pricing: $0.005/item.**

```json
{"title": "Example tender", "organization": "...", "deadline": "...", "url": "https://..."}
```

## 4. Shopify Store Product, Price & Stock Monitor API

[![Try on Apify](https://img.shields.io/badge/Try%20on-Apify-blue)](https://apify.com/tokyo-data-labs/shopify-product-price-stock-monitor)

Monitor Shopify store products, prices and stock availability. **Pricing: $0.005/item.**

```json
{"title": "Example product", "price": "...", "available": true, "url": "https://.../products/..."}
```

## Use with MCP (Claude, ChatGPT & other AI clients)

Add these Actors as tools via the Apify MCP server, then call them from your MCP client:

- https://apify.com/tokyo-data-labs/suumo-japan-real-estate-scraper
- https://apify.com/tokyo-data-labs/tabelog-japan-restaurants-scraper
- https://apify.com/tokyo-data-labs/japan-government-tenders-subsidies
- https://apify.com/tokyo-data-labs/shopify-product-price-stock-monitor

## Use with n8n

Use the Apify node (or an HTTP Request node calling the Apify API) in n8n, select one of the Actors above, and pipe the JSON dataset into Sheets, Slack, your CRM or an LLM step.

## Pricing

All four APIs: **$0.005 per item** returned. Start small, scale only when the data proves useful.

## Links

- Apify profile: https://apify.com/tokyo-data-labs
- Issues & requests: use this repository's Issues tab.

Please respect each source site's terms and applicable law when using the data.


## Tutorials

- [Turn Any Web Page into Clean Markdown for RAG — and Monitor Ecommerce Prices with Python](tutorials/01-rag-web-to-markdown-and-ecommerce-price-monitoring.md)
- [B2B Lead Enrichment: Detect a Company's Tech Stack and Contacts — then Parse Invoices to JSON with Python](tutorials/02-b2b-tech-stack-contacts-and-invoice-to-json.md
  )


## Free pricing calculators

- [Zapier to n8n Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/zapier-to-n8n-calculator/)
- [Make vs n8n Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/make-vs-n8n-pricing-calculator/)
- [Make vs Zapier Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/make-vs-zapier-pricing-calculator/)
- [Railway vs Vercel Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/railway-vs-vercel-pricing-calculator/)
- [Supabase vs Railway Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/supabase-vs-railway-pricing-calculator/)
- [Vercel vs Netlify Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/vercel-vs-netlify-pricing-calculator/)
- [Resend vs SendGrid Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/resend-vs-sendgrid-pricing-calculator/)
- [Airtable vs Notion Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/airtable-vs-notion-pricing-calculator/)
- [Notion Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/notion-pricing-calculator/)

- [Airtable Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/airtable-pricing-calculator/)
- [Resend Pricing Calculator](https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/resend-pricing-calculator/)

## Free lite templates

Free lite templates (budget / invoice / resume): https://bailongya.gumroad.com

Apify store: https://apify.com/tokyo-data-labs

