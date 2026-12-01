<p align="center">
  <img src="docs/logo.png" width="96" alt="Promptonym logo">
</p>

<h1 align="center">Promptonym</h1>

<p align="center"><i>Stay promptonymous.</i></p>

<p align="center">
  <b>Use ChatGPT, Gemini, Claude & co. without handing over your personal data.</b><br>
  Personal data is swapped for placeholders <i>before</i> it leaves your browser — and swapped back when the answer arrives.<br>
  100% local · no servers · no accounts · no analytics · open source (MIT)
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/promptonym-%E2%80%94-private-ai-c/hikponggjppmjlacokafhnpjodkfnfle"><img src="https://img.shields.io/badge/Add_to_Chrome-Chrome_Web_Store-5b4ee8?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Add to Chrome from the Chrome Web Store" height="40"></a><br>
  <sub>Chrome · Brave · Edge · Opera · Arc — or <a href="https://github.com/yusufturgut/promptonym/releases/latest/download/promptonym-extension.zip">download the zip</a> and <a href="#-browser-extension">load it yourself</a></sub>
</p>

<p align="center">
  <a href="#-browser-extension">Browser extension</a> ·
  <a href="#-web-app-local-model-or-your-own-api-key">Web app (local model or your own API key)</a> ·
  <a href="PRIVACY.md">Privacy</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="#-türkçe">Türkçe</a>
</p>

---

<p align="center">
  <a href="docs/demo/promptonym-demo-en.mp4"><img src="docs/demo/promptonym-thumbnail-en.png" width="480" alt="Promptonym demo video"></a><br>
  <sub>▶ <a href="docs/demo/promptonym-demo-en.mp4">Watch the 37-second demo</a> · <a href="docs/demo/promptonym-demo-tr.mp4">Türkçe</a></sub>
</p>

## Why

Every day people paste customer e-mails, contracts, CVs, logs and code into public AI chatbots. Those prompts contain names, ID numbers, phone numbers, IBANs, API keys and passwords — and once sent, they live on someone else's servers.

Banning AI doesn't work. **Promptonym lets you keep using it while your data stays with you.**

**Prompt + pseudonym = Promptonym.** Every piece of personal data in your prompt gets a pseudonym (`[NAME_1]`, `[IBAN_1]` …) before it is sent. The AI works with the pseudonyms; when the answer comes back, you see the real values again — only on your screen. In privacy law this technique is called *pseudonymisation* (GDPR Art. 4(5), KVKK). You stay **promptonymous**.

```
 You type:      "Reply to Ahmet Yılmaz (TCKN 10000000146, 0532 123 45 67) about IBAN TR33 0006 1005 1978 6457 8413 26"
 The AI sees:   "Reply to [NAME_1] (TCKN [TR_ID_1], [PHONE_1]) about IBAN [IBAN_1]"
 AI answers:    "Dear [NAME_1], regarding the charge on [IBAN_1] …"
 You see:       "Dear Ahmet Yılmaz, regarding the charge on TR33 0006 1005 1978 6457 8413 26 …"
```

## Two ways to use it

| | 🧩 Browser extension | 🌐 Web app |
|---|---|---|
| Works on | chatgpt.com, gemini.google.com, claude.ai, Copilot, DeepSeek, Perplexity, Mistral, Grok, Poe, HuggingChat, Qwen, Meta AI, AI Studio | Any OpenAI-compatible endpoint: **Ollama, LM Studio, llama.cpp, Jan**, vLLM, or a cloud API with your own key |
| How | Intercepts paste & send in the site's chat box | Its own chat UI + a "Mask & Restore" tool |
| Network access | **None** (no host permissions, no `fetch`) | Only to the endpoint *you* configure |
| Best for | Everyday use of public chatbots | Local models, your own API key, copy-paste workflows |

### Which one should I use?

| Your situation | Use | What the AI provider sees |
|---|---|---|
| You use **ChatGPT, Gemini or Claude** in the browser (free or paid plan) | 🧩 **Extension** | Masked text only |
| You have an **API key** (OpenAI, Gemini, OpenRouter, …) | 🌐 **Web app → Chat**, cloud preset | Masked text only |
| **Nothing** may leave your computer | 🌐 **Web app → Chat** with a **local model** (Ollama, LM Studio, …) | Nothing, there is no provider |
| You can't install anything | 🌐 **Web app → Mask & Restore**, then copy-paste into any AI tool | Masked text only |

