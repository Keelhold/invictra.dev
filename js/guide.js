// Guides: day counts to the dates on the page, and the cost calculator. Runs on your device and sends nothing.
"use strict";
// [data-until="YYYY-MM-DD"]: how many days from today, counted in the reader's own calendar
for (const el of document.querySelectorAll("[data-until]")) {
  const [y, m, d] = el.dataset.until.split("-").map(Number), now = new Date();
  const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  el.textContent = days > 1 ? `${days} days from today` : days === 1 ? "tomorrow" : days === 0 ? "today" : days === -1 ? "yesterday" : `${-days} days ago`;
}
// the calculator: revenue a review pushes back, and revenue lost in reviews, over one year
const $ = id => document.getElementById(id);
if ($("c-deal")) {
  const usd = n => "$" + Math.round(n).toLocaleString("en-US");
  // whole numbers only, read as typed, the home bill's rule: 2.7, 1e4 and out-of-range values are refused with a reason, never rounded or clamped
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
    if (bad) { $("c-delay").textContent = $("c-loss").textContent = "—"; return; }
    const deal = v["c-deal"].n, deals = v["c-deals"].n, weeks = v["c-weeks"].n, lost = v["c-lost"].n / 100;
    $("c-delay").textContent = usd(deal * deals * (1 - lost) * weeks / 52);
    $("c-loss").textContent = usd(deal * deals * lost);
  };
  for (const id of ["c-deal", "c-deals", "c-weeks", "c-lost"]) $(id).addEventListener("input", run);
  run();
}
