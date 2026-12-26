# CleanMD — One-Click Web Page to Markdown

![CleanMD icon](icons/icon-128.png)

CleanMD turns the web page you are reading into clean Markdown with one click — headings, links, lists, tables and code blocks preserved; navigation, ads and clutter removed. Built for notes, documentation, and feeding content into AI tools and RAG pipelines.

- **Free:** 15 conversions per day, copy or download as `.md`
- **CleanMD Pro:** unlimited conversions, **$12 one-time** (no subscription) — [get it on Gumroad](https://bailongya.gumroad.com/l/cleanmd-pro)
- **Browsers:** Microsoft Edge and Firefox, Manifest V3
- **Private by design:** conversion happens locally in your browser; page content is never uploaded (see [PRIVACY.md](PRIVACY.md))

## Download

| Browser | Package |
| --- | --- |
| Microsoft Edge | [`dist/cleanmd-edge.zip`](dist/cleanmd-edge.zip) |
| Firefox | [`dist/cleanmd-firefox.zip`](dist/cleanmd-firefox.zip) |

## Install (developer / sideload)

**Edge:** download `cleanmd-edge.zip`, unzip it, open `edge://extensions`, enable **Developer mode**, click **Load unpacked**, and select the unzipped folder.

**Firefox:** download `cleanmd-firefox.zip`, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select the zip. (For permanent installation, the same zip is the package submitted to Mozilla Add-ons.)

## Activate Pro

1. Buy CleanMD Pro on Gumroad ($12, one-time): https://bailongya.gumroad.com/l/cleanmd-pro
2. Copy the license key from your Gumroad receipt / library.
3. Open the CleanMD popup, paste the key, and click **Activate**. The key is verified against `https://api.gumroad.com/v2/licenses/verify`; unlimited conversions unlock immediately.

## How it works

Click the CleanMD toolbar icon, then **Convert this page to Markdown**. CleanMD reads the main article content of the active tab (`article` / `main` when present), strips scripts, navigation, forms and other clutter, and renders Markdown locally. Copy it or download a `.md` file named after the page title.

Permissions are minimal: `activeTab` + `scripting` (read the page only when you click), `storage` (daily free counter and your license key), and host access to `api.gumroad.com` only (license verification). No analytics, no tracking, no remote code.

## Build from source

```bash
python3 build.py   # writes dist/cleanmd-edge.zip, dist/cleanmd-firefox.zip and icons/
```

Standard library only — no dependencies, no build cost. Source lives in `src/` (`manifest.edge.json`, `manifest.firefox.json` with `browser_specific_settings.gecko`, `popup.html/css/js`, `background.js`, `config.js`).

## Support

Questions or a page that converts badly? Email **bailongya080@gmail.com** with the page URL.