> **A chat subscription is not an API key.** ChatGPT Plus, Gemini Advanced or Claude Pro only work on their own websites and apps, so they can't be plugged into the web app; use the extension there. API keys are a separate, pay-per-use product from each provider.

## What it detects

**Stage 1 — rules, always on, no AI.** Patterns plus algorithmic validation (check digits, mod-97, Luhn, real calendar dates, IP ranges, Turkish province and area codes), a name dictionary and context words. It runs in well under a millisecond and is what the tests measure.
**Stage 2 — optional, experimental (web app only).** Your *local* LLM double-checks for names and addresses the rules missed. Off by default.

| Type | How | Placeholder |
|---|---|---|
| Person names | Turkish + English name dictionary, context (`Sayın`, `Dear`, `Name:`, `… adlı`), optional Stage 2 | `[NAME_1]` |
| Street addresses | Turkish (`Mah. … No: …`) and English (`12 Baker Street`) patterns | `[ADDRESS_1]` |
| E-mail | Pattern | `[EMAIL_1]` |
| Phone numbers | Turkish mobile, Turkish landline (**validated area codes**, 0850/0444 ignored), international E.164 | `[PHONE_1]` |
| Turkish ID (TCKN) | **Checksum-validated** (also when split with spaces/dots) | `[TR_ID_1]` |
| Turkish tax ID (VKN) | Context + **check digit** | `[TAX_ID_1]` |
| Passport / ID card serial | Context (`pasaport`, `passport`, `seri no`) | `[PASSPORT_1]` `[ID_SERIAL_1]` |
| Date of birth | Context (`doğum tarihi`, `DOB`, `born on`, `… doğumlu`) + **real calendar date** | `[BIRTH_DATE_1]` |
| Customer / account number | Context (`müşteri no`, `account number`, …) | `[CUSTOMER_NO_1]` |
| US SSN | Pattern with invalid-range filtering | `[SSN_1]` |
| IBAN (all countries) | **mod-97 validated** | `[IBAN_1]` |
| Payment cards | **Luhn validated** | `[CARD_1]` |
| Card CVV / expiry | Context (`CVV`, `CVC`, `exp`, `SKT`) + plausible expiry year | `[CARD_SECURITY_1]` |
| IMEI / IMSI / ICCID (SIM) | Luhn / MCC 286 / `89` prefix + Luhn | `[IMEI_1]` `[IMSI_1]` `[ICCID_1]` |
| IP addresses | **Validated** IPv4 (private and public) and public IPv6; version numbers like `3.12.1.0 version` ignored | `[IP_1]` |
| MAC address | Pattern (all-zero / broadcast ignored) | `[MAC_1]` |
| GPS coordinates | Pattern + **range check** | `[LOCATION_1]` |
| Licence plates (TR) | **Province code 01–81** + letter/digit rules; unit-like matches (`10 GB 500`) skipped without context | `[PLATE_1]` |
| API keys & tokens | OpenAI, Anthropic, AWS, GitHub, GitLab, Slack, Google (API + OAuth), Stripe, Hugging Face, npm, SendGrid, Azure, JWT, private keys, `api_key=…` | `[API_KEY_1]` |
| Passwords | `password: …`, `şifre=…`, connection strings | `[PASSWORD_1]` |
| Internal hosts | `*.internal`, `*.local`, `*.corp`, `*.lan`, your own domains | `[HOST_1]` |
| Your own terms | Company, client or project names you list | `[CUSTOM_1]` |
| ⚠ Confidentiality labels, special-category data (health, religion, ethnicity, union membership, …) | Warned about, **not** masked. This is the content itself, so masking cannot hide it. | — |

Validation matters: a random 11-digit order number is **not** flagged as an ID, a 10-digit invoice number is **not** a phone number, `0850 222 0 600` is a business line, `15.03.2026` without birth context is just a date, and `99 ABC 123` is not a plate (there is no province 99). Fewer false alarms means people actually keep it on.

---

## 🧩 Browser extension

### Install

