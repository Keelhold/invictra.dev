"use strict";
for (const el of document.querySelectorAll("[data-until]")) {
  const [y, m, d] = el.dataset.until.split("-").map(Number), now = new Date();
  const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  el.textContent = days > 1 ? `${days} days from today` : days === 1 ? "tomorrow" : days === 0 ? "today" : days === -1 ? "yesterday" : `${-days} days ago`;
}
const $ = id => document.getElementById(id);
if ($("c-deal")) {
  const usd = n => "$" + Math.round(n).toLocaleString("en-US");
  const LIMIT = {"c-deal": [0, 1e9, "a deal size"], "c-deals": [0, 1e5, "a count of deals"], "c-weeks": [0, 52, "weeks, at most 52 (one year)"], "c-lost": [0, 100, "a percent from 0 to 100"]};
  const read = id => {
    const s = $(id).value.trim(), [lo, hi, what] = LIMIT[id];
    if (!/^[\d,]+$/.test(s)) return {why: s ? `Type ${what} in whole digits, such as ${hi > 100 ? "12,000" : "8"}; ${s} is not read.` : `Type ${what}.`};
    const n = +s.replace(/,/g, "");
    return n >= lo && n <= hi ? {n} : {why: `Type ${what}; ${s} is outside it.`};
  };
  const run = () => {
    const v = Object.fromEntries(Object.keys(LIMIT).map(id => [id, read(id)])), bad = Object.entries(v).find(([, r]) => r.why);
    for (const id in v) $(id).setAttribute("aria-invalid", String(!!v[id].why));
    $("c-note").textContent = bad ? bad[1].why : "";
    if (bad) { $("c-delay").textContent = $("c-loss").textContent = $("c-top").textContent = "—"; return; }   // the opening figure never shows a number the inputs no longer make
    const deal = v["c-deal"].n, deals = v["c-deals"].n, weeks = v["c-weeks"].n, lost = v["c-lost"].n / 100;
    $("c-delay").textContent = $("c-top").textContent = usd(deal * deals * (1 - lost) * weeks / 52);
    $("c-loss").textContent = usd(deal * deals * lost);
  };
  for (const id of ["c-deal", "c-deals", "c-weeks", "c-lost"]) $(id).addEventListener("input", run);
  run();
}
const said = document.createElement("p"), pres = [...document.querySelectorAll(".doc pre")].filter(p => p.querySelector("code[class^='language-']:not(.language-text)"));   // commands and config, not printed output
said.className = "sr"; said.setAttribute("aria-live", "polite");   // the label stays put; this line is what a screen reader hears
if (pres.length) document.body.append(said);
for (const [i, pre] of pres.entries()) {
  const b = document.createElement("button"), line = pre.textContent.trim().split("\n")[0];
  b.type = "button"; b.className = "copy"; b.textContent = "Copy";
  b.setAttribute("aria-label", `Copy block ${i + 1}: ${line.length > 40 ? line.slice(0, 40) + "…" : line}`);
  const show = (t) => { b.textContent = said.textContent = t; setTimeout(() => { b.textContent = "Copy"; said.textContent = ""; }, 2400); };
  const select = () => {   // no clipboard (plain http, or refused): select the block so one keystroke copies it
    const r = document.createRange(); r.selectNodeContents(pre);
    getSelection().removeAllRanges(); getSelection().addRange(r); show("Selected, press Ctrl+C");
  };
  b.addEventListener("click", () => navigator.clipboard
    ? navigator.clipboard.writeText(pre.textContent.trim()).then(() => show("Copied"), select) : select());
  pre.before(b);
}
