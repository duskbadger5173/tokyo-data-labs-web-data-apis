# CleanMD — Store Listing Copy (Edge Add-ons & Firefox Add-ons)

## Name

CleanMD — Web Page to Markdown

## Short description (≤ 132 characters)

Turn any web page into clean Markdown in one click. Free 15 conversions/day; Pro unlimited, one-time license.

## Category

Productivity

## Detailed description

CleanMD converts the web page you are reading into clean Markdown with one click — headings, links, lists, tables and code blocks preserved; navigation, ads and clutter removed.

Perfect for:

- Saving articles into Obsidian, Notion, or any Markdown notes app
- Documentation and research workflows
- Feeding clean page content into AI tools and RAG pipelines
- Quoting sources with links intact

How it works:

1. Open any article or documentation page.
2. Click the CleanMD toolbar icon, then "Convert this page to Markdown".
3. Copy the Markdown, or download it as a .md file.

Free vs Pro:

- Free: 15 conversions per day.
- CleanMD Pro: unlimited conversions with a one-time $12 license — no subscription, ever. Get it at https://bailongya.gumroad.com/l/cleanmd-pro and paste your license key into the popup to activate.

Private by design:

- Conversion happens locally in your browser; page content is never uploaded.
- No analytics, no tracking, no account.
- Minimal permissions: CleanMD only reads a page when you click its icon, and only contacts Gumroad to verify a Pro license key.

## Keywords / tags

markdown, web clipper, article to markdown, copy as markdown, obsidian, notion, rag, ai, notes, productivity

## Privacy policy URL

https://github.com/duskbadger5173/tokyo-data-labs-web-data-apis/blob/main/browser-extensions/cleanmd/PRIVACY.md

## Support / homepage

- Homepage: https://bailongya.gumroad.com/l/cleanmd-pro
- Support email: bailongya080@gmail.com

## Assets in this folder

- Icon 128×128 (store icon): `icons/icon-128.png` (also 16/32/48 in `icons/`)
- Edge package: `dist/cleanmd-edge.zip`
- Firefox package: `dist/cleanmd-firefox.zip` (includes `browser_specific_settings.gecko`)

## Reviewer notes (for store review)

CleanMD is free with a daily limit of 15 conversions, stored locally. Pro is unlocked by a Gumroad license key verified via POST https://api.gumroad.com/v2/licenses/verify (product_id + license_key); no payment is processed inside the extension. All conversion code is bundled in the package; there is no remote code and no data collection. To test: open any article page, click the CleanMD icon, and click "Convert this page to Markdown".
