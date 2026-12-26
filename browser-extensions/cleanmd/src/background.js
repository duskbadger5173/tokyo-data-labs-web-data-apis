// CleanMD background (Edge service worker / Firefox event page).
// Conversion runs locally from the popup; this worker only seeds defaults.
const api = globalThis.browser || globalThis.chrome;
api.runtime.onInstalled.addListener(async () => {
  const today = new Date().toISOString().slice(0, 10);
  const s = await api.storage.local.get(["usageDate", "usageCount"]);
  if (s.usageDate !== today) {
    await api.storage.local.set({ usageDate: today, usageCount: 0 });
  }
});
