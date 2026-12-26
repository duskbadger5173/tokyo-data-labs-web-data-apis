# CleanMD Clipper for Obsidian

Clean clipped Markdown inside Obsidian: strip tracking parameters (`utm_*`, `fbclid`, `gclid`, …), HTML comments, trailing spaces and excess blank lines.

## Free commands
- **Clean current note**
- **Paste cleaned clipboard at cursor**

## Pro — $19 one-time (Gumroad)
- **Batch-clean all notes in vault**
- Buy: https://bailongya.gumroad.com/l/cleanmd-clipper-obsidian  <!-- TODO(owner): confirm permalink after creating the $19 Gumroad product with license keys enabled -->
- After purchase, paste the license key from your Gumroad receipt into **Settings → CleanMD Clipper** and click **Verify**. The plugin verifies it against `POST https://api.gumroad.com/v2/licenses/verify` (`product_permalink` + `license_key`, `increment_uses_count=false`) and rejects refunded / chargebacked purchases.

## Install (manual / BRAT-style)
Copy `manifest.json` and `main.js` into `<vault>/.obsidian/plugins/cleanmd-clipper/`, then enable **CleanMD Clipper** in Settings → Community plugins.

## Support
bailongya080@gmail.com

MIT — Tokyo Data Labs
