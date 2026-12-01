/* Promptonym UI strings (English / Türkçe). */
(function (root) {
  "use strict";
  const S = {
    en: {
      // shared
      appTagline: "Stay promptonymous. The AI only sees pseudonyms.",
      themeLabel: "Appearance", themeAuto: "◐ Auto", themeLight: "☀ Light", themeDark: "☾ Dark",
      found: "Personal data found",
      warnOnly: "Sensitive content detected",
      foundIntro: "These values would be sent to {site}. Promptonym can replace them with placeholders and put the real values back into the reply on your screen.",
      warnIntro: "This text looks sensitive. Masking can't help here: the problem is the content itself, not a single value. Please double-check before sending.",
      warnNote: "⚠ Items marked ⚠ are about the content itself; masking does not hide them.",
      maskSend: "Mask & send",
      maskOnly: "Mask, let me review",
      maskPaste: "Paste masked",
      sendAnyway: "Send as is",
      pasteAnyway: "Paste as is",
      cancel: "Cancel",
      preview: "What the AI will see",
      maskedToast: "{n} value(s) masked — the AI only sees placeholders.",
      copiedToast: "Copied with your real values restored.",
      pressSend: "Masked. Press send when you're ready.",
      warnToast: "Heads-up: sensitive content ({what}).",
      localNote: "Checked on your device. Nothing was sent anywhere.",
      // popup
      enabledHere: "Protection on this site",
      unsupported: "Promptonym runs on supported AI chat sites. Open one (ChatGPT, Gemini, Claude…) to use it.",
      mode: "When personal data is found",
      modeAsk: "Ask me",
      modeAuto: "Mask automatically",
      reveal: "Show real values in replies",
      revealHover: "On hover (most private)",
      revealInline: "Inline in the page",
      revealOff: "Off",
      copyUnmask: "Restore real values when I copy text",
      persist: "Keep the vault after browser restart",
      persistHint: "Off = the vault lives in memory and is wiped when the browser closes.",
      types: "What to detect",
      custom: "Always mask these words",
      customHint: "One per line — e.g. your company, clients, project code names.",
      domains: "Your internal domains",
      domainsHint: "One per line — e.g. acme.lan, corp.acme.com",
      vault: "Vault for this site",
      vaultCount: "{n} placeholder(s) in memory",
      clearVault: "Clear vault",
      unmaskTool: "Restore a text",
      unmaskToolHint: "Paste text with placeholders, get your real values back.",
      restore: "Restore",
      copy: "Copy",
      stats: "{n} values protected so far",
      privacyLine: "No servers. No analytics. No network access.",
      saved: "Saved",
      settings: "Settings",
    },
    tr: {
      appTagline: "Stay promptonymous. Yapay zeka sadece takma adları görür.",
      themeLabel: "Görünüm", themeAuto: "◐ Otomatik", themeLight: "☀ Açık", themeDark: "☾ Koyu",
      found: "Kişisel veri bulundu",
      warnOnly: "Hassas içerik tespit edildi",
      foundIntro: "Bu değerler {site} sitesine gidecek. Promptonym bunları yer tutucularla değiştirebilir ve gelen cevapta gerçek değerleri sadece senin ekranında geri açar.",
      warnIntro: "Bu metin hassas görünüyor. Maskeleme burada işe yaramaz: sorun tek bir değer değil, içeriğin kendisi. Göndermeden önce lütfen kontrol et.",
      warnNote: "⚠ işaretli maddeler içeriğin kendisiyle ilgilidir; maskeleme bunları gizlemez.",
      maskSend: "Maskele ve gönder",
      maskOnly: "Maskele, ben kontrol edeyim",
      maskPaste: "Maskeli yapıştır",
      sendAnyway: "Olduğu gibi gönder",
      pasteAnyway: "Olduğu gibi yapıştır",
      cancel: "Vazgeç",
      preview: "Yapay zekanın göreceği metin",
      maskedToast: "{n} değer maskelendi — yapay zeka sadece yer tutucuları görüyor.",
      copiedToast: "Gerçek değerler geri açılarak kopyalandı.",
      pressSend: "Maskelendi. Hazır olduğunda gönder'e bas.",
      warnToast: "Dikkat: hassas içerik ({what}).",
      localNote: "Kontrol cihazında yapıldı. Hiçbir yere bir şey gönderilmedi.",
      enabledHere: "Bu sitede koruma",
      unsupported: "Promptonym desteklenen yapay zeka sohbet sitelerinde çalışır. Kullanmak için birini aç (ChatGPT, Gemini, Claude…).",
      mode: "Kişisel veri bulunduğunda",
      modeAsk: "Bana sor",
      modeAuto: "Otomatik maskele",
      reveal: "Cevaplarda gerçek değerleri göster",
      revealHover: "Üzerine gelince (en gizli)",
      revealInline: "Sayfada doğrudan",
      revealOff: "Kapalı",
      copyUnmask: "Kopyalarken gerçek değerleri geri aç",
      persist: "Kasayı tarayıcı yeniden başlasa da sakla",
      persistHint: "Kapalı = kasa sadece bellekte durur, tarayıcı kapanınca silinir.",
      types: "Neler tespit edilsin",
      custom: "Bu kelimeleri her zaman maskele",
      customHint: "Her satıra bir tane — ör. şirket, müşteri, proje kod adları.",
      domains: "İç alan adların",
      domainsHint: "Her satıra bir tane — ör. acme.lan, corp.acme.com",
      vault: "Bu sitenin kasası",
      vaultCount: "Bellekte {n} yer tutucu",
      clearVault: "Kasayı temizle",
      unmaskTool: "Metni geri aç",
      unmaskToolHint: "Yer tutuculu metni yapıştır, gerçek değerleri geri al.",
      restore: "Geri aç",
      copy: "Kopyala",
      stats: "Şimdiye kadar {n} değer korundu",
      privacyLine: "Sunucu yok. Analitik yok. Ağ erişimi yok.",
      saved: "Kaydedildi",
      settings: "Ayarlar",
    },
  };

  function detectLang(pref) {
    if (pref === "en" || pref === "tr") return pref;
    const l = (typeof navigator !== "undefined" && (navigator.language || "")) || "";
    return l.toLowerCase().startsWith("tr") ? "tr" : "en";
  }

  function t(lang, key, vars) {
    let s = (S[lang] && S[lang][key]) || S.en[key] || key;
    if (vars) for (const k in vars) s = s.split("{" + k + "}").join(String(vars[k]));
    return s;
  }

  root.PromptonymI18n = { S, t, detectLang };
})(typeof globalThis !== "undefined" ? globalThis : this);
