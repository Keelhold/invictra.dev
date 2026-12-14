// Site search on /search/: reads /search-index.json from this site and searches it in the browser. Nothing is sent anywhere.
const form = document.getElementById('search-form'), out = document.getElementById('results'), input = document.getElementById('q');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
let index = null;
async function search(q) {
  const terms = norm(q).split(/\s+/).filter(Boolean);
  if (!terms.length) { out.innerHTML = ''; return; }
  index = index || await fetch('/search-index.json').then(r => r.json());
  const hits = [];
  for (const d of index) {
    const hay = norm(d.title + ' ' + d.heading + ' ' + d.text);
    if (!terms.every(t => hay.includes(t))) continue;
    const score = terms.reduce((s, t) => s + (norm(d.heading).includes(t) ? 3 : 0) + (norm(d.title).includes(t) ? 2 : 0) + 1, 0);
    const i = norm(d.text).indexOf(terms[0]);
    let snip = d.text.slice(Math.max(0, i - 60), i + 140);
    if (i > 60) snip = '…' + snip;
    hits.push({d, score, snip});
  }
  hits.sort((a, b) => b.score - a.score);
  const mark = s => terms.reduce((h, t) => h.replace(new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>'), esc(s));
  out.innerHTML = `<p>${hits.length} result${hits.length === 1 ? '' : 's'} for “${esc(q)}”.</p>` +
    (hits.length ? '<ol class="plain results">' + hits.slice(0, 30).map(({d, snip}) =>
      `<li><a href="${esc(d.url)}">${esc(d.heading)}</a> <span class="where">· ${esc(d.title)}</span><br>${mark(snip)}</li>`).join('') + '</ol>' : '');
}
const q0 = new URLSearchParams(location.search).get('q') || '';
input.value = q0;
document.getElementById('search-nojs').hidden = true;
form.addEventListener('submit', e => { e.preventDefault(); history.replaceState(null, '', '?q=' + encodeURIComponent(input.value)); search(input.value).then(() => out.focus()); });
if (q0) search(q0);
