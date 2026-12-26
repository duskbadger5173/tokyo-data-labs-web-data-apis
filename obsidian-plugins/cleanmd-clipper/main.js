/* CleanMD Clipper for Obsidian — Tokyo Data Labs
 * Free: clean current note / paste cleaned clipboard.
 * Pro ($19, Gumroad license key): batch-clean every Markdown file in the vault.
 * License verification: POST https://api.gumroad.com/v2/licenses/verify
 */
const { Plugin, PluginSettingTab, Setting, Notice, requestUrl } = require('obsidian');

// TODO(owner): after creating the $19 Gumroad product, confirm this permalink matches it.
const GUMROAD_PRODUCT_PERMALINK = 'cleanmd-clipper-obsidian';
const GUMROAD_PRODUCT_URL = 'https://bailongya.gumroad.com/l/' + GUMROAD_PRODUCT_PERMALINK;
const GUMROAD_VERIFY_URL = 'https://api.gumroad.com/v2/licenses/verify';
const SUPPORT_EMAIL = 'bailongya080@gmail.com';
const DEFAULT_SETTINGS = { licenseKey: '', proVerified: false, verifiedAt: '' };
const TRACKING_PARAMS = /^(utm_|fbclid$|gclid$|dclid$|msclkid$|mc_cid$|mc_eid$|igshid$|ref$|ref_src$|spm$|yclid$)/;

function stripTrackingParams(url) {
  try {
    const u = new URL(url);
    [...u.searchParams.keys()].forEach(k => { if (TRACKING_PARAMS.test(k)) u.searchParams.delete(k); });
    return u.toString();
  } catch (_) { return url; }
}
function cleanMarkdown(md) {
  return md
    .replace(/<!--[^]*?-->/g, '')
    .replace(/\]\((https?:\/\/[^)\s]+)\)/g, (m, url) => '](' + stripTrackingParams(url) + ')')
    .replace(/(https?:\/\/[^\s<>"')\]]+)/g, url => stripTrackingParams(url))
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim() + '\n';
}
async function verifyGumroadLicense(licenseKey) {
  const body = new URLSearchParams({
    product_permalink: GUMROAD_PRODUCT_PERMALINK,
    license_key: licenseKey.trim(),
    increment_uses_count: 'false'
  }).toString();
  const res = await requestUrl({
    url: GUMROAD_VERIFY_URL, method: 'POST', throw: false,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body
  });
  const data = res.json || {};
  const p = data.purchase || {};
  return {
    ok: !!(data.success && !p.refunded && !p.chargebacked && !p.subscription_cancelled_at),
    message: data.message || (data.success ? 'License verified.' : 'License not recognized for this product.')
  };
}
class CleanMdClipperPlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    this.addSettingTab(new CleanMdSettingTab(this.app, this));
    this.addCommand({ id: 'clean-current-note', name: 'Clean current note',
      editorCallback: editor => { editor.setValue(cleanMarkdown(editor.getValue())); new Notice('CleanMD: note cleaned.'); } });
    this.addCommand({ id: 'paste-cleaned-clipboard', name: 'Paste cleaned clipboard at cursor',
      editorCallback: async editor => { editor.replaceSelection(cleanMarkdown(await navigator.clipboard.readText())); } });
    this.addCommand({ id: 'batch-clean-vault', name: 'Pro: batch-clean all notes in vault',
      callback: async () => {
        if (!this.settings.proVerified) { new Notice('CleanMD Pro ($19) required: ' + GUMROAD_PRODUCT_URL, 8000); return; }
        let changed = 0;
        for (const file of this.app.vault.getMarkdownFiles()) {
          const before = await this.app.vault.read(file);
          const after = cleanMarkdown(before);
          if (after !== before) { await this.app.vault.modify(file, after); changed++; }
        }
        new Notice('CleanMD Pro: cleaned ' + changed + ' note(s).');
      } });
  }
  async saveSettings() { await this.saveData(this.settings); }
}
class CleanMdSettingTab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl('h2', { text: 'CleanMD Clipper' });
    containerEl.createEl('p', { text: this.plugin.settings.proVerified
      ? 'Pro license verified' + (this.plugin.settings.verifiedAt ? ' on ' + this.plugin.settings.verifiedAt : '') + '.'
      : 'Free version. Pro ($19 one-time) unlocks batch cleaning: ' + GUMROAD_PRODUCT_URL });
    new Setting(containerEl)
      .setName('Gumroad license key')
      .setDesc('Paste the license key from your Gumroad receipt, then click Verify. Support: ' + SUPPORT_EMAIL)
      .addText(t => t.setPlaceholder('XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX')
        .setValue(this.plugin.settings.licenseKey)
        .onChange(async v => { this.plugin.settings.licenseKey = v; await this.plugin.saveSettings(); }))
      .addButton(b => b.setButtonText('Verify').setCta().onClick(async () => {
        const key = this.plugin.settings.licenseKey.trim();
        if (!key) { new Notice('Enter a license key first.'); return; }
        try {
          const r = await verifyGumroadLicense(key);
          this.plugin.settings.proVerified = r.ok;
          this.plugin.settings.verifiedAt = r.ok ? new Date().toISOString().slice(0, 10) : '';
          await this.plugin.saveSettings();
          new Notice(r.ok ? 'CleanMD Pro unlocked. Thank you!' : 'Verification failed: ' + r.message, 8000);
          this.display();
        } catch (e) { new Notice('Could not reach Gumroad to verify: ' + e.message, 8000); }
      }));
  }
}
module.exports = CleanMdClipperPlugin;
