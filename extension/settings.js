/* Settings + vault storage shared by the content script and the popup.
 * Everything lives in chrome.storage on THIS device. Nothing is synced or uploaded. */
(function (root) {
  "use strict";
  const C = root.Promptonym;

  const DEFAULTS = {
    enabled: true,
    mode: "ask",            // "ask" | "auto"
    reveal: "hover",        // "hover" | "inline" | "off"
    copyUnmask: true,
    persistVault: false,    // false: vault in chrome.storage.session (RAM only)
    disabledSites: [],
    types: {},              // {TYPE: false} to disable
    customTerms: [],
    internalDomains: [],
    lang: "auto",
    theme: "auto",
  };

  const hasChrome = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  const mem = {};

  function area(name) {
    if (!hasChrome) return null;
    if (name === "session" && chrome.storage.session) return chrome.storage.session;
    return chrome.storage.local;
  }

  async function get(areaName, key) {
    const a = area(areaName);
    if (!a) return mem[areaName + ":" + key];
    try { const r = await a.get(key); return r[key]; }
    catch (e) { return mem[areaName + ":" + key]; }   // session storage not exposed (old browser): RAM fallback
  }
  async function set(areaName, key, val) {
    const a = area(areaName);
    mem[areaName + ":" + key] = val;
    if (!a) return;
    try { await a.set({ [key]: val }); } catch (e) { /* RAM fallback already set */ }
  }
  async function remove(areaName, key) {
    const a = area(areaName);
    delete mem[areaName + ":" + key];
    if (!a) return;
    try { await a.remove(key); } catch (e) {}
  }

  async function loadSettings() {
    const s = (await get("local", "cr_settings")) || {};
    return Object.assign({}, DEFAULTS, s, { types: Object.assign({}, s.types || {}) });
  }
  async function saveSettings(s) { await set("local", "cr_settings", s); }

  const vaultKey = (host) => "cr_vault:" + host;

  async function loadVault(host, persist) {
    const data = (await get(persist ? "local" : "session", vaultKey(host)))
      || (await get(persist ? "session" : "local", vaultKey(host)));
    return new C.Vault(data || undefined);
  }
  async function saveVault(host, vault, persist) {
    await set(persist ? "local" : "session", vaultKey(host), vault.toJSON());
    // never leave a copy on disk when persistence is off
    if (!persist) await remove("local", vaultKey(host));
  }
  async function clearVault(host) {
    await remove("session", vaultKey(host));
    await remove("local", vaultKey(host));
  }

  async function bumpStats(items) {
    const st = (await get("local", "cr_stats")) || { total: 0, byType: {} };
    for (const it of items) {
      st.total += 1;
      st.byType[it.type] = (st.byType[it.type] || 0) + 1;   // counts only — never values
    }
    await set("local", "cr_stats", st);
  }
  async function loadStats() { return (await get("local", "cr_stats")) || { total: 0, byType: {} }; }

  function detectOpts(s) {
    return { types: s.types, customTerms: s.customTerms, internalDomains: s.internalDomains };
  }

  root.PromptonymStore = {
    DEFAULTS, loadSettings, saveSettings, loadVault, saveVault, clearVault,
    bumpStats, loadStats, detectOpts, vaultKey,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
