# Obsidianに保存したMarkdownを整形する方法【Webクリップ編】

Web記事をObsidianにクリップすると、トラッキングパラメータ付きURL（`utm_source=...` など）、HTMLコメント、余分な空行が残りがちです。このガイドでは、保存後のMarkdownを読みやすく整える手順を紹介します。

## 整形でやること
1. **トラッキングパラメータを除去**: `utm_*` / `fbclid` / `gclid` などをURLから外し、共有・引用しやすくする。
2. **HTMLコメントを削除**: クリッパーが埋め込んだコメントを消す。
3. **空行・行末スペースを統一**: 3行以上の連続空行を1行に圧縮する。
4. **リンクを確認**: 整形後に主要リンクが開けるか目視でチェックする。

## プラグインで自動化する
Tokyo Data Labsの **CleanMD Clipper** は、上記の整形をObsidianのコマンドパレットから実行できるプラグインです。

- ソース: https://github.com/duskbadger5173/tokyo-data-labs-web-data-apis/tree/main/obsidian-plugins/cleanmd-clipper
- 無料: 「Clean current note」「Paste cleaned clipboard at cursor」
- Pro（$19 買い切り・Gumroadライセンスキー）: Vault内の全ノートを一括整形
  - 購入: https://bailongya.gumroad.com/l/cleanmd-clipper-obsidian
  - 購入後、Gumroadのレシートにあるライセンスキーを **設定 → CleanMD Clipper** に貼り付けて Verify を押してください。

## インストール（手動）
`manifest.json` と `main.js` を `<Vault>/.obsidian/plugins/cleanmd-clipper/` にコピーし、設定 → コミュニティプラグイン で有効化します。

## サポート
bailongya080@gmail.com

関連: Zapierからn8nへの移行ガイド `jp-content/zapier-kara-n8n-iko-guide.md` ／ 無料の費用計算ツール https://duskbadger5173.github.io/tokyo-data-labs-web-data-apis/zapier-to-n8n-calculator/
