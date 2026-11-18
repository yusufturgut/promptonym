# Security

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Use GitHub's
[private vulnerability reporting](../../security/advisories/new) for this repository instead.
Include steps to reproduce and, if possible, a synthetic example (never real personal data).
You can expect an acknowledgement within a few days.

## Design principles

1. **No server, no secrets to steal.** There is no backend and no database. A compromise of the maintainers cannot leak user data that was never collected.
2. **Least privilege.** The extension asks only for `storage` and `activeTab`, and runs content scripts only on the listed AI chat sites. It has no host permissions and no network code; extension pages use `connect-src 'none'`.
3. **Isolated world.** The content script runs in the browser's isolated world. Page scripts cannot call into it or read its variables (including the vault).
4. **Closed Shadow DOM UI.** Dialogs and the reveal tooltip are rendered inside a closed shadow root, so the chat site's scripts cannot read the real values shown there.
5. **Memory by default.** The vault lives in `chrome.storage.session` (RAM) or tab memory. Disk persistence is opt-in.
6. **No `innerHTML` with user data.** All UI is built with `textContent` / DOM APIs, so pasted text cannot inject markup.
7. **Strict CSP in the web app.** `script-src 'self'`, no inline scripts, no third-party origins; `connect-src` only allows the HTTP(S) endpoint the user enters.
8. **No dependencies, no build step.** Nothing to supply-chain. The code that touches your data is a few hundred readable lines.
9. **Fail closed on send.** If Promptonym cannot rewrite a site's editor, it blocks the send and puts the masked text on your clipboard rather than letting the original through.

## Threat model

**Promptonym protects against:** accidentally sending personal data, credentials or internal hostnames to an AI provider through the supported chat boxes or the web app.

**Promptonym does _not_ protect against:**

- **Data the detector misses.** Detection is rule-based (plus an optional local LLM). Unusual names without context, free-form addresses, or data in other languages may slip through. Review the preview for highly sensitive content.
- **What you explicitly allow.** *Send as is* / *Paste as is* sends the original.
- **File uploads, images, screenshots and voice input.** Only text typed or pasted into the chat box is checked.
- **Context leakage.** Masking hides values, not meaning. "The CEO of a 3-person startup in Kars" can still identify someone.
- **A compromised device or browser**, malicious extensions with broader permissions, or a malicious build of Promptonym. Install from this repository or an official store listing only.
- **Sites changing their UI.** If a chat site changes how its editor or send button works, interception may stop working until Promptonym is updated. The unit tests cover detection; site integration is best-effort.
- **"Inline" reveal mode.** In that mode real values are written into the chat site's page, where its scripts could read them. The default *hover* mode avoids this.
- **Remote endpoints in the web app.** If you point the web app at a cloud API, the provider sees everything except the masked values.

## Verifying the claims yourself

- **Extension:** open `chrome://extensions` → Promptonym → *Inspect views: service worker*, and the DevTools of a chat tab → *Network*. Send a masked message: no request originates from the extension. Search the source for `fetch(` — the extension folder contains none.
- **Web app:** DevTools → *Network*. The only outgoing requests after load are to your model endpoint, and their payloads contain placeholders.
- **Mock model:** `python3 tests/mock_llm.py` prints every request body it receives.
