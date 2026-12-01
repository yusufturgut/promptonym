/*!
 * Promptonym core — personal data detection & reversible masking.
 * Runs 100% locally (browser or Node). No network access, no storage of its own.
 * MIT License.
 */
(function (root) {
  "use strict";

  // ------------------------------------------------------------------
  // Types
  // ------------------------------------------------------------------
  const TYPES = {
    NAME:       { en: "Person name",          tr: "Ad soyad",                 weight: 10 },
    ADDRESS:    { en: "Street address",       tr: "Açık adres",               weight: 15 },
    EMAIL:      { en: "E-mail",               tr: "E-posta",                  weight: 8 },
    PHONE:      { en: "Phone number",         tr: "Telefon",                  weight: 10 },
    TR_ID:      { en: "Turkish ID (TCKN)",    tr: "T.C. Kimlik No",           weight: 25 },
    SSN:        { en: "US SSN",               tr: "ABD SSN",                  weight: 25 },
    IBAN:       { en: "IBAN",                 tr: "IBAN",                     weight: 20 },
    CARD:       { en: "Payment card",         tr: "Kredi/banka kartı",        weight: 30 },
    IMEI:       { en: "IMEI (device ID)",     tr: "IMEI (cihaz kimliği)",     weight: 15 },
    IMSI:       { en: "IMSI (subscriber ID)", tr: "IMSI (abone kimliği)",     weight: 25 },
    TAX_ID:     { en: "Turkish tax ID (VKN)", tr: "Vergi Kimlik No",          weight: 20 },
    PASSPORT:   { en: "Passport number",      tr: "Pasaport no",              weight: 25 },
    ID_SERIAL:  { en: "ID card serial no",    tr: "Kimlik kartı seri no",     weight: 20 },
    BIRTH_DATE: { en: "Date of birth",        tr: "Doğum tarihi",             weight: 10 },
    CUSTOMER_NO:{ en: "Customer / account no", tr: "Müşteri / hesap no",      weight: 10 },
    PLATE:      { en: "Licence plate (TR)",   tr: "Araç plakası",             weight: 10 },
    CARD_SECURITY: { en: "Card CVV / expiry", tr: "Kart güvenlik bilgisi (CVV/SKT)", weight: 35 },
    ICCID:      { en: "SIM card serial (ICCID)", tr: "SIM kart seri no (ICCID)", weight: 25 },
    IP:         { en: "IP address",           tr: "IP adresi",                weight: 15 },
    MAC:        { en: "MAC address",          tr: "MAC adresi",               weight: 10 },
    LOCATION:   { en: "GPS coordinates",      tr: "Konum (koordinat)",        weight: 15 },
    HOST:       { en: "Internal hostname",    tr: "İç sunucu adı",            weight: 15 },
    API_KEY:    { en: "API key / token",      tr: "API anahtarı / token",     weight: 40 },
    PASSWORD:   { en: "Password",             tr: "Parola",                   weight: 40 },
    CUSTOM:     { en: "Your custom term",     tr: "Özel terim",               weight: 20 },
    // Document-level signals: not masked, only warned about
    CONFIDENTIAL: { en: "Confidentiality label", tr: "Gizlilik etiketi",      weight: 30, doc: true },
    SENSITIVE:  { en: "Special-category data (health, religion…)", tr: "Özel nitelikli veri (sağlık, din…)", weight: 35, doc: true },
  };

  const MASKABLE = Object.keys(TYPES).filter((t) => !TYPES[t].doc);

  // ------------------------------------------------------------------
  // Validators
  // ------------------------------------------------------------------
  const digits = (s) => String(s).replace(/\D/g, "");

  function trIdValid(t) {
    t = digits(t);
    if (t.length !== 11 || t[0] === "0") return false;
    const d = [...t].map(Number);
    const odd = d[0] + d[2] + d[4] + d[6] + d[8];
    const even = d[1] + d[3] + d[5] + d[7];
    const d10 = (((odd * 7 - even) % 10) + 10) % 10;
    const d11 = d.slice(0, 10).reduce((a, b) => a + b, 0) % 10;
    return d[9] === d10 && d[10] === d11;
  }

  function ibanValid(iban) {
    const s = String(iban).replace(/\s/g, "").toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
    const r = s.slice(4) + s.slice(0, 4);
    let rem = 0;
    for (const ch of r) {
      const v = parseInt(ch, 36);
      const str = String(v);
      for (const c of str) rem = (rem * 10 + Number(c)) % 97;
    }
    return rem === 1;
  }

  function luhnValid(num) {
    const n = digits(num);
    if (!n) return false;
    let sum = 0, dbl = false;
    for (let i = n.length - 1; i >= 0; i--) {
      let x = Number(n[i]);
      if (dbl) { x *= 2; if (x > 9) x -= 9; }
      sum += x; dbl = !dbl;
    }
    return sum % 10 === 0;
  }

  /** Turkish tax ID (VKN, 10 digits) check digit. */
  function taxIdValid(v) {
    const d = digits(v);
    if (d.length !== 10) return false;
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      const t = (Number(d[i]) + 9 - i) % 10;
      sum += t === 9 ? 9 : (t * 2 ** (9 - i)) % 9;
    }
    return (10 - (sum % 10)) % 10 === Number(d[9]);
  }

  /** ICCID: starts with 89 (telecom), 19-20 digits, Luhn. */
  function iccidValid(n) {
    const d = digits(n);
    return d.startsWith("89") && (d.length === 19 || d.length === 20) && luhnValid(d);
  }

  /** Classify an IPv4 string: null (invalid / not an address worth masking), "private" or "public". */
  function ipv4Kind(s) {
    const p = String(s).split(".");
    if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || Number(x) > 255 || (x.length > 1 && x[0] === "0"))) return null;
    const [a, b, c] = p.map(Number);
    if (a === 0 || a === 127 || a >= 224) return null;                         // unspecified, loopback, multicast/reserved
    if (a === 169 && b === 254) return null;                                   // link-local
    if ((a === 192 && b === 0 && c === 2) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113)) return null; // documentation
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return "private";
    return "public";
  }

  /** Public (globally routable) IPv6? */
  function ipv6Public(s) {
    try { new URL("http://[" + s + "]/"); } catch (e) { return false; }
    const h = s.toLowerCase();
    if (h === "::" || h === "::1") return false;
    if (/^(fe[89ab]|fc|fd|ff)/.test(h)) return false;                         // link-local, unique-local, multicast
    if (h.startsWith("2001:db8") || h.startsWith("::ffff:")) return false;     // documentation, v4-mapped
    return true;
  }

  const MONTHS = { ocak: 1, şubat: 2, mart: 3, nisan: 4, mayıs: 5, haziran: 6, temmuz: 7, ağustos: 8, eylül: 9, ekim: 10, kasım: 11, aralık: 12,
    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };

  /** A real calendar date and a plausible birth year? */
  function birthDateValid(day, month, year) {
    let m = /^\d+$/.test(String(month)) ? Number(month) : MONTHS[String(month).toLocaleLowerCase("tr-TR")];
    let y = Number(year);
    if (!m) return false;
    const now = new Date();
    if (String(year).length === 2) y += y > now.getFullYear() % 100 ? 1900 : 2000;
    const d = new Date(y, m - 1, Number(day));
    if (d.getFullYear() !== y || d.getMonth() !== m - 1 || d.getDate() !== Number(day)) return false;
    return y >= 1900 && d <= now;
  }

  /** Turkish licence plate: province 01-81; 1 letter → 4 digits, 2 → 3-4, 3 → 2-3. */
  function plateValid(prov, letters, nums) {
    const p = Number(prov);
    if (p < 1 || p > 81) return false;
    const r = { 1: [4, 4], 2: [3, 4], 3: [2, 3] }[letters.length];
    return !!r && nums.length >= r[0] && nums.length <= r[1];
  }

  const coordValid = (lat, lon) => Math.abs(Number(lat)) <= 90 && Math.abs(Number(lon)) <= 180;

  // Turkish geographic area codes (landlines). 0850/0444/0800 are business numbers, not personal data.
  const AREA_CODES = new Set(`212 216 222 224 226 228 232 236 242 246 248 252 256 258 262 264 266 272 274 276 282 284 286 288
    312 318 322 324 326 328 332 338 342 344 346 348 352 354 356 358 362 364 366 368 370 372 374 376 378 380
    382 384 386 388 412 414 416 422 424 426 428 432 434 436 438 442 446 452 454 456 458 462 464 466 472
    474 476 478 482 484 486 488`.split(/\s+/).filter(Boolean).map(Number));

  // ------------------------------------------------------------------
  // Name dictionaries (Turkish + common English first names)
  // ------------------------------------------------------------------
  const NAMES_TR = `Ahmet Mehmet Mustafa Ali Hüseyin Hasan İbrahim İsmail Osman Yusuf Murat Ömer Ramazan Halil
    Süleyman Abdullah Mahmut Recep Salih Fatih Kadir Emre Hakan Burak Serkan Kemal Orhan Cem Mert Kaan Onur Okan
    Tolga Volkan Erkan Gökhan Sinan Selim Selçuk Levent Uğur Yasin Furkan Enes Emir Eren Berk Arda Kerem Oğuz
    Tuncay Tamer Turgut Cengiz Engin Ercan Erdem Ferhat Fikret Necati Nuri Rıza Sabri Şükrü Tahsin Tarık Yavuz
    Zeki Bülent Cihan Coşkun Erol Halit Harun İlker Koray Metin Nihat Rıfat Serdar Taner Ayşe Fatma Emine Hatice
    Zeynep Elif Meryem Şerife Zehra Hanife Merve Esra Özlem Yasemin Leyla Hülya Derya Sevgi Gülsüm Aysel Ayten
    Nurten Songül Sibel Seda Selin Ebru Burcu Pınar Tuğba Büşra Kübra Gizem Ceren Cansu Damla Dilek Duygu Ece Ezgi
    Gamze İrem Melike Nazlı Özge Sena Şule Tülay Aslı Banu Berna Canan Çiğdem Didem Esin Feride Filiz Gönül Hande
    Işıl Jale Meltem Neslihan Nilay Nihan Oya Pelin Reyhan Saadet Serap Sevda Sinem Tuba Türkan Ümran Yeliz Zerrin
    Aylin Azra`.split(/\s+/).filter(Boolean);

  const NAMES_EN = `James John Robert Michael William David Richard Joseph Thomas Charles Christopher Daniel Matthew
    Anthony Donald Steven Andrew Joshua Kevin Brian George Edward Ronald Timothy Jason Jeffrey Ryan Jacob Gary
    Nicholas Eric Jonathan Stephen Larry Justin Scott Brandon Benjamin Samuel Gregory Alexander Patrick Dennis
    Peter Mary Patricia Jennifer Linda Elizabeth Barbara Susan Jessica Sarah Karen Nancy Lisa Betty Margaret Sandra
    Ashley Kimberly Emily Donna Michelle Carol Amanda Melissa Deborah Stephanie Rebecca Laura Sharon Cynthia Kathleen
    Amy Shirley Angela Helen Anna Brenda Pamela Nicole Emma Olivia Sophia Maria Isabella Charlotte Lucas Liam Noah
    Oliver Ethan Mason Logan Elijah Aiden Carlos Juan Luis Jose Miguel Ana Sofia Hans Klaus Pierre Marie Giulia
    Marco Luca Ivan Dmitri Olga Elena Ahmed Mohammed Fatima Aisha Omar`.split(/\s+/).filter(Boolean);

  const TITLES = new Set(["Bey", "Hanım", "Hanımefendi", "Beyefendi", "Bay", "Bayan", "Dr", "Prof", "Av", "Müdür",
    "Mr", "Mrs", "Ms", "Miss", "Sir", "Madam"]);

  const trUpper = (s) => s.toLocaleUpperCase("tr-TR");
  const TITLES_UP = new Set([...TITLES].map(trUpper));
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const UP = "A-ZÇĞİÖŞÜÂÎÛ";
  const LO = "a-zçğıöşüâîûß";
  const NB = "(?<![\\p{L}\\p{N}_])";   // unicode-aware "not preceded by a word char"
  const NA = "(?![\\p{L}\\p{N}_])";    // unicode-aware "not followed by a word char"
  const W_CAP = `[${UP}][${LO}]+`;
  const W_UP = `[${UP}]{2,}`;

  const byLen = (a) => [...new Set(a)].sort((x, y) => y.length - x.length);
  const ALL_NAMES = byLen([...NAMES_TR, ...NAMES_EN]);
  const N_ALT = ALL_NAMES.map(esc).join("|");
  const N_ALT_UP = byLen(ALL_NAMES.map(trUpper)).map(esc).join("|");

  // ------------------------------------------------------------------
  // Patterns
  // ------------------------------------------------------------------
  const RX = {
    NAME_DICT: new RegExp(
      `${NB}(?:(?:${N_ALT})(?:\\s+(?:${N_ALT}))?\\s+${W_CAP}|(?:${N_ALT_UP})(?:\\s+(?:${N_ALT_UP}))?\\s+${W_UP})${NA}`, "gu"),
    NAME_TRIGGER: new RegExp(
      `(?:Sayın|Ad[ıi]?\\s*Soyad[ıi]?\\s*:|Müşteri\\s+ad[ıi]\\s*:|Personel\\s*:|Abone\\s*:|Hasta\\s*:|` +
      `Dear|Mr\\.?|Mrs\\.?|Ms\\.?|Full\\s+name\\s*:|Name\\s*:|Customer\\s*:|Patient\\s*:|Employee\\s*:)\\s*` +
      `((?:${W_CAP}|${W_UP})(?:\\s+(?:${W_CAP}|${W_UP})){1,2})`, "gu"),
    NAME_AFTER: new RegExp(
      `${NB}((?:${W_CAP}|${W_UP})\\s+(?:${W_CAP}|${W_UP}))\\s+(?:adlı|isimli|isminde|adındaki|adına kayıtlı)${NA}`, "gu"),

    API_KEY: new RegExp([
      "sk-(?:proj-|ant-)?[A-Za-z0-9_\\-]{20,}",
      "(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{16,}",
      "AKIA[0-9A-Z]{16}",
      "gh[pousr]_[A-Za-z0-9]{30,}",
      "github_pat_[A-Za-z0-9_]{40,}",
      "glpat-[A-Za-z0-9_\\-]{20,}",
      "xox[bpas]-[A-Za-z0-9\\-]{10,}",
      "AIza[0-9A-Za-z_\\-]{35}",
      "hf_[A-Za-z0-9]{30,}",
      "npm_[A-Za-z0-9]{36}",
      "ya29\\.[0-9A-Za-z_\\-]{20,}",
      "SG\\.[A-Za-z0-9_\\-]{20,}\\.[A-Za-z0-9_\\-]{20,}",
      "AccountKey=[A-Za-z0-9+/=]{40,}",
      "eyJ[A-Za-z0-9_\\-]{8,}\\.[A-Za-z0-9_\\-]{8,}\\.[A-Za-z0-9_\\-]{8,}",
      "-----BEGIN [A-Z ]*PRIVATE KEY-----[\\s\\S]*?-----END [A-Z ]*PRIVATE KEY-----",
    ].join("|"), "g"),
    KEY_ASSIGN: /\b(?:api[_-]?key|access[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|secret[_-]?key|token)["']?\s*[:=]\s*["']?(?=[A-Za-z0-9_\-]*\d)([A-Za-z0-9_\-]{16,})/gi,
    PASSWORD: /(?:şifre(?:si)?|parola(?:sı)?|password|passwd|pwd|secret)\s*[:=]\s*["']?([^\s"',;]{4,})/giu,
    CONN_STR: /[a-z][a-z0-9+]*:\/\/[^\s:\/@]+:([^\s@\/]+)@/gi,

    IBAN: /(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?(?![A-Za-z0-9])/g,
    CARD: /(?<!\d)(?:\d{4}[\s-]?){3}\d{1,7}(?!\d)/g,
    IMSI: /(?<!\d)2860[1-4]\d{10}(?!\d)/g,
    IMEI: /(?<!\d)\d{15}(?!\d)/g,
    TR_ID: /(?<!\d)[1-9](?:[\s.\-]?\d){10}(?!\d)/g,
    SSN: /(?<!\d)(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}(?!\d)/g,
    PHONE_TR: /(?<![\d+(])(?:\+90[\s-]?)?\(?0?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)/g,
    PHONE_INTL: /(?<![\w+])\+[1-9]\d{0,2}[\s.\-]?(?:\(?\d{1,4}\)?[\s.\-]?){2,5}\d{2,4}(?!\d)/g,
    EMAIL: /[\p{L}\p{N}._%+\-]+@[\p{L}\p{N}\-]+(?:\.[\p{L}\p{N}\-]+)*\.\p{L}{2,}/gu,
    IPV4: /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?!\d|\.\d)/g,
    IPV6: /(?<![\w:])(?:[0-9A-Fa-f]{1,4}:){2,7}[0-9A-Fa-f]{0,4}(?::[0-9A-Fa-f]{1,4})*(?![\w:])/g,
    MAC: /(?<![\w:\-])(?:[0-9A-Fa-f]{2}[:\-]){5}[0-9A-Fa-f]{2}(?![\w:\-])/g,
    LOCATION: /(?<![\d.])(-?\d{1,2}\.\d{4,})\s*[,;]\s*(-?\d{1,3}\.\d{4,})(?!\d|\.\d)/g, // a trailing full stop ends the sentence
    PHONE_TR_LAND: /(?<![\d+(])(?:(?:\+90[\s-]?\(?0?|\(0|0)([2-4]\d{2})\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}|\(?([2-4]\d{2})\)?[\s-]\d{3}[\s-]\d{2}[\s-]?\d{2})(?!\d)/g,
    TAX_ID: /(?:vergi\s*(?:kimlik\s*)?(?:no|numaras[ıi])|\bvkn|v\.k\.n\.?|tax\s*(?:id|number|no))\s*[:#]?\s*(\d{10})(?!\d)/giu,
    PASSPORT: /(?:pasaport\p{L}*|passport)\s*(?:no|number|numaras[ıi]|#)?\s*[:#]?\s*([A-Z]{1,2}\d{6,8})(?![\p{L}\p{N}_])/giu,
    ID_SERIAL: /(?:seri\s*(?:no|numaras[ıi])?|kimlik\s*kart[ıi]\s*seri|id\s*card\s*serial(?:\s*(?:no|number))?)\s*[:#]?\s*([A-Z]\d{2}[A-Z]\d{5})(?![\p{L}\p{N}_])/giu,
    BIRTH_DATE: /(?:doğum\s*tarihi|d\.\s*tarihi|doğumlu|\bDT|date\s*of\s*birth|birth\s*date|\bDOB|born(?:\s+on)?)\s*[:\-]?\s*((\d{1,2})[./\-](\d{1,2})[./\-](\d{4}|\d{2})|(\d{1,2})\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık|january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4}))/giu,
    BIRTH_DATE_AFTER: /((\d{1,2})[./\-](\d{1,2})[./\-](\d{4})|(\d{1,2})\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s+(\d{4}))\s+(?:doğumlu|tarihinde\s+doğ)/giu,
    CUSTOMER_NO: /(?:(?:müşteri|abone|sözleşme|hesap)\s*(?:no|numaras[ıi]|id)|(?:customer|account|subscriber|member|policy|contract)\s*(?:no\.?|number|id|#))\s*[:#]?\s*(\d{6,12})(?!\d)/giu,
    PLATE: /(?<![\p{L}\p{N}_])(\d{2})\s?([A-Z]{1,3})\s?(\d{2,4})(?![\p{L}\p{N}_])/gu,
    CVV: /\b(?:cvv2?|cvc2?|güvenlik\s*kodu|security\s*code)\s*[:=]?\s*(\d{3,4})(?!\d)/giu,
    EXPIRY: /(?:son\s*kullanma(?:\s*tarihi)?|\bskt|\bexp(?:iry|iration)?(?:\s*date)?)\s*[:=]?\s*((0[1-9]|1[0-2])\s?\/\s?(\d{4}|\d{2}))(?!\d)/giu,
    ICCID: /(?<!\d)89\d{17,18}(?!\d)/g,
    ADDRESS_TR: new RegExp(
      `(?:${W_CAP}\\s+){1,3}(?:Mah(?:allesi)?\\.?|Mh\\.)[^\\n]{0,80}?No\\s*[:.]?\\s*\\d+[A-Za-z]?(?:\\s*\\/\\s*\\d+)?` +
      `(?:\\s*(?:Daire|D\\.?|Kat)\\s*[:.]?\\s*\\d+)?(?:\\s*,?\\s*${W_CAP}\\s*\\/\\s*${W_CAP})?`, "gu"),
    ADDRESS_EN: /\b\d{1,5}\s+(?:[A-Z][a-z]+\s){1,3}(?:Street|St\.|Avenue|Ave\.|Road|Rd\.|Boulevard|Blvd\.|Lane|Ln\.|Drive|Dr\.|Court|Ct\.|Way|Place|Pl\.)(?:,?\s*(?:Apt|Suite|Unit)\.?\s*#?\w+)?/g,

    CONFIDENTIAL: /(hizmete özel|çok gizli|ticari sır|kişiye özel|gizlilik derecesi|strictly confidential|confidential|internal use only|do not distribute|kamuya açıklanmamış|içeriden öğrenen)/iu,
    CONFIDENTIAL_UP: /(?<![\p{L}])GİZLİ(?![\p{L}])/u,
    SENSITIVE: /(sağlık raporu|teşhis|tanısı|hastalığı|kanser|depresyon|psikiyatri|engellilik|engelli raporu|hamile|gebelik|sendika üye\p{L}*|dini inanc\p{L}*|mezhe\p{L}*|siyasi görüş\p{L}*|sabıka kaydı|ceza mahkûmiyet\p{L}*|biyometrik|parmak izi verisi|genetik veri|cinsel yönelim|kan grubu|h[iı]v\b|hepatit|diyabet|epilepsi|kronik hastalı\p{L}*|ameliyat\p{L}*|psikolojik tedavi|bağımlılık tedavi\p{L}*|alkol bağımlılı\p{L}*|madde bağımlılı\p{L}*|etnik köken|ırk\p{L}* köken|dernek üyeliği|vakıf üyeliği|diagnos(?:is|ed)|medical record|cancer|depression|psychiatric|pregnan(?:t|cy)|criminal record|sexual orientation|religious belief|political opinion|trade union|biometric|genetic data|blood type|hepatitis|diabetes|epilepsy|chronic illness|surgery|rehab(?:ilitation)?|addiction treatment|ethnic origin|racial origin)/iu,
  };

  const DEFAULT_INTERNAL_SUFFIXES = ["local", "internal", "intranet", "corp", "lan", "localdomain"];

  // ------------------------------------------------------------------
  // Detection
  // ------------------------------------------------------------------
  function push(out, type, m, group, source, confidence, note) {
    const val = group ? m[group] : m[0];
    if (val == null) return;
    const start = m.index + (group ? m[0].indexOf(val) : 0);
    out.push({ type, value: val, start, end: start + val.length, source, confidence, note: note || "" });
  }

  function each(rx, text, fn) {
    rx.lastIndex = 0;
    let m;
    while ((m = rx.exec(text)) !== null) {
      if (m[0] === "") { rx.lastIndex++; continue; }
      fn(m);
    }
  }

  const PRIORITY = ["API_KEY", "PASSWORD", "CUSTOM", "CARD_SECURITY", "IBAN", "CARD", "ICCID", "IMSI", "IMEI", "TR_ID",
    "TAX_ID", "ID_SERIAL", "PASSPORT", "SSN", "PHONE", "EMAIL", "MAC", "HOST", "IP", "LOCATION", "BIRTH_DATE",
    "CUSTOMER_NO", "PLATE", "ADDRESS", "NAME"];

  function resolveOverlaps(list) {
    const rank = Object.fromEntries(PRIORITY.map((t, i) => [t, i]));
    const sorted = [...list].sort((a, b) =>
      (rank[a.type] ?? 99) - (rank[b.type] ?? 99) || (b.end - b.start) - (a.end - a.start));
    const chosen = [];
    for (const f of sorted) {
      if (chosen.every((c) => f.end <= c.start || f.start >= c.end)) chosen.push(f);
    }
    return chosen.sort((a, b) => a.start - b.start);
  }

  /**
   * Detect sensitive data.
   * @param {string} text
   * @param {object} [opts]
   *   types: {TYPE: bool} — disable a type with false
   *   customTerms: string[] — always-mask words (company, project, client names…)
   *   internalDomains: string[] — your private domains (e.g. "acme.lan")
   *   extra: findings from an external detector (e.g. local LLM), same shape
   * @returns {{spans: object[], warnings: object[], risk: number}}
   */
  function detect(text, opts) {
    opts = opts || {};
    const on = (t) => !opts.types || opts.types[t] !== false;
    const f = [];
    if (!text) return { spans: [], warnings: [], risk: 0 };

    if (on("API_KEY")) {
      each(RX.API_KEY, text, (m) => push(f, "API_KEY", m, 0, "pattern", 0.99));
      each(RX.KEY_ASSIGN, text, (m) => push(f, "API_KEY", m, 1, "context", 0.85, "key assignment"));
    }
    if (on("PASSWORD")) {
      each(RX.PASSWORD, text, (m) => push(f, "PASSWORD", m, 1, "context", 0.9));
      each(RX.CONN_STR, text, (m) => push(f, "PASSWORD", m, 1, "context", 0.9, "connection string"));
    }
    if (on("CUSTOM") && opts.customTerms && opts.customTerms.length) {
      const terms = byLen(opts.customTerms.map((s) => String(s).trim()).filter((s) => s.length >= 2));
      if (terms.length) {
        const rx = new RegExp(`${NB}(?:${terms.map(esc).join("|")})${NA}`, "giu");
        each(rx, text, (m) => push(f, "CUSTOM", m, 0, "custom", 1));
      }
    }
    if (on("IBAN")) each(RX.IBAN, text, (m) => { if (ibanValid(m[0])) push(f, "IBAN", m, 0, "mod-97", 0.99); });
    if (on("CARD")) each(RX.CARD, text, (m) => {
      // A 15-digit IMEI can pass Luhn too; when the text calls it an IMEI, leave it to the IMEI rule.
      if (/imei/i.test(text.slice(Math.max(0, m.index - 25), m.index))) return;
      const d = digits(m[0]);
      if (d.length >= 13 && d.length <= 19 && /^[2-6]/.test(d) && luhnValid(d)) push(f, "CARD", m, 0, "luhn", 0.97);
    });
    if (on("IMSI")) each(RX.IMSI, text, (m) => push(f, "IMSI", m, 0, "pattern", 0.95, "MCC 286"));
    if (on("IMEI")) each(RX.IMEI, text, (m) => {
      if (m[0].startsWith("286") || !luhnValid(m[0])) return;
      const ctx = text.slice(Math.max(0, m.index - 25), m.index).toLowerCase();
      push(f, "IMEI", m, 0, "luhn", ctx.includes("imei") ? 0.97 : 0.7);
    });
    if (on("TR_ID")) each(RX.TR_ID, text, (m) => {
      if (!trIdValid(m[0])) return;
      const seps = (m[0].match(/[\s.\-]/g) || []).length;
      push(f, "TR_ID", m, 0, "checksum", 0.99, seps >= 5 ? "split with separators" : "");
    });
    if (on("SSN")) each(RX.SSN, text, (m) => push(f, "SSN", m, 0, "pattern", 0.85));
    if (on("TAX_ID")) each(RX.TAX_ID, text, (m) => { if (taxIdValid(m[1])) push(f, "TAX_ID", m, 1, "checksum", 0.97); });
    if (on("PASSPORT")) each(RX.PASSPORT, text, (m) => push(f, "PASSPORT", m, 1, "context", 0.9));
    if (on("ID_SERIAL")) each(RX.ID_SERIAL, text, (m) => push(f, "ID_SERIAL", m, 1, "context", 0.9));
    if (on("BIRTH_DATE")) {
      const bd = (m) => {
        const ok = (m[2] && birthDateValid(m[2], m[3], m[4])) || (m[5] && birthDateValid(m[5], m[6], m[7]));
        if (ok) push(f, "BIRTH_DATE", m, 1, "calendar", 0.9);
      };
      each(RX.BIRTH_DATE, text, bd);
      each(RX.BIRTH_DATE_AFTER, text, bd);
    }
    if (on("CUSTOMER_NO")) each(RX.CUSTOMER_NO, text, (m) => push(f, "CUSTOMER_NO", m, 1, "context", 0.85));
    if (on("PLATE")) each(RX.PLATE, text, (m) => {
      if (!plateValid(m[1], m[2], m[3])) return;
      const ctx = text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 20).toLocaleLowerCase("tr-TR");
      const hasCtx = /plaka|araç|aracı|araba|plate|vehicle|\bcar\b/.test(ctx);
      // Without context, skip things that look like units/currencies ("10 GB 500", "12 PM 30")
      if (!hasCtx && /^(GB|MB|KB|TB|PB|GHZ|MHZ|KHZ|AM|PM|KM|CM|MM|KG|MG|ML|TL|USD|EUR|TRY|GBP|PC|PCS|MIN|SEC|HR|MS|KW|HP|DPI|FPS|RPM|PX)$/.test(m[2])) return;
      push(f, "PLATE", m, 0, "province code", hasCtx ? 0.9 : 0.75);
    });
    if (on("CARD_SECURITY")) {
      each(RX.CVV, text, (m) => push(f, "CARD_SECURITY", m, 1, "context", 0.95, "CVV/CVC"));
      each(RX.EXPIRY, text, (m) => {
        const y = Number(m[3]) % 100;
        if (y >= 20 && y <= 50) push(f, "CARD_SECURITY", m, 1, "context", 0.9, "expiry date");
      });
    }
    if (on("ICCID")) each(RX.ICCID, text, (m) => { if (iccidValid(m[0])) push(f, "ICCID", m, 0, "luhn", 0.97); });
    if (on("PHONE")) {
      each(RX.PHONE_TR, text, (m) => push(f, "PHONE", m, 0, "pattern", 0.9));
      each(RX.PHONE_TR_LAND, text, (m) => { if (AREA_CODES.has(Number(m[1] || m[2]))) push(f, "PHONE", m, 0, "area code", 0.85, "landline"); });
      each(RX.PHONE_INTL, text, (m) => {
        const n = digits(m[0]).length;
        if (n >= 9 && n <= 15) push(f, "PHONE", m, 0, "pattern", 0.85);
      });
    }
    if (on("EMAIL")) each(RX.EMAIL, text, (m) => push(f, "EMAIL", m, 0, "pattern", 0.98));
    if (on("IP")) {
      each(RX.IPV4, text, (m) => {
        const kind = ipv4Kind(m[0]);
        if (!kind) return;
        const before = text.slice(Math.max(0, m.index - 12), m.index).toLowerCase();
        const after = text.slice(m.index + m[0].length, m.index + m[0].length + 14).toLowerCase();
        const isVersion = /(sürüm|versiyon|version|release|build|\bv)\s*$/.test(before) || /^\s*(sürüm|versiyon|version|release|build)/.test(after);
        if (!isVersion) push(f, "IP", m, 0, "validated", 0.9, kind);
      });
      each(RX.IPV6, text, (m) => { if ((m[0].match(/:/g) || []).length >= 2 && ipv6Public(m[0])) push(f, "IP", m, 0, "validated", 0.9, "IPv6"); });
    }
    if (on("MAC")) each(RX.MAC, text, (m) => {
      if (digits(m[0]) !== "000000000000" && m[0].toUpperCase() !== "FF:FF:FF:FF:FF:FF") push(f, "MAC", m, 0, "pattern", 0.9);
    });
    if (on("LOCATION")) each(RX.LOCATION, text, (m) => { if (coordValid(m[1], m[2])) push(f, "LOCATION", m, 0, "range", 0.85); });
    if (on("HOST")) {
      const doms = [...DEFAULT_INTERNAL_SUFFIXES, ...(opts.internalDomains || [])]
        .map((d) => String(d).trim().replace(/^\.+/, "")).filter(Boolean);
      const rx = new RegExp(`(?<![\\w.\\-])[\\w\\-]+(?:\\.[\\w\\-]+)*\\.(?:${byLen(doms).map(esc).join("|")})(?![\\w\\-])`, "gi");
      each(rx, text, (m) => push(f, "HOST", m, 0, "pattern", 0.9));
    }
    if (on("ADDRESS")) {
      each(RX.ADDRESS_TR, text, (m) => push(f, "ADDRESS", m, 0, "heuristic", 0.85));
      each(RX.ADDRESS_EN, text, (m) => push(f, "ADDRESS", m, 0, "heuristic", 0.8));
    }
    if (on("NAME")) {
      each(RX.NAME_TRIGGER, text, (m) => {
        const parts = m[1].split(/\s+/).filter((p) => !TITLES.has(p.replace(/\.$/, "")));
        if (parts.length >= 2) push(f, "NAME", m, 1, "heuristic", 0.85);
      });
      each(RX.NAME_AFTER, text, (m) => push(f, "NAME", m, 1, "context", 0.85));
      each(RX.NAME_DICT, text, (m) => {
        const last = m[0].split(/\s+/).pop();
        if (TITLES.has(last) || TITLES_UP.has(trUpper(last))) return;
        push(f, "NAME", m, 0, "dictionary", 0.8);
      });
    }
    if (Array.isArray(opts.extra)) {
      for (const x of opts.extra) if (x && on(x.type) && x.end > x.start) f.push(x);
    }

    const spans = resolveOverlaps(f);

    const warnings = [];
    if (opts.warnings !== false) {
      // Turkish-aware lower-casing so "HİZMETE ÖZEL" matches "hizmete özel" (JS /i folds İ differently)
      const low = text.toLocaleLowerCase("tr-TR");
      const same = low.length === text.length;
      const pick = (m) => (same ? text.slice(m.index, m.index + m[0].length) : m[0]);   // works for matches on either string
      const c = RX.CONFIDENTIAL.exec(low) || RX.CONFIDENTIAL.exec(text) || RX.CONFIDENTIAL_UP.exec(text);
      if (c && on("CONFIDENTIAL")) warnings.push({ type: "CONFIDENTIAL", value: pick(c), start: c.index, end: c.index + c[0].length, source: "label", confidence: 0.9 });
      const s = RX.SENSITIVE.exec(low) || RX.SENSITIVE.exec(text);
      if (s && on("SENSITIVE")) warnings.push({ type: "SENSITIVE", value: pick(s), start: s.index, end: s.index + s[0].length, source: "context", confidence: 0.8 });
    }

    return { spans, warnings, risk: riskScore(spans, warnings) };
  }

  function riskScore(spans, warnings) {
    const types = new Set([...spans, ...(warnings || [])].map((x) => x.type));
    let score = 0;
    types.forEach((t) => (score += (TYPES[t] && TYPES[t].weight) || 10));
    if (spans.length >= 10) score += 25; else if (spans.length >= 5) score += 10;
    return Math.min(100, score);
  }

  // ------------------------------------------------------------------
  // Vault + reversible masking
  // ------------------------------------------------------------------
  const SEPLESS = new Set(["TR_ID", "IBAN", "CARD", "IMSI", "IMEI", "SSN", "TAX_ID", "ICCID", "CUSTOMER_NO", "MAC",
    "PLATE", "ID_SERIAL", "PASSPORT"]);

  function normKey(type, value) {
    let n;
    if (type === "PHONE") n = digits(value).slice(-10);
    else if (SEPLESS.has(type)) n = String(value).replace(/[^0-9A-Za-z]/g, "").toUpperCase();
    else n = String(value).trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
    return type + ":" + n;
  }

  class Vault {
    constructor(data) {
      this.tokens = {};    // token -> original value
      this.keys = {};      // normalized key -> token
      this.counters = {};  // type -> last n
      if (data) Object.assign(this, JSON.parse(JSON.stringify(data)));
    }
    tokenFor(type, value) {
      const k = normKey(type, value);
      if (this.keys[k]) return this.keys[k];
      this.counters[type] = (this.counters[type] || 0) + 1;
      const tok = `${type}_${this.counters[type]}`;
      this.keys[k] = tok;
      this.tokens[tok] = value;
      return tok;
    }
    get size() { return Object.keys(this.tokens).length; }
    has(tok) { return Object.prototype.hasOwnProperty.call(this.tokens, tok); }
    get(tok) { return this.has(tok) ? this.tokens[tok] : undefined; }
    toJSON() { return { tokens: this.tokens, keys: this.keys, counters: this.counters }; }
    clear() { this.tokens = {}; this.keys = {}; this.counters = {}; }
  }

  /** Replace detected spans with [TYPE_n] placeholders. Numbers follow reading order. */
  function mask(text, spans, vault) {
    vault = vault || new Vault();
    const list = [...spans].filter((s) => !(TYPES[s.type] && TYPES[s.type].doc)).sort((a, b) => a.start - b.start);
    const toks = list.map((s) => vault.tokenFor(s.type, s.value));
    let out = text;
    for (let i = list.length - 1; i >= 0; i--) {
      out = out.slice(0, list[i].start) + `[${toks[i]}]` + out.slice(list[i].end);
    }
    return { text: out, vault, items: list.map((s, i) => ({ ...s, token: toks[i] })) };
  }

  const TOKEN_RX = new RegExp("\\[?\\b((?:" + byLen(MASKABLE).join("|") + ")_\\d+)\\b\\]?", "g");

  /** Put original values back. Works with or without the square brackets. */
  function unmask(text, vault) {
    if (!vault || !text) return text;
    return String(text).replace(TOKEN_RX, (all, tok) => (vault.has(tok) ? vault.get(tok) : all));
  }

  /** Find placeholders in a string (for highlighting). */
  function findTokens(text, vault) {
    const out = [];
    TOKEN_RX.lastIndex = 0;
    let m;
    while ((m = TOKEN_RX.exec(text)) !== null) {
      if (!vault || vault.has(m[1])) out.push({ token: m[1], start: m.index, end: m.index + m[0].length });
    }
    return out;
  }

  /** One-shot helper: detect + mask. */
  function protect(text, opts, vault) {
    const r = detect(text, opts);
    const m = mask(text, r.spans, vault);
    return { masked: m.text, vault: m.vault, items: m.items, warnings: r.warnings, risk: r.risk };
  }

  /** Hint for the model so it keeps placeholders intact. */
  const SYSTEM_HINT =
    "Some values in the user's messages were replaced with placeholders like [NAME_1], [EMAIL_1], [PHONE_1]. " +
    "They stand for real private data that you cannot see. Use the placeholders exactly as written, " +
    "including the square brackets, wherever you would refer to those values. Never guess or invent their contents.";

  const label = (type, lang) => (TYPES[type] ? TYPES[type][lang === "tr" ? "tr" : "en"] : type);

  const api = {
    VERSION: "1.0.0",
    TYPES, MASKABLE, SYSTEM_HINT,
    detect, mask, unmask, protect, findTokens, riskScore, label,
    Vault, TOKEN_RX,
    validators: { trIdValid, ibanValid, luhnValid, taxIdValid, iccidValid, ipv4Kind, ipv6Public, birthDateValid, plateValid, coordValid },
  };

  root.Promptonym = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
