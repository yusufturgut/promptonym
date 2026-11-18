/* Promptonym popup. Reads/writes local extension storage only. */
(async function () {
  "use strict";
  const C = globalThis.Promptonym, I = globalThis.PromptonymI18n, St = globalThis.PromptonymStore;
  const $ = (id) => document.getElementById(id);

  let S = await St.loadSettings();
  let lang = I.detectLang(S.lang);
  const T = (k, v) => I.t(lang, k, v);

  // Active tab
  let host = "", supported = false;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = new URL(tab && tab.url ? tab.url : "about:blank");
    host = url.hostname;
    const matches = (chrome.runtime.getManifest().content_scripts || []).flatMap((c) => c.matches);
    supported = matches.some((p) => {
      const rx = new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
      return rx.test(url.href);
    });
  } catch (e) { /* no tab url (e.g. chrome:// page) */ }

  let vault = host ? await St.loadVault(host, S.persistVault) : new C.Vault();

  function render() {
    lang = I.detectLang(S.lang);
    document.documentElement.lang = lang;
    $("lang").value = S.lang || "auto";
    const th = S.theme === "light" || S.theme === "dark" ? S.theme : "";
    if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme;
    const ts = $("theme");
    ts.options[0].textContent = T("themeAuto"); ts.options[1].textContent = T("themeLight"); ts.options[2].textContent = T("themeDark");
    ts.value = S.theme || "auto";
    $("themeLabel").textContent = T("themeLabel");
    $("tagline").textContent = T("appTagline");
    $("host").textContent = host || "—";
    $("siteLabel").textContent = T("enabledHere");
    $("siteOn").checked = supported && S.enabled && !S.disabledSites.includes(host);
    $("siteOn").disabled = !supported;
    $("unsupported").hidden = supported;
    $("unsupported").textContent = T("unsupported");

    $("vaultTitle").textContent = T("vault");
    $("vaultCount").textContent = T("vaultCount", { n: vault.size });
    $("clearVault").textContent = T("clearVault");
    $("clearVault").disabled = !vault.size;
    $("unmaskTitle").textContent = T("unmaskTool");
    $("unmaskHint").textContent = T("unmaskToolHint");
    $("unmaskBtn").textContent = T("restore");
    $("unmaskCopy").textContent = T("copy");

    $("settingsTitle").textContent = T("settings");
    $("modeLabel").textContent = T("mode");
    $("mode").options[0].textContent = T("modeAsk");
    $("mode").options[1].textContent = T("modeAuto");
    $("mode").value = S.mode;
    $("revealLabel").textContent = T("reveal");
    $("reveal").options[0].textContent = T("revealHover");
    $("reveal").options[1].textContent = T("revealInline");
    $("reveal").options[2].textContent = T("revealOff");
    $("reveal").value = S.reveal;
    $("copyLabel").textContent = T("copyUnmask");
    $("copyUnmask").checked = S.copyUnmask;
    $("persistLabel").textContent = T("persist");
    $("persist").checked = S.persistVault;
    $("persistHint").textContent = T("persistHint");

    $("typesTitle").textContent = T("types");
    const box = $("types");
    box.replaceChildren();
    for (const type of Object.keys(C.TYPES)) {
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = S.types[type] !== false;
      cb.addEventListener("change", () => { S.types[type] = cb.checked; save(); });
      const l = document.createElement("label");
      l.append(cb, C.label(type, lang));
      box.append(l);
    }
    $("customTitle").textContent = T("custom");
    $("customHint").textContent = T("customHint");
    $("custom").value = (S.customTerms || []).join("\n");
    $("domainsTitle").textContent = T("domains");
    $("domainsHint").textContent = T("domainsHint");
    $("domains").value = (S.internalDomains || []).join("\n");
    $("privacyLine").textContent = "🔒 " + T("privacyLine");
  }

  async function renderStats() {
    const st = await St.loadStats();
    $("stats").textContent = st.total ? T("stats", { n: st.total }) : "";
  }

  let savedTimer;
  async function save() {
    await St.saveSettings(S);
    $("saved").textContent = T("saved");
    $("saved").hidden = false;
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => ($("saved").hidden = true), 1200);
  }

  const lines = (v) => v.split("\n").map((s) => s.trim()).filter(Boolean);

  $("lang").addEventListener("change", (e) => { S.lang = e.target.value; save(); render(); });
  $("theme").addEventListener("change", (e) => { S.theme = e.target.value; save(); render(); });
  $("siteOn").addEventListener("change", (e) => {
    const set = new Set(S.disabledSites);
    if (e.target.checked) { set.delete(host); S.enabled = true; } else set.add(host);
    S.disabledSites = [...set];
    save();
  });
  $("mode").addEventListener("change", (e) => { S.mode = e.target.value; save(); });
  $("reveal").addEventListener("change", (e) => { S.reveal = e.target.value; save(); });
  $("copyUnmask").addEventListener("change", (e) => { S.copyUnmask = e.target.checked; save(); });
  $("persist").addEventListener("change", async (e) => {
    S.persistVault = e.target.checked;
    await save();
    if (host) await St.saveVault(host, vault, S.persistVault);   // move the vault to the chosen storage
  });
  $("custom").addEventListener("change", (e) => { S.customTerms = lines(e.target.value); save(); });
  $("domains").addEventListener("change", (e) => { S.internalDomains = lines(e.target.value); save(); });
  $("clearVault").addEventListener("click", async () => {
    if (!host) return;
    await St.clearVault(host);
    vault = new C.Vault();
    render();
  });
  $("unmaskBtn").addEventListener("click", () => { $("unmaskOut").value = C.unmask($("unmaskIn").value, vault); });
  $("unmaskCopy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("unmaskOut").value); } catch (e) {}
  });

  render();
  renderStats();
})();
