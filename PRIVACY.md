# Privacy Policy

_Last updated: 2026-11-17_

**Short version: Promptonym does not collect, store, transmit or sell any data. There is no Promptonym server.**

Promptonym is open-source software that runs entirely on your device. This document explains exactly what happens to the text you type, so you can verify it instead of trusting it.

## 1. What we collect

Nothing. Promptonym has:

- no backend, database or user accounts,
- no analytics, telemetry, crash reporting or error tracking,
- no cookies, fingerprinting or advertising identifiers,
- no third-party scripts, fonts, CDNs or trackers.

The maintainers never see your prompts, your personal data, your settings or even whether you use the software.

## 2. Browser extension

| Data | Where it is kept | How long |
|---|---|---|
| Text you paste or type | Read in memory by the content script to detect personal data; never stored | Only while it is being checked |
| **Vault** (placeholder → real value, e.g. `[NAME_1] → Ahmet Yılmaz`) | `chrome.storage.session` — **in RAM only**, scoped per site | Until you close the browser or press *Clear vault*. If you turn on *Keep the vault after browser restart*, it is saved in `chrome.storage.local` on your disk until you clear it. |
| Settings (mode, data types, custom terms, internal domains, disabled sites, language) | `chrome.storage.local` on your device | Until you change them or remove the extension |
| Statistics | `chrome.storage.local`: a **count** of masked values per type. Never the values. | Until you remove the extension |

**Network:** the extension requests no host permissions and contains no network code (`fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`). Its extension pages run under a Content-Security-Policy with `connect-src 'none'`. It cannot send anything anywhere.

**Permissions it asks for, and why:**

- `storage` — to keep your settings and the vault (see above).
- `activeTab` — so the popup can show which site you're on when *you* click the toolbar icon.
- Content-script access to the listed AI chat sites — to check text in their chat box before it is sent. It does not run on any other website.

`chrome.storage.sync` is **not** used, so nothing is synced to your Google/Microsoft account.

**What the AI site receives:** the masked text you choose to send (e.g. `Reply to [NAME_1]`). If you choose *Send as is*, the original text is sent — that is your decision, made in the dialog.

**Showing real values in replies:** by default (*On hover*), real values are shown in a tooltip inside a closed Shadow DOM that the chat site's scripts cannot read; the site's page keeps the placeholders. If you choose *Inline in the page*, real values are written into the page you are viewing, which means that site's own scripts could technically read them. Choose *On hover* if that matters to you.

## 3. Web app

| Data | Where it is kept | How long |
|---|---|---|
| Chat messages and the vault | JavaScript memory of the open tab | Until you reload/close the tab or press *New chat* / *Clear vault* |
| Settings (endpoint URL, model name, options) | `localStorage` of the page's origin | Until you clear site data |
| API key (optional) | Memory only; `localStorage` **only** if you tick *Remember the key* | Tab lifetime, or until you untick / clear site data |

**Network:** the page only connects to the model endpoint **you** enter. The masked conversation is sent there directly from your browser. No request goes to the maintainers or to any third party. The page's Content-Security-Policy forbids loading scripts, styles, fonts or images from other origins.

The optional *2nd detection layer* sends the **unmasked** text to your model so it can find names. To prevent accidental leaks, it is refused unless the endpoint is `localhost` or a private-network address (10.x, 172.16–31.x, 192.168.x, `*.local`).

If you use the GitHub Pages copy, GitHub serves the static files and may keep standard web-server logs (IP address, user agent) under [GitHub's privacy statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement). Your prompts are never sent to GitHub. To avoid even that, run the page from your own computer.

## 4. Third parties

Promptonym does not share data with anyone. The AI service you use (OpenAI, Google, Anthropic, …) or the model endpoint you configure receives whatever you send it, under **their** privacy policy — with Promptonym, that is the masked version.

## 5. Children

Promptonym collects no data from anyone, including children.

## 6. Changes

Changes to this policy are made in this file and are visible in the repository's history.

## 7. Contact

Open an issue in the repository. For security matters, see [SECURITY.md](SECURITY.md).

---

## Türkçe özet

- **Hiçbir veri toplamıyoruz.** Sunucu, hesap, analitik, çerez ya da üçüncü taraf script yok.
- **Eklenti:** yer tutucu ↔ gerçek değer eşleşmesi (*kasa*) `chrome.storage.session` içinde, yani **sadece RAM'de** durur ve tarayıcı kapanınca silinir. Diske yazma sadece sen açarsan olur. Ayarlar cihazında (`chrome.storage.local`) kalır; senkronize edilmez. Eklentinin ağ izni ve ağ kodu yoktur.
- **Web sürümü:** sohbet ve kasa sekmenin belleğindedir, sekme kapanınca/yenilenince silinir. Ayarlar tarayıcının `localStorage`'ında kalır. Sayfa sadece **senin** girdiğin model adresine bağlanır.
- Yapay zekâ servisine giden şey, senin onayladığın **maskeli** metindir.
