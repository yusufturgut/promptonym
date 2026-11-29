/* Promptonym content script.
 * Runs inside AI chat pages, in the extension's isolated world.
 * - Intercepts paste and send; masks personal data before the site ever sees it.
 * - Shows real values back to YOU (hover / inline / copy) without sending them anywhere.
 * This file makes no network requests. */
(function () {
  "use strict";
  if (window.__promptonymLoaded) return;
  window.__promptonymLoaded = true;

  const C = globalThis.Promptonym;
  const I = globalThis.PromptonymI18n;
  const St = globalThis.PromptonymStore;
  const HOST = location.hostname;
  const SITE = HOST.replace(/^www\./, "");

  let S = Object.assign({}, St.DEFAULTS);
  let vault = new C.Vault();
  let lang = I.detectLang("auto");
  const T = (k, v) => I.t(lang, k, v);

  let allowOnce = null;      // normalized text the user explicitly allowed (or that we already masked)
  let selfPaste = false;     // true while we dispatch our own synthetic paste
  let busy = false;          // a dialog is open
  let lastEditor = null;

  const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const enabled = () => S.enabled && !(S.disabledSites || []).includes(HOST);

  // ------------------------------------------------------------------
  // Settings / vault
  // ------------------------------------------------------------------
  async function init() {
    S = await St.loadSettings();
    lang = I.detectLang(S.lang);
    vault = await St.loadVault(HOST, S.persistVault);
    observer.observe(document.body || document.documentElement, { subtree: true, childList: true, characterData: true });
    scheduleReveal();
  }

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(async (changes) => {
      if (changes.cr_settings) {
        S = await St.loadSettings();
        lang = I.detectLang(S.lang);
        if (ui) applyTheme(ui.wrap);
        scheduleReveal();
      }
      const vk = changes[St.vaultKey(HOST)];
      if (vk) {
        if (!vk.newValue) vault = new C.Vault();           // cleared from the popup
        else {
          const nv = new C.Vault(vk.newValue);
          if (nv.size >= vault.size) vault = nv;           // ignore stale echoes of our own writes
        }
        scheduleReveal();
      }
    });
  }

  const saveVault = () => St.saveVault(HOST, vault, S.persistVault);
  const scan = (text) => C.detect(text, St.detectOpts(S));

  // ------------------------------------------------------------------
  // Editors
  // ------------------------------------------------------------------
  const EDITOR_SEL = 'textarea, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';

  function editorOf(node) {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest || (ui && el === ui.host)) return null;
    let ed = el.closest(EDITOR_SEL);
    if (!ed) return null;
    if (ed.tagName === "TEXTAREA") return ed;
    while (ed.parentElement && ed.parentElement.isContentEditable) {
      const up = ed.parentElement.closest(EDITOR_SEL);
      if (!up) break;
      ed = up;
    }
    return ed;
  }

  const readEditor = (ed) => (ed.tagName === "TEXTAREA" ? ed.value : ed.innerText || "");

  function setTextareaValue(ed, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(ed, value);
    ed.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function insertIntoContentEditable(ed, text) {
    let handled = false;
    try {
      const dt = new DataTransfer();
      dt.setData("text/plain", text);
      const ev = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
      selfPaste = true;
      ed.dispatchEvent(ev);
      handled = ev.defaultPrevented;
    } catch (e) { /* ignore */ } finally { selfPaste = false; }
    if (!handled) document.execCommand("insertText", false, text);
  }

  function selectAll(ed) {
    const sel = getSelection();
    const r = document.createRange();
    r.selectNodeContents(ed);
    sel.removeAllRanges();
    sel.addRange(r);
  }

  /** Replace the whole editor content. Returns true if the editor now holds `text`. */
  async function setEditorText(ed, text) {
    ed.focus();
    if (ed.tagName === "TEXTAREA") {
      setTextareaValue(ed, text);
      return norm(ed.value) === norm(text);
    }
    selectAll(ed);
    insertIntoContentEditable(ed, text);
    await sleep(90);
    if (norm(readEditor(ed)) === norm(text)) return true;
    // fallback: plain insertText
    ed.focus();
    selectAll(ed);
    document.execCommand("insertText", false, text);
    await sleep(60);
    return norm(readEditor(ed)) === norm(text);
  }

  function saveSelection(ed) {
    if (ed.tagName === "TEXTAREA") return { start: ed.selectionStart, end: ed.selectionEnd };
    const sel = getSelection();
    if (sel.rangeCount && ed.contains(sel.anchorNode)) return { range: sel.getRangeAt(0).cloneRange() };
    return null;
  }

  async function insertAtSelection(ed, text, saved) {
    ed.focus();
    if (ed.tagName === "TEXTAREA") {
      const v = ed.value;
      const s = saved ? saved.start : v.length;
      const e = saved ? saved.end : v.length;
      setTextareaValue(ed, v.slice(0, s) + text + v.slice(e));
      ed.setSelectionRange(s + text.length, s + text.length);
      return;
    }
    if (saved && saved.range) {
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(saved.range);
    }
    insertIntoContentEditable(ed, text);
  }

  // ------------------------------------------------------------------
  // Send buttons
  // ------------------------------------------------------------------
  function isSendButton(btn) {
    if (!btn || (ui && ui.host.contains(btn))) return false;
    const s = [btn.getAttribute("aria-label"), btn.getAttribute("data-testid"), btn.getAttribute("title"),
      btn.id, typeof btn.className === "string" ? btn.className : ""].join(" ").toLowerCase();
    if (/stop|feedback|share|voice|dictat|attach|upload|search-button|cancel/.test(s)) return false;
    if (/send|submit|gönder|ilet/.test(s)) return true;
    return btn.type === "submit" && !!(btn.form && btn.form.querySelector(EDITOR_SEL));
  }

  function findEditorFor(btn) {
    const form = btn.closest("form");
    if (form) {
      const ed = form.querySelector(EDITOR_SEL);
      if (ed) return editorOf(ed);
    }
    let p = btn.parentElement;
    for (let i = 0; p && i < 8; i++, p = p.parentElement) {
      const ed = p.querySelector(EDITOR_SEL);
      if (ed) return editorOf(ed);
    }
    return lastEditor && lastEditor.isConnected ? lastEditor : null;
  }

  function findSendButton(ed) {
    let p = ed.parentElement;
    for (let i = 0; p && i < 8; i++, p = p.parentElement) {
      const btns = [...p.querySelectorAll('button, [role="button"]')].filter(isSendButton);
      if (btns.length) return btns[btns.length - 1];
    }
    return null;
  }

  async function triggerSend(ed, src) {
    if (src.kind === "submit" && src.form) {
      if (src.form.requestSubmit) src.form.requestSubmit(); else src.form.submit();
      return;
    }
    let btn = src.btn && src.btn.isConnected ? src.btn : findSendButton(ed);
    for (let i = 0; btn && btn.disabled && i < 10; i++) await sleep(100);
    if (btn && !btn.disabled) { btn.click(); return; }
    ed.focus();
    ed.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true,
    }));
  }

  // ------------------------------------------------------------------
  // Flows
  // ------------------------------------------------------------------
  function shouldAllow(text) {
    if (allowOnce !== null && norm(text) === allowOnce) { allowOnce = null; return true; }
    return false;
  }

  async function handleSend(ed, text, res, src) {
    busy = true;
    try {
      let choice;
      if (S.mode === "auto") choice = res.spans.length ? "mask" : "rawWarn";
      else choice = await dialog({ kind: "send", text, res });

      if (choice === "cancel") { ed.focus(); return; }
      if (choice === "raw" || choice === "rawWarn") {
        if (choice === "rawWarn") toast(T("warnToast", { what: res.warnings.map((w) => C.label(w.type, lang)).join(", ") }), "warn");
        allowOnce = norm(text);
        await triggerSend(ed, src);
        return;
      }
      const m = C.mask(text, res.spans, vault);
      await saveVault();
      St.bumpStats(m.items);
      const ok = await setEditorText(ed, m.text);
      if (!ok) {
        try { await navigator.clipboard.writeText(m.text); } catch (e) {}
        toast(lang === "tr"
          ? "Bu editör otomatik düzenlenemedi. Maskeli metin panoya kopyalandı: editörü temizleyip yapıştır."
          : "This editor couldn't be rewritten automatically. The masked text is on your clipboard: clear the box and paste it.", "warn", 7000);
        return;
      }
      allowOnce = norm(readEditor(ed));
      scheduleReveal();
      if (choice === "maskOnly") { toast(T("pressSend")); return; }
      toast(T("maskedToast", { n: m.items.length }));
      await sleep(120);
      await triggerSend(ed, src);
    } finally {
      busy = false;
    }
  }

  // Paste: catch it before the site's editor sees it.
  window.addEventListener("paste", (e) => {
    if (selfPaste || !enabled() || busy) return;
    const ed = editorOf(e.target);
    if (!ed) return;
    const text = e.clipboardData && e.clipboardData.getData("text/plain");
    if (!text) return;
    const res = scan(text);
    if (!res.spans.length) {
      if (res.warnings.length) toast(T("warnToast", { what: res.warnings.map((w) => C.label(w.type, lang)).join(", ") }), "warn");
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    const saved = saveSelection(ed);
    (async () => {
      busy = true;
      try {
        const choice = S.mode === "auto" ? "mask" : await dialog({ kind: "paste", text, res });
        if (choice === "cancel") { ed.focus(); return; }
        if (choice === "raw") { await insertAtSelection(ed, text, saved); return; }
        const m = C.mask(text, res.spans, vault);
        await saveVault();
        St.bumpStats(m.items);
        await insertAtSelection(ed, m.text, saved);
        scheduleReveal();
        toast(T("maskedToast", { n: m.items.length }));
      } finally { busy = false; }
    })();
  }, true);

  // Enter to send
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.keyCode === 229 || !enabled()) return;
    const ed = editorOf(e.target);
    if (!ed) return;
    const text = readEditor(ed);
    if (!text.trim() || shouldAllow(text)) return;
    if (busy) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    const res = scan(text);
    if (!res.spans.length && !res.warnings.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    handleSend(ed, text, res, { kind: "key" });
  }, true);

  // Send button
  function pendingSend(e) {
    if (!enabled()) return null;
    const btn = e.target && e.target.closest && e.target.closest('button, [role="button"]');
    if (!btn || !isSendButton(btn)) return null;
    const ed = findEditorFor(btn);
    if (!ed) return null;
    const text = readEditor(ed);
    if (!text.trim()) return null;
    if (allowOnce !== null && norm(text) === allowOnce) return null;
    const res = scan(text);
    if (!res.spans.length && !res.warnings.length) return null;
    return { btn, ed, text, res };
  }

  ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach((type) =>
    window.addEventListener(type, (e) => {
      if (pendingSend(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true));

  window.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest && e.target.closest('button, [role="button"]');
    if (btn && isSendButton(btn)) {
      const ed = findEditorFor(btn);
      if (ed && shouldAllow(readEditor(ed))) return;
    }
    const p = pendingSend(e);
    if (!p) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!busy) handleSend(p.ed, p.text, p.res, { kind: "click", btn: p.btn });
  }, true);

  window.addEventListener("submit", (e) => {
    if (!enabled()) return;
    const form = e.target;
    const raw = form && form.querySelector && form.querySelector(EDITOR_SEL);
    const ed = raw && editorOf(raw);
    if (!ed) return;
    const text = readEditor(ed);
    if (!text.trim() || shouldAllow(text)) return;
    const res = scan(text);
    if (!res.spans.length && !res.warnings.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!busy) handleSend(ed, text, res, { kind: "submit", form });
  }, true);

  document.addEventListener("focusin", (e) => {
    const ed = editorOf(e.target);
    if (ed) lastEditor = ed;
  }, true);

  // Copy: restore real values into YOUR clipboard
  document.addEventListener("copy", (e) => {
    if (!enabled() || !S.copyUnmask || !vault.size || !e.clipboardData) return;
    const sel = getSelection();
    const text = sel ? sel.toString() : "";
    if (!text || !C.findTokens(text, vault).length) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", C.unmask(text, vault));
    toast(T("copiedToast"));
  }, true);

  // ------------------------------------------------------------------
  // Reveal real values in replies (locally)
  // ------------------------------------------------------------------
  let revealTimer = null;
  function scheduleReveal() {
    clearTimeout(revealTimer);
    revealTimer = setTimeout(applyReveal, 250);
  }

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "PROMPTONYM-UI"]);

  function tokenTextNodes() {
    const out = [];
    if (!document.body) return out;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const v = n.nodeValue;
        if (!v || v.indexOf("_") < 0 || !/_\d/.test(v)) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || SKIP_TAGS.has(p.tagName) || p.isContentEditable) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = w.nextNode())) out.push(n);
    return out;
  }

  const HL = "promptonym";
  function applyReveal() {
    const canHL = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight !== "undefined";
    if (!enabled() || !vault.size || S.reveal === "off") {
      if (canHL) CSS.highlights.delete(HL);
      return;
    }
    const ranges = [];
    for (const node of tokenTextNodes()) {
      const toks = C.findTokens(node.nodeValue, vault);
      if (!toks.length) continue;
      if (S.reveal === "inline") {
        node.nodeValue = C.unmask(node.nodeValue, vault);
      } else {
        for (const t of toks) {
          const r = document.createRange();
          r.setStart(node, t.start);
          r.setEnd(node, t.end);
          ranges.push(r);
        }
      }
    }
    if (canHL) {
      if (ranges.length) CSS.highlights.set(HL, new Highlight(...ranges));
      else CSS.highlights.delete(HL);
    }
  }

  const observer = new MutationObserver((muts) => {
    if (!vault.size || S.reveal === "off") return;
    for (const m of muts) if (!(ui && ui.host.contains(m.target))) { scheduleReveal(); return; }
  });

  // Hover tooltip
  let hoverRAF = 0;
  document.addEventListener("mousemove", (e) => {
    if (S.reveal !== "hover" || !vault.size || !enabled()) return;
    if (hoverRAF) return;
    const x = e.clientX, y = e.clientY;
    hoverRAF = requestAnimationFrame(() => {
      hoverRAF = 0;
      const hit = tokenAt(x, y);
      if (hit) showTip(x, y, hit.token, vault.get(hit.token));
      else hideTip();
    });
  }, { passive: true });

  function tokenAt(x, y) {
    let node, offset;
    if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (!p) return null;
      node = p.offsetNode; offset = p.offset;
    } else if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      if (!r) return null;
      node = r.startContainer; offset = r.startOffset;
    }
    if (!node || node.nodeType !== 3) return null;
    if (node.parentElement && node.parentElement.isContentEditable) return null;
    return C.findTokens(node.nodeValue, vault).find((t) => offset >= t.start && offset <= t.end) || null;
  }

  // ------------------------------------------------------------------
  // UI (closed shadow DOM: page scripts cannot read it)
  // ------------------------------------------------------------------
  let ui = null;
  const STYLE = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .wrap { --bg:#ffffff; --fg:#18181b; --mut:#64646f; --line:#e6e6ea; --line2:#d4d4da; --acc:#4f46e5; --acc2:#4338ca; --soft:#f1f1f4;
      --mint:#14b88a; --mintsoft:#e8f7f1; --mintink:#0b7a5c; --warn:#9a4d07; --warnbg:#fff7eb; --ok:#0b7a5c; }
    @media (prefers-color-scheme: dark) {
      .wrap:not([data-theme="light"]) { --bg:#17181b; --fg:#ececef; --mut:#9d9da8; --line:#27282d; --line2:#34353b; --acc:#8c86ff; --acc2:#a19cff; --soft:#1d1e22;
        --mint:#34d3a6; --mintsoft:#11251f; --mintink:#5fe0bb; --warn:#f1c27a; --warnbg:#251e12; --ok:#5fe0bb; }
    }
    .wrap[data-theme="dark"] { --bg:#17181b; --fg:#ececef; --mut:#9d9da8; --line:#27282d; --line2:#34353b; --acc:#8c86ff; --acc2:#a19cff; --soft:#1d1e22;
        --mint:#34d3a6; --mintsoft:#11251f; --mintink:#5fe0bb; --warn:#f1c27a; --warnbg:#251e12; --ok:#5fe0bb; }
    .back { position: fixed; inset: 0; background: rgba(10,10,14,.45); display: flex; align-items: center; justify-content: center; padding: 16px; animation: fade .12s ease-out; }
    .card { width: min(560px, 100%); max-height: calc(100vh - 32px); overflow: auto; background: var(--bg); color: var(--fg);
      border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 20px 50px rgba(0,0,0,.22); padding: 18px 20px; }
    .head { display: flex; gap: 10px; align-items: center; margin-bottom: 4px; }
    .logo { width: 26px; height: 26px; flex: none; background: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='%237a6bff'/><stop offset='1' stop-color='%234537d6'/></linearGradient></defs><rect width='100' height='100' rx='23' fill='url(%23g)'/><rect x='16' y='20' width='68' height='50' rx='13' fill='%23fff'/><path d='M30 69 27 84 46 69z' fill='%23fff'/><path d='M27 30h8v4.5h-3.5v21H35V60h-8z' fill='%234537d6'/><path d='M73 30h-8v4.5h3.5v21H65V60h8z' fill='%234537d6'/><rect x='40' y='40.5' width='20' height='9' rx='4' fill='%232bd9a8'/></svg>") center / contain no-repeat; }
    h2 { font-size: 16px; margin: 0; font-weight: 650; letter-spacing: -.01em; }
    p { font-size: 13.5px; line-height: 1.5; color: var(--mut); margin: 6px 0 14px; }
    ul { list-style: none; margin: 0 0 12px; padding: 0; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
    li { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 8px; padding: 9px 12px; font-size: 13px; border-top: 1px solid var(--line); align-items: center; }
    li:first-child { border-top: 0; }
    .lbl { color: var(--mut); font-size: 11.5px; display:block; }
    .val { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display:block; }
    .tok { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: var(--mintsoft); color: var(--mintink); padding: 3px 8px; border-radius: 6px; white-space: nowrap; font-weight: 500; }
    li.w { background: var(--warnbg); }
    li.w .tok { background: transparent; color: var(--warn); }
    details { margin: 0 0 14px; font-size: 13px; }
    summary { cursor: pointer; color: var(--mut); }
    pre { white-space: pre-wrap; word-break: break-word; background: var(--soft); border-radius: 10px; padding: 10px 12px; font-size: 12.5px; max-height: 180px; overflow: auto; margin: 8px 0 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--fg); }
    .btns { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
    button { font: inherit; font-size: 13.5px; font-weight: 550; border-radius: 10px; padding: 9px 14px; cursor: pointer; border: 1px solid var(--line2); background: transparent; color: var(--fg); }
    button:hover { background: var(--soft); }
    button.pri { background: var(--acc); border-color: var(--acc); color: #fff; font-weight: 600; }
    button.pri:hover { background: var(--acc2); border-color: var(--acc2); }
    button.ghost { color: var(--mut); }
    button:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
    .note { font-size: 11.5px; color: var(--ok); margin: 14px 0 0; display:flex; gap:7px; align-items:center; }
    .note::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--mint); flex: none; }
    .toasts { position: fixed; right: 16px; bottom: 16px; display: flex; flex-direction: column; gap: 8px; max-width: min(380px, calc(100vw - 32px)); }
    .toast { background: #1f2024; color: #f2f2f4; border-left: 3px solid #34d3a6; padding: 10px 14px; border-radius: 12px; font-size: 13px; line-height: 1.4; box-shadow: 0 8px 24px rgba(0,0,0,.2); animation: up .16s ease-out; }
    .toast.warn { background: var(--warnbg); color: var(--warn); border: 1px solid currentColor; }
    .tip { position: fixed; pointer-events: none; background: #1f2024; color: #fff; padding: 6px 9px; border-radius: 8px; font-size: 12.5px; max-width: 360px; box-shadow: 0 6px 18px rgba(0,0,0,.2); }
    .tip small { display:block; opacity:.7; font-size: 10.5px; }
    @keyframes fade { from { opacity: 0 } }
    @keyframes up { from { opacity: 0; transform: translateY(6px) } }
  `;

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === "class") el.className = attrs[k];
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k]);
    }
    for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
  }

  function applyTheme(wrap) {
    const th = S && (S.theme === "light" || S.theme === "dark") ? S.theme : "";
    if (th) wrap.dataset.theme = th; else delete wrap.dataset.theme;
  }

  function getUI() {
    if (ui && ui.host.isConnected) return ui;
    const host = document.createElement("promptonym-ui");
    host.style.cssText = "all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;";
    const root = host.attachShadow({ mode: "closed" });
    const wrap = h("div", { class: "wrap" });
    applyTheme(wrap);
    root.append(h("style", null, STYLE), wrap);
    const toasts = h("div", { class: "toasts" });
    wrap.append(toasts);
    document.documentElement.append(host);
    ui = { host, root, wrap, toasts, tip: null };
    return ui;
  }

  function toast(msg, kind, ms) {
    const u = getUI();
    const el = h("div", { class: "toast" + (kind ? " " + kind : "") }, msg);
    u.toasts.append(el);
    setTimeout(() => el.remove(), ms || 3800);
  }

  function showTip(x, y, token, value) {
    const u = getUI();
    if (!u.tip) { u.tip = h("div", { class: "tip" }); u.wrap.append(u.tip); }
    u.tip.replaceChildren(h("small", null, "[" + token + "] · Promptonym"), String(value));
    u.tip.style.display = "block";
    const left = Math.min(x + 12, innerWidth - 300);
    u.tip.style.left = Math.max(8, left) + "px";
    u.tip.style.top = (y + 18 + 60 > innerHeight ? y - 52 : y + 18) + "px";
  }
  function hideTip() { if (ui && ui.tip) ui.tip.style.display = "none"; }

  const short = (v) => (v.length > 64 ? v.slice(0, 30) + "…" + v.slice(-20) : v);

  function dialog({ kind, text, res }) {
    return new Promise((resolve) => {
      const u = getUI();
      const hasSpans = res.spans.length > 0;
      const preview = hasSpans ? C.mask(text, res.spans, new C.Vault(vault.toJSON())) : null;

      const done = (v) => { back.remove(); document.removeEventListener("keydown", onKey, true); resolve(v); };
      const onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); done("cancel"); }
      };

      const items = h("ul", null,
        (preview ? preview.items : []).map((it) =>
          h("li", null, h("span", null, h("span", { class: "lbl" }, C.label(it.type, lang)), h("span", { class: "val" }, short(it.value))),
            h("span", { class: "tok" }, "[" + it.token + "]"))),
        res.warnings.map((w) =>
          h("li", { class: "w" }, h("span", null, h("span", { class: "lbl" }, C.label(w.type, lang)), h("span", { class: "val" }, short(w.value))),
            h("span", { class: "tok" }, "⚠"))));

      const btns = [];
      if (hasSpans) {
        if (kind === "send") {
          btns.push(h("button", { class: "ghost", onclick: () => done("cancel") }, T("cancel")));
          btns.push(h("button", { onclick: () => done("raw") }, T("sendAnyway")));
          btns.push(h("button", { onclick: () => done("maskOnly") }, T("maskOnly")));
          btns.push(h("button", { class: "pri", onclick: () => done("mask") }, T("maskSend")));
        } else {
          btns.push(h("button", { class: "ghost", onclick: () => done("cancel") }, T("cancel")));
          btns.push(h("button", { onclick: () => done("raw") }, T("pasteAnyway")));
          btns.push(h("button", { class: "pri", onclick: () => done("mask") }, T("maskPaste")));
        }
      } else {
        btns.push(h("button", { class: "ghost", onclick: () => done("cancel") }, T("cancel")));
        btns.push(h("button", { class: "pri", onclick: () => done("raw") }, kind === "send" ? T("sendAnyway") : T("pasteAnyway")));
      }

      const card = h("div", { class: "card", role: "dialog", "aria-modal": "true", "aria-label": "Promptonym" },
        h("div", { class: "head" }, h("div", { class: "logo", "aria-hidden": "true" }), h("h2", null, hasSpans ? T("found") : T("warnOnly"))),
        h("p", null, hasSpans ? T("foundIntro", { site: SITE }) : T("warnIntro")),
        items,
        hasSpans && res.warnings.length ? h("p", null, T("warnNote")) : null,
        preview ? h("details", null, h("summary", null, T("preview")), h("pre", null, preview.text)) : null,
        h("div", { class: "btns" }, btns),
        h("div", { class: "note" }, T("localNote")));

      const back = h("div", { class: "back", onclick: (e) => { if (e.target === back) done("cancel"); } }, card);
      u.wrap.append(back);
      document.addEventListener("keydown", onKey, true);
      const pri = card.querySelector("button.pri");
      if (pri) pri.focus();
    });
  }

  init();
})();
