/* Core tests — run in a browser (open tests/index.html) or with Node: `node tests/core.test.js`. */
(function (root) {
  "use strict";
  const C = root.Promptonym || (typeof require !== "undefined" && require("../core/promptonym-core.js"));
  const results = [];
  function test(name, fn) {
    try { fn(); results.push({ name, ok: true }); }
    catch (e) { results.push({ name, ok: false, err: e.message }); }
  }
  const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || "") + " expected " + JSON.stringify(b) + " got " + JSON.stringify(a)); };
  const types = (text, opts) => C.detect(text, opts).spans.map((s) => s.type);
  const has = (text, type, opts) => { if (!types(text, opts).includes(type)) throw new Error(type + " not found in: " + text + " → " + types(text, opts)); };
  const hasNot = (text, type, opts) => { if (types(text, opts).includes(type)) throw new Error(type + " wrongly found in: " + text); };

  // validators
  test("TCKN checksum", () => { eq(C.validators.trIdValid("10000000146"), true); eq(C.validators.trIdValid("10000000147"), false); });
  test("IBAN mod-97 (TR, DE, GB)", () => {
    eq(C.validators.ibanValid("TR330006100519786457841326"), true);
    eq(C.validators.ibanValid("DE89370400440532013000"), true);
    eq(C.validators.ibanValid("GB82WEST12345698765432"), true);
    eq(C.validators.ibanValid("TR330006100519786457841327"), false);
  });
  test("Luhn", () => { eq(C.validators.luhnValid("4111111111111111"), true); eq(C.validators.luhnValid("4111111111111112"), false); });

  // detection
  test("TR ID", () => has("TC kimlik 10000000146 olan müşteri", "TR_ID"));
  test("TR ID split with spaces is still caught", () => has("1 0 0 0 0 0 0 0 1 4 6", "TR_ID"));
  test("random 11-digit number is ignored", () => hasNot("Sipariş no 12345678901", "TR_ID"));
  test("IBAN with spaces", () => has("IBAN: TR33 0006 1005 1978 6457 8413 26", "IBAN"));
  test("foreign IBAN", () => has("pay to DE89 3704 0044 0532 0130 00 today", "IBAN"));
  test("card", () => has("kart 4111 1111 1111 1111 son kullanma", "CARD"));
  test("invalid card ignored", () => hasNot("ref 4111 1111 1111 1112", "CARD"));
  test("TR mobile", () => { has("beni 0532 123 45 67 den ara", "PHONE"); has("+90 532 123 4567", "PHONE"); });
  test("international phone", () => has("call me at +1 415 555 0132", "PHONE"));
  test("email", () => has("mail: zeynep.kaya@example.com", "EMAIL"));
  test("US SSN", () => has("SSN 123-45-6789", "SSN"));
  test("API keys", () => {
    has("key sk-proj-abcdefghijklmnopqrstuvwx123", "API_KEY");
    has("AKIAIOSFODNN7EXAMPLE", "API_KEY");
    has("ghp_abcdefghijklmnopqrstuvwxyz0123456789", "API_KEY");
    has('api_key = "a1b2c3d4e5f6g7h8i9j0"', "API_KEY");
  });
  test("code without secrets is fine", () => hasNot("token = get_token()", "API_KEY"));
  test("password", () => { has("şifre: Kis2024!", "PASSWORD"); has("password=hunter22", "PASSWORD"); has("postgres://app:S3cret@db:5432/x", "PASSWORD"); });
  test("private IP + internal host", () => { has("server 10.0.12.5 down", "IP"); has("db01.acme.internal is slow", "HOST"); });
  test("custom internal domain", () => has("see wiki.acme.lan", "HOST", { internalDomains: ["acme.lan"] }));
  test("public IP ignored", () => hasNot("8.8.8.8", "IP"));
  test("Turkish name (dictionary)", () => has("Müşterimiz Ahmet Yılmaz aradı", "NAME"));
  test("Turkish name with suffix", () => has("Ahmet Yılmaz'a cevap yaz", "NAME"));
  test("upper-case name", () => has("MEHMET DEMİR adına", "NAME"));
  test("name trigger (Sayın)", () => has("Sayın Kübra Aydoğan,", "NAME"));
  test("English name", () => has("Hi, this is Sarah Johnson from sales", "NAME"));
  test("name trigger (Dear)", () => has("Dear Hiroshi Tanaka,", "NAME"));
  test("title alone is not a name", () => hasNot("Ahmet Bey geldi", "NAME"));
  test("TR address", () => has("Adres: Atatürk Mahallesi Cumhuriyet Cad. No: 12 Daire 5 Kadıköy/İstanbul", "ADDRESS"));
  test("custom terms", () => has("Project Falcon launches", "CUSTOM", { customTerms: ["Project Falcon"] }));
  test("types can be disabled", () => hasNot("mail: a@b.co", "EMAIL", { types: { EMAIL: false } }));
  test("warnings", () => {
    const r = C.detect("HİZMETE ÖZEL — hastanın teşhis bilgisi");
    eq(r.warnings.map((w) => w.type).sort(), ["CONFIDENTIAL", "SENSITIVE"]);
  });
  test("clean text has no findings", () => {
    const r = C.detect("Bana Python'da bir listeyi nasıl sıralarım, kısaca anlat?");
    eq(r.spans.length + r.warnings.length, 0);
  });

  // masking
  test("mask + unmask round trip", () => {
    const text = "Ahmet Yılmaz (10000000146) 0532 123 45 67 numaralı hattan aradı.";
    const p = C.protect(text);
    if (/Ahmet|10000000146|0532/.test(p.masked)) throw new Error("leak: " + p.masked);
    eq(C.unmask(p.masked, p.vault), text);
  });
  test("same value → same placeholder, numbering in reading order", () => {
    const v = new C.Vault();
    const a = C.protect("Ahmet Yılmaz ve Ayşe Kaya", {}, v).masked;
    eq(a, "[NAME_1] ve [NAME_2]");
    const b = C.protect("AHMET YILMAZ tekrar yazdı", {}, v).masked;
    eq(b, "[NAME_1] tekrar yazdı");
  });
  test("phone formats share a placeholder", () => {
    const v = new C.Vault();
    eq(C.protect("0532 123 45 67 / +905321234567", {}, v).masked, "[PHONE_1] / [PHONE_1]");
  });
  test("unmask without brackets", () => {
    const p = C.protect("mail zeynep@example.com");
    eq(C.unmask("Sent to EMAIL_1.", p.vault), "Sent to zeynep@example.com.");
  });
  test("unknown placeholders stay", () => eq(C.unmask("[NAME_9]", new C.Vault()), "[NAME_9]"));
  test("vault serializes", () => {
    const p = C.protect("Ahmet Yılmaz");
    const v2 = new C.Vault(JSON.parse(JSON.stringify(p.vault.toJSON())));
    eq(C.unmask("[NAME_1]", v2), "Ahmet Yılmaz");
  });
  test("extra (LLM) findings are merged", () => {
    const text = "Konuk Zebercet Ozkurt geldi";
    const r = C.detect(text, { extra: [{ type: "NAME", value: "Zebercet Ozkurt", start: 6, end: 21, source: "local-llm", confidence: 0.8 }] });
    eq(r.spans.map((s) => s.value), ["Zebercet Ozkurt"]);
  });

  const failed = results.filter((r) => !r.ok);
  root.PROMPTONYM_TEST_RESULTS = { total: results.length, failed: failed.length, results };
  if (typeof document !== "undefined") {
    const out = document.getElementById("out");
    out.textContent = results.map((r) => (r.ok ? "✓ " : "✗ ") + r.name + (r.ok ? "" : "  — " + r.err)).join("\n") +
      `\n\n${results.length - failed.length}/${results.length} passed`;
    document.title = failed.length ? "FAIL" : "PASS";
  } else {
    results.forEach((r) => console.log((r.ok ? "✓ " : "✗ ") + r.name + (r.ok ? "" : "  — " + r.err)));
    console.log(`${results.length - failed.length}/${results.length} passed`);
    if (failed.length && typeof process !== "undefined") process.exit(1);
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
