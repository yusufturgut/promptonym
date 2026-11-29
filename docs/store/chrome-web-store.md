# Chrome Web Store listing

> First review (v1.0.0) was rejected as keyword spam (Yellow Argon) for listing 13 AI site names in the description. Keep the description to a few examples.

Copy each block into the matching field of the Chrome Web Store Developer Dashboard.

## Package

Upload `dist/promptonym-extension-1.0.0.zip` (built by `./scripts/build.sh`).

## Store listing tab

**Category:** Privacy & Security
**Language:** English

**Summary** (from `manifest.json`, max 132 chars):

```
Stay promptonymous: your personal data gets a pseudonym before it reaches ChatGPT, Gemini or Claude. Restored locally.
```

**Description:**

```
Everything you type into an AI chat goes to the AI company's servers. Your personal data included.

Promptonym catches personal data in your message before you hit send and swaps it for placeholders like [NAME_1] or [PHONE_1]. The AI only ever sees the placeholders. When the reply comes back, the real values reappear, only on your screen.

HOW IT WORKS
1. Paste or type in your AI chat as usual.
2. Promptonym spots names, ID numbers, phone numbers, emails, IBANs, card numbers, API keys and more.
3. Choose "Mask & send". The AI works with placeholders.
4. The answer comes back and the real values are restored locally.

100% LOCAL
• No servers, no accounts, no analytics, no tracking
• No network access at all: the extension contains no network code
• Your data never leaves your device

WORKS ON
Popular AI chat websites such as ChatGPT, Gemini and Claude. The full list is on GitHub.

FREE & OPEN SOURCE (MIT)
Read the code: https://github.com/yusufturgut/promptonym
```

**Store icon:** `extension/icons/icon128.png`

**Screenshots** (1280×800): `docs/store/screenshot-1.png` … `screenshot-5.png`

**Small promo tile** (440×280): `docs/store/promo-small.png`

**Homepage URL:** `https://github.com/yusufturgut/promptonym`
**Support URL:** `https://github.com/yusufturgut/promptonym/issues`

## Privacy practices tab

**Single purpose:**

```
Promptonym detects personal data in the message a user is about to send to an AI chat website and replaces it with placeholders before it is sent, then restores the real values in the reply on the user's screen.
```

**Permission justification: storage**

```
Stores the user's settings and the local "vault" that maps placeholders back to real values (e.g. [NAME_1] → the real name), so replies can be restored. The vault lives in chrome.storage.session (memory only) by default. Nothing is synced or uploaded.
```

**Permission justification: activeTab**

```
When the user clicks the toolbar icon, the popup reads the current tab's address to show whether protection is active on that site and lets the user turn it off for that site.
```

**Host permission justification** (content scripts on the listed AI chat sites):

```
The content script must run on the supported AI chat sites (ChatGPT, Gemini, Claude, etc.) to read the text in the chat input before it is sent, replace personal data with placeholders, and restore the real values in the AI's reply. It runs on no other websites and makes no network requests.
```

**Remote code:** No, I am not using remote code.

**Data usage:** we ticked nothing, since no data leaves the device. Google's user-data FAQ says local-only handling may also need disclosing; if a review asks, tick Personally identifiable info, Financial info, Authentication info, Personal communications and Website content.
Then tick all three certifications (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:** `https://raw.githubusercontent.com/yusufturgut/promptonym/main/PRIVACY.md`
(The github.com/blob URL returned 503 to the store's checker; the raw URL works.)

## Distribution tab

**Visibility:** Public
**Regions:** All regions
**Pricing:** Free
