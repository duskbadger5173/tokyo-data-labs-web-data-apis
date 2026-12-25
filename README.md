# Tokyo Data Labs — Web Data APIs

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
