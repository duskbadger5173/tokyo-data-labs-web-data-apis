// CleanMD popup: local DOM -> Markdown, free quota, Gumroad Pro license.
const api = globalThis.browser || globalThis.chrome;
const CFG = globalThis.CLEANMD_CONFIG;
const $ = (id) => document.getElementById(id);
let currentMarkdown = "";
let currentTitle = "page";

// Runs inside the active tab via scripting.executeScript. Self-contained.
function pageToMarkdown() {
  const SKIP = new Set(["SCRIPT","STYLE","NOSCRIPT","IFRAME","SVG","CANVAS","VIDEO","AUDIO","FORM","BUTTON","INPUT","SELECT","TEXTAREA","NAV","FOOTER","HEADER","ASIDE"]);
  const root = document.querySelector("article") || document.querySelector("main") || document.body;
  const clone = root.cloneNode(true);
  clone.querySelectorAll("script,style,noscript,iframe,svg,canvas,video,audio,form,button,input,select,textarea,nav,footer,header,aside,[hidden],[aria-hidden='true']").forEach((n) => n.remove());
  const esc = (s) => s.replace(/([\\`*_\[\]])/g, "\\$1");
  function inline(node) {
    let out = "";
    node.childNodes.forEach((c) => {
      if (c.nodeType === 3) { out += esc(c.textContent.replace(/\s+/g, " ")); return; }
      if (c.nodeType !== 1 || SKIP.has(c.tagName)) return;
      const t = c.tagName;
      if (t === "BR") { out += "  \n"; return; }
      if (t === "CODE") { out += "`" + c.textContent.trim() + "`"; return; }
      if (t === "A") {
        const label = inline(c).trim();
        const href = c.href || "";
        out += label && href && !href.startsWith("javascript:") ? "[" + label + "](" + href + ")" : label;
        return;
      }
      if (t === "IMG") {
        if (c.src) out += "![" + esc(c.alt || "") + "](" + c.src + ")";
        return;
      }
      const inner = inline(c);
      if (t === "STRONG" || t === "B") out += inner.trim() ? "**" + inner.trim() + "**" : "";
      else if (t === "EM" || t === "I") out += inner.trim() ? "*" + inner.trim() + "*" : "";
      else if (t === "DEL" || t === "S") out += inner.trim() ? "~~" + inner.trim() + "~~" : "";
      else out += inner;
    });
    return out;
  }
  function blocks(node, depth) {
    const lines = [];
    node.childNodes.forEach((c) => {
      if (c.nodeType === 3) {
        const t = c.textContent.trim();
        if (t && node === clone) lines.push(esc(t), "");
        return;
      }
      if (c.nodeType !== 1 || SKIP.has(c.tagName)) return;
      const t = c.tagName;
      const head = t.match(/^H([1-6])$/);
      if (head) { lines.push("#".repeat(+head[1]) + " " + inline(c).trim(), ""); }
      else if (t === "P") { const s = inline(c).trim(); if (s) lines.push(s, ""); }
      else if (t === "PRE") { lines.push("```", c.textContent.replace(/\n+$/, ""), "```", ""); }
      else if (t === "BLOCKQUOTE") {
        inline(c).trim().split("\n").forEach((l) => lines.push("> " + l));
        lines.push("");
      } else if (t === "HR") { lines.push("---", ""); }
      else if (t === "UL" || t === "OL") {
        let i = 1;
        c.querySelectorAll(":scope > li").forEach((li) => {
          const marker = t === "OL" ? (i++) + ". " : "- ";
          const sub = li.querySelector(":scope > ul, :scope > ol");
          const copy = li.cloneNode(true);
          copy.querySelectorAll("ul,ol").forEach((n) => n.remove());
          lines.push("  ".repeat(depth) + marker + inline(copy).trim());
          if (sub) lines.push(...blocks(li, depth + 1).filter((l) => l.trim()));
        });
        if (depth === 0) lines.push("");
      } else if (t === "TABLE") {
        const rows = [...c.querySelectorAll("tr")].map((tr) =>
          [...tr.querySelectorAll("th,td")].map((cell) => inline(cell).trim().replace(/\|/g, "\\\\|") || " "));
        if (rows.length) {
          const cols = Math.max(...rows.map((r) => r.length));
          const norm = rows.map((r) => { while (r.length < cols) r.push(" "); return "| " + r.join(" | ") + " |"; });
          lines.push(norm[0], "| " + Array(cols).fill("---").join(" | ") + " |", ...norm.slice(1), "");
        }
      } else if (t === "IMG") { const s = inline(c).trim(); if (s) lines.push(s, ""); }
      else lines.push(...blocks(c, depth));
    });
    return lines;
  }
  const title = (document.title || "Untitled").trim();
  const body = blocks(clone, 0).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const md = "# " + title + "\n\nSource: " + location.href + "\n\n" + body + "\n";
  return { title, markdown: md };
}

function setStatus(msg, kind) {
  const el = $("status");
  el.textContent = msg || "";
  el.className = kind || "";
}

async function getState() {
  const today = new Date().toISOString().slice(0, 10);
  const s = await api.storage.local.get(["usageDate", "usageCount", "licenseKey", "isPro"]);
  if (s.usageDate !== today) {
    s.usageDate = today; s.usageCount = 0;
    await api.storage.local.set({ usageDate: today, usageCount: 0 });
  }
  return s;
}

async function refresh() {
  const s = await getState();
  const badge = $("planBadge");
  badge.textContent = s.isPro ? "Pro" : "Free";
  badge.classList.toggle("pro", !!s.isPro);
  $("usage").textContent = s.isPro
    ? "Pro active: unlimited conversions."
    : "Free plan: " + Math.max(0, CFG.freeDailyLimit - (s.usageCount || 0)) + " of " + CFG.freeDailyLimit + " conversions left today.";
  $("proSection").style.display = s.isPro ? "none" : "";
  return s;
}

async function convert() {
  setStatus("");
  const s = await refresh();
  if (!s.isPro && (s.usageCount || 0) >= CFG.freeDailyLimit) {
    setStatus("Daily free limit reached (" + CFG.freeDailyLimit + "/day). Activate Pro for unlimited conversions.", "error");
    return;
  }
  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    if (!tab || !/^https?:/.test(tab.url || "")) {
      setStatus("Open a normal web page (http/https) and try again.", "error");
      return;
    }
    const results = await api.scripting.executeScript({ target: { tabId: tab.id }, func: pageToMarkdown });
    const result = results && results[0] && results[0].result;
    if (!result || !result.markdown) throw new Error("No content found on this page.");
    currentMarkdown = result.markdown;
    currentTitle = result.title || "page";
    $("output").value = currentMarkdown;
    $("copyBtn").disabled = false;
    $("downloadBtn").disabled = false;
    if (!s.isPro) {
      await api.storage.local.set({ usageCount: (s.usageCount || 0) + 1 });
    }
    await refresh();
    setStatus("Done — " + currentMarkdown.length.toLocaleString() + " characters of Markdown.", "ok");
  } catch (err) {
    setStatus("Could not convert this page: " + (err && err.message ? err.message : err), "error");
  }
}

async function verifyLicense(licenseKey) {
  const body = new URLSearchParams({
    product_id: CFG.gumroadProductId,
    license_key: licenseKey,
    increment_uses_count: "false"
  });
  const res = await fetch(CFG.gumroadVerifyUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString()
  });
  const data = await res.json().catch(() => ({}));
  if (!data.success) return { ok: false, message: data.message || "License key not recognized." };
  const p = data.purchase || {};
  if (p.refunded || p.chargebacked || p.disputed) {
    return { ok: false, message: "This license was refunded or disputed." };
  }
  return { ok: true };
}

async function activate() {
  const key = $("licenseInput").value.trim();
  if (!key) { setStatus("Paste your Gumroad license key first.", "error"); return; }
  setStatus("Verifying license with Gumroad...");
  try {
    const r = await verifyLicense(key);
    if (!r.ok) { setStatus(r.message, "error"); return; }
    await api.storage.local.set({ licenseKey: key, isPro: true });
    await refresh();
    setStatus("Pro activated. Unlimited conversions unlocked.", "ok");
  } catch (err) {
    setStatus("Verification failed (network). Check your connection and retry.", "error");
  }
}

$("convertBtn").addEventListener("click", convert);
$("activateBtn").addEventListener("click", activate);
$("buyLink").href = CFG.gumroadProductUrl;
$("copyBtn").addEventListener("click", async () => {
  await navigator.clipboard.writeText(currentMarkdown);
  setStatus("Markdown copied to clipboard.", "ok");
});
$("downloadBtn").addEventListener("click", () => {
  const name = currentTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "page";
  const url = URL.createObjectURL(new Blob([currentMarkdown], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = url; a.download = name + ".md"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
refresh();