**Easiest:** [add it from the Chrome Web Store](https://chromewebstore.google.com/detail/promptonym-%E2%80%94-private-ai-c/hikponggjppmjlacokafhnpjodkfnfle). Works in Chrome, Brave, Edge, Opera and Arc, and updates itself.

**Manually (developer mode, 1 minute):**

1. [Download **promptonym-extension.zip**](https://github.com/yusufturgut/promptonym/releases/latest/download/promptonym-extension.zip) and unzip it. (Or clone the repo and use the `extension/` folder.)
2. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped folder.
5. Open ChatGPT, Gemini or Claude and paste something with personal data. 🎉

> Works in Chrome, Edge, Brave, Opera, Arc and other Chromium browsers. Firefox support is on the roadmap.

### How it behaves

- **Paste** text with personal data → a dialog shows what was found and offers **Paste masked**.
- **Send** (Enter or the send button) with personal data in the box → **Mask & send**, **Mask, let me review**, **Send as is** or **Cancel**.
- Prefer zero clicks? Switch to **Mask automatically** in the popup.
- **Replies**: placeholders are highlighted; **hover** to see the real value. The real value is drawn in a closed Shadow DOM tooltip, so it is never written into the chat site's page.
- **Copy** (Ctrl/Cmd+C) text from a reply → your clipboard gets the real values.
- Popup → **Restore a text**: paste any text with placeholders, get the original back.

### Settings (popup)

<p align="center">
  <img src="docs/settings.png" width="540" alt="Promptonym settings: turn protection off per site, choose which data types get masked">
</p>

Per-site on/off · ask vs. auto-mask · reveal mode (hover / inline / off) · restore-on-copy · which data types to detect · always-mask word list · your internal domains · vault persistence · clear vault · language (EN/TR).

---

## 🌐 Web app (local model or your own API key)

A single static page (`web/`). Run it on your own computer, or host the static files anywhere you like.

- **Chat** with any OpenAI-compatible model: one running on your machine, or a cloud model through your own API key. Your message is masked in the browser, sent to *your* endpoint, and the streamed answer is unmasked on the fly. Click **"What the model saw"** under any message to see exactly what left the page.
- **Mask & Restore**: no model needed. Mask text, copy it into *any* AI tool, paste the answer back, get your real values back.
- **Optional Stage 2 detection (experimental)**: ask your *local* model to find names and addresses the rules missed. This layer is only allowed when the endpoint is `localhost` or a private network address, because it sees raw text.

### Run it locally

```bash
git clone https://github.com/yusufturgut/promptonym && cd promptonym
python3 -m http.server 8000      # then open http://localhost:8000/web/
```

### Connect a local model

**Ollama**
```bash
ollama pull llama3.1
OLLAMA_ORIGINS="*" ollama serve     # allow the web page to call Ollama (CORS)
```
Settings → Preset **Ollama** → `http://localhost:11434/v1` → **Test connection**.

**LM Studio**: Developer tab → start server → enable **CORS** → preset **LM Studio** (`http://localhost:1234/v1`).
**llama.cpp**: `llama-server -m model.gguf --port 8080` → preset **llama.cpp**.
**Jan**: enable the local API server → preset **Jan** (`http://localhost:1337/v1`).

> Tip: if your browser asks whether the page may access devices on your local network, allow it — that's how it reaches your local model.

### Use a cloud model with your own API key

Your key goes **straight from your browser to the provider**; there is no Promptonym server in between. Unless you tick *Remember the key*, it is forgotten when the tab closes. The provider receives only the masked text; real values are restored on your screen.

| Provider | Preset | Base URL | Example model |
|---|---|---|---|
| OpenAI | **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` |
| Google Gemini | **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| OpenRouter (Claude, GPT, Llama, Mistral… with one key) | **OpenRouter** | `https://openrouter.ai/api/v1` | `openrouter/auto` or e.g. an `anthropic/…` model |

Settings → pick the preset → paste your API key → **Load list** to pick a model → **Test connection**.

Good to know:
- API usage is billed by the provider per token, separately from any chat subscription.
- The model sees `[IBAN_1]`, not the IBAN. Writing, summarising and drafting replies work fine; questions that need the real value ("which bank is this IBAN?") can't be answered.
- Stage 2 detection is **not** available with cloud endpoints, by design: it would send raw text. Only the rule-based Stage 1 runs.

No model handy? `python3 tests/mock_llm.py` starts a tiny fake one on port 8799 that prints every request it receives — a nice way to *see* that only masked text arrives.

---

## 🔒 Privacy & security, in one paragraph

There is no Promptonym server. Detection runs in your browser. The placeholder ↔ value map (the *vault*) lives in memory: in the extension it's `chrome.storage.session` (RAM, wiped when the browser closes — on-disk persistence is opt-in); in the web app it's the tab's memory (gone on reload). Settings stay in your browser's local storage. The extension has **no host permissions and makes no network requests**; the web app only talks to the endpoint you configure and its Content-Security-Policy blocks all third-party code. Read [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md) for the details and the threat model — including what Promptonym does **not** protect against.

## Architecture

```
core/promptonym-core.js   detection, validators, vault, mask/unmask  (shared, dependency-free)
core/i18n.js             UI strings (EN/TR)
extension/               Manifest V3 extension
  content.js             paste/send interception, reveal-on-hover, copy-unmask (runs in the isolated world)
  settings.js            settings + vault storage
  popup.*                settings & restore tool
  background.js          only enables in-memory session storage for the content script
web/                     static web app (chat + mask/restore), no build step
tests/                   core tests (browser or Node), extension harness, mock LLM
scripts/build.sh         copies core into extension/ and web/, zips the extension into dist/
```

No frameworks, no bundler, no dependencies. Every line that touches your data is readable in a few minutes.

## Development

```bash
./scripts/build.sh                 # sync core → extension/lib & web/lib, build dist/*.zip
node tests/core.test.js            # unit tests (or open tests/index.html in a browser)
python3 -m http.server 8000        # then open /tests/harness.html to try the extension logic without installing
```

Edit `core/` (not the copies in `extension/lib` / `web/lib`), then run `./scripts/build.sh`.

## Roadmap

- [ ] Firefox & Safari builds
- [x] Chrome Web Store listing
- [ ] Edge Add-ons listing
- [ ] File uploads (PDF, DOCX, XLSX) scanning
- [ ] More locales & national ID formats (contributions welcome!)
- [ ] Stage 2: local-LLM verification (confirm/reject rule findings, catch free-form names and addresses), measured on a public test set
- [ ] In-browser NER model (WebGPU) as an optional extra layer
- [ ] Team policy file (managed settings for organisations)

## Contributing

Issues and PRs are welcome — especially new country-specific detectors (with validators and tests), new chat sites, and translations. Please add a test in `tests/core.test.js` for every detector change. Never put real personal data in issues, tests or screenshots; use synthetic values.

## License

[MIT](LICENSE)

---

## 🇹🇷 Türkçe

> *Stay promptonymous.*

▶ [37 saniyelik demo videosunu izle](docs/demo/promptonym-demo-tr.mp4)

**Promptonym** (prompt + pseudonym, yani "prompt'a takma ad"), ChatGPT, Gemini, Claude gibi açık yapay zeka servislerini kişisel verini kaptırmadan kullanmanı sağlar. Ad soyad, T.C. kimlik no, telefon, IBAN, kart, adres, API anahtarı ve parola gibi veriler **tarayıcından çıkmadan önce** `[NAME_1]`, `[TR_ID_1]` gibi yer tutucularla değiştirilir; cevap geldiğinde gerçek değerler **sadece senin ekranında** geri açılır.

- **Sunucu yok.** Hiçbir veri bize gelmez, çünkü bir sunucumuz yok. Her şey tarayıcında olur.
- **Kasa bellekte.** Yer tutucu ↔ gerçek değer eşleşmesi eklentide tarayıcı belleğinde (`chrome.storage.session`) tutulur ve tarayıcı kapanınca silinir; web sürümünde ise sekme kapanınca/yenilenince silinir.
- **Eklentinin ağ erişimi yok.** Hiçbir siteye istek atamaz; sadece sohbet sitelerindeki yazı kutusunu korur.
- **Web sürümü yerel modelinle ya da kendi API anahtarınla çalışır.** Yerel model: Ollama, LM Studio, llama.cpp, Jan. Bulut API: OpenAI, Gemini, OpenRouter. Mesaj tarayıcıda maskelenir, sadece senin belirlediğin adrese gider.
- **Doğrulamalı tespit (Aşama 1, kural tabanlı):** TCKN ve VKN kontrol hanesi, IBAN mod-97, kart/IMEI/ICCID Luhn, gerçek takvim tarihi, plaka il kodu, Türkiye alan kodları ve IP doğrulaması sayesinde rastgele sayılar, 0850 hatları, sürüm numaraları ya da toplantı tarihleri alarm üretmez.
- **Aşama 2 (deneysel, isteğe bağlı):** web sürümünde kendi yerel modelin, kuralların kaçırdığı isim ve adresleri ikinci kez kontrol eder.

### Hangisini kullanmalıyım?

| Durumun | Kullan | Yapay zeka sağlayıcısı ne görür |
|---|---|---|
| ChatGPT, Gemini ya da Claude'u tarayıcıda kullanıyorsun (ücretsiz ya da ücretli üyelik) | 🧩 **Eklenti** | Sadece maskeli metin |
| **API anahtarın** var (OpenAI, Gemini, OpenRouter…) | 🌐 **Web sürümü → Sohbet**, bulut hazır ayarı | Sadece maskeli metin |
| Hiçbir şey bilgisayarından **çıkmasın** | 🌐 **Web sürümü → Sohbet** + **yerel model** | Hiçbir şey, sağlayıcı yok |
| Hiçbir şey kuramıyorsun | 🌐 **Web sürümü → Maskele & Geri aç**, sonra istediğin araca kopyala-yapıştır | Sadece maskeli metin |

> **Sohbet aboneliği API anahtarı değildir.** ChatGPT Plus, Gemini Advanced ya da Claude Pro sadece kendi site ve uygulamalarında çalışır, web sürümüne bağlanamaz; onlar için eklentiyi kullan. API anahtarı her sağlayıcının ayrı, kullanım başına ücretlenen ürünüdür.

### Eklentiyi kur

**En kolayı:** [Chrome Web Mağazası'ndan ekle](https://chromewebstore.google.com/detail/promptonym-%E2%80%94-private-ai-c/hikponggjppmjlacokafhnpjodkfnfle). Chrome, Brave, Edge, Opera ve Arc'ta çalışır, kendiliğinden güncellenir.

**Elle (geliştirici modu, 1 dakika):**

1. [**promptonym-extension.zip** dosyasını indir](https://github.com/yusufturgut/promptonym/releases/latest/download/promptonym-extension.zip) ve zip'ten çıkar.
2. `chrome://extensions` adresine git, sağ üstten **Geliştirici modu**nu aç.
3. **Paketlenmemiş öğe yükle** → zip'ten çıkardığın klasörü seç.
4. ChatGPT / Gemini / Claude'u aç ve kişisel veri içeren bir metin yapıştır.

### Web sürümünü yerel modelle kullan
```bash
python3 -m http.server 8000                 # http://localhost:8000/web/
OLLAMA_ORIGINS="*" ollama serve             # Ollama'nın sayfaya izin vermesi için
```
Ayarlar → **Ollama** → **Bağlantıyı test et**.

### Web sürümünü kendi API anahtarınla kullan
Ayarlar → hazır ayardan **OpenAI**, **Google Gemini** ya da **OpenRouter**'ı seç → API anahtarını yapıştır → **Listeyi getir** ile modeli seç → **Bağlantıyı test et**.

- Anahtar tarayıcından **doğrudan sağlayıcıya** gider, arada Promptonym sunucusu yok. "Hatırla" işaretlenmedikçe sekme kapanınca unutulur.
- Sağlayıcıya sadece maskeli metin gider; gerçek değerler senin ekranında geri konur.
- API kullanımı sohbet aboneliğinden ayrı, token başına ücretlenir.
- Model `[IBAN_1]` görür, gerçek IBAN'ı görmez. Metin yazma, özetleme, cevap taslağı sorunsuz çalışır; gerçek değere dayalı sorular ("bu IBAN hangi bankanın?") cevaplanamaz.
- Aşama 2 tespiti bulut uç noktalarında bilerek kapalıdır, çünkü ham metni gönderirdi; sadece kural tabanlı Aşama 1 çalışır.

Model olmadan da **Maskele & Geri aç** sekmesiyle metni maskeleyip istediğin yapay zeka aracına kopyalayabilir, cevabı geri yapıştırıp gerçek değerleri alabilirsin.

Ayrıntılar: [PRIVACY.md](PRIVACY.md) · [SECURITY.md](SECURITY.md)
