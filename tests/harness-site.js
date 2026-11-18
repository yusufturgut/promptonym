/* Plays the role of the chat site. */
const sent = document.getElementById("sent");
function log(text) { const d = document.createElement("div"); d.textContent = text; sent.append(d); window.SENT = (window.SENT || []).concat(text); }
function reply(text) {
  // a fake model that echoes placeholders back
  const toks = text.match(/\[[A-Z_]+_\d+\]/g) || [];
  document.getElementById("reply").textContent = "Sure! Reply for " + (toks.join(", ") || "you") + ".";
}
document.getElementById("send1").addEventListener("click", () => { const ta = document.getElementById("ta"); log(ta.value); reply(ta.value); ta.value = ""; });
document.getElementById("ta").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); document.getElementById("send1").click(); } });
document.getElementById("send2").addEventListener("click", () => { const ce = document.getElementById("ce"); log(ce.innerText); reply(ce.innerText); ce.textContent = ""; });
