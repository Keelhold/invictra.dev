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
  const num = id => Math.max(0, +$(id).value || 0);
  const run = () => {
    const deal = num("c-deal"), deals = num("c-deals"), weeks = Math.min(52, num("c-weeks")), lost = Math.min(100, num("c-lost")) / 100;
    $("c-delay").textContent = usd(deal * deals * (1 - lost) * weeks / 52);
    $("c-loss").textContent = usd(deal * deals * lost);
  };
  for (const id of ["c-deal", "c-deals", "c-weeks", "c-lost"]) $(id).addEventListener("input", run);
  run();
}
