// The page is evidence. Page check, verify, sourced claims, receipt, figure trails, copy.
// Everything runs in this browser. Nothing you drop, paste or verify is sent anywhere.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const enc = new TextEncoder();
const sha = async data => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const short = h => h.slice(0, 4) + '…' + h.slice(-4);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const getJSON = url => fetch(url, {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null);
const here = location.pathname.replace(/index\.html$/, ''), dir = new URL('.', location.href).href;

// ---- the mark: its cut stays pale until the check has run, light when all 64 characters agree,
// and turn red when any differ. The words follow the light.
const seal = $('#seal'), crest = $('.crest'), verdict = $('#verdict');
let seen = false, pending = null; let inkDone = null;
new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { seen = true; io.disconnect(); pending && pending(); } }, {threshold: .25}).observe(crest);
function ink(bad, all) {        // bad: Set of differing character positions; all=false leaves the cut pale
  const run = () => {
    crest.classList.toggle('on', all && !bad.size); crest.classList.toggle('bad', bad.size > 0);
    inkDone && setTimeout(inkDone, still.matches ? 0 : 1300);
  };
  seen ? run() : pending = run;
}

// ---- 1. page check: SHA-256 of the exact HTML this address serves, against the record published at build time
// Cloudflare, which serves this site, adds its bot-check script before </body> with a fresh ID each time.
// Only that exact script is removed before hashing: every character must match except the three IDs, and
// those must look like IDs. Anything else added still changes the fingerprint. The CSP stops it running.
const CF = ["<script>(function(){function c(){var b=a.contentDocument||(a.contentWindow&&a.contentWindow.document);if(b){var d=b.createElement('script');d.innerHTML=\"window.__CF$cv$params={r:'", "',t:'", "'};var l=window.parent.location,o;try{o=new URL(l.origin).origin}catch(e){try{o=new URL(new URL(l.href).origin).origin}catch(e){o=''}}var u='/cdn-cgi/challenge-platform/scripts/jsd/main.js?ray=", "',a=document.createElement('script');a.src=o?new URL(u,o).href:u;document.getElementsByTagName('head')[0].appendChild(a);\";b.getElementsByTagName('head')[0].appendChild(d)}}if(document.body){var a=document.createElement('iframe');a.height=1;a.width=1;a.style.position='absolute';a.style.top=0;a.style.left=0;a.style.border='none';a.style.visibility='hidden';document.body.appendChild(a);if('loading'!==document.readyState)c();else if(window.addEventListener)document.addEventListener('DOMContentLoaded',c);else{var e=document.onreadystatechange||function(){};document.onreadystatechange=function(b){e(b);'loading'!==document.readyState&&(document.onreadystatechange=e,c())}}}})();</script>"];
const CF_ID = [/^[0-9a-f]{16}$/, /^[A-Za-z0-9+/]{1,64}={0,2}$/, /^[0-9a-f]{16}$/];
function unwrapCDN(buf) {
  const t = new TextDecoder().decode(buf), end = '</body></html>\n', i = t.lastIndexOf('<script>', t.length - end.length);
  if (i < 0 || !t.endsWith(end)) return buf;
  const s = t.slice(i, t.length - end.length), ids = []; let k = 0;
  for (let p = 0; p < CF.length; p++) {
    if (!s.startsWith(CF[p], k)) return buf;
    k += CF[p].length; if (p === CF.length - 1) break;
    const stop = s.indexOf(CF[p + 1].slice(0, 2), k); if (stop < 0) return buf;
    ids.push(s.slice(k, stop)); k = stop;
  }
  if (k !== s.length || ids.some((v, n) => !CF_ID[n].test(v)) || ids[0] !== ids[2]) return buf;
  return enc.encode(t.slice(0, i) + end);
}
const line = $('#proof-line'), strip = $('#strip');
let self = {hash: '', status: 'pending', record: null};
const groups = (h, want, n) => h.match(new RegExp(`.{${n}}`, 'g')).map((g, k) => `<span>${[...g].map((c, j) => want && want[k * n + j] !== c ? `<b class="x">${c}</b>` : c).join('')}</span>`).join('');
async function selfProof() {
  try {
    const [buf, rec] = await Promise.all([
      fetch(location.href.split('#')[0], {cache: 'no-store'}).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)),
      getJSON(dir + 'page-fingerprint.json')]);
    self.hash = hex(await sha(unwrapCDN(buf))); self.record = rec;
    const want = rec && rec.pages && (rec.pages[here] || rec.pages['/']);
    self.want = want || '';
    self.status = !want ? 'none' : want === self.hash ? 'match' : 'mismatch';
  } catch (e) { self.status = 'error'; }
  showSelf();
}
function showSelf() {
  const {hash, want, status} = self;
  const bad = new Set(want && hash && want !== hash ? [...hash].map((c, i) => c !== want[i] ? i : -1).filter(i => i >= 0) : []);
  seal.dataset.state = status; strip.dataset.state = status;
  const text = {
    match: ['<b>Seal intact.</b> The page you received is, byte for byte, the page we published.', 'The two fingerprints agree in all 64 characters. Watching for changes while the page is open.'],
    mismatch: [`<b>Seal broken.</b> ${bad.size} of 64 characters differ from the published record. Reload once. If it still differs, do not rely on this copy: run the command under Check this page, or write to security at invictra dot dev.`, `<b>The two fingerprints differ</b> in ${bad.size} of 64 characters, marked in red.`],
    changed: [`<b>Arrived intact, then changed in this browser.</b> What we sent matched its record. Since then: ${esc(changed.what)}. Extensions and page translators do this, so the cut is pale again.`, `The page arrived intact. <b>It then changed in this browser</b>: ${esc(changed.what)}. Extensions and page translators do this.`],
    none: ['<b>Not checked.</b> This copy has no published record to compare with, so the cut stays pale.', 'There is no published record to compare with.'],
    error: ['<b>Not checked.</b> The fingerprint could not be computed here, so the cut stays pale.', 'This page’s fingerprint could not be computed here.'],
  }[status];
  const put = () => { inkDone = null; verdict.innerHTML = text[0]; };
  if (status === 'match' && !still.matches) inkDone = put; else put();
  line.innerHTML = text[1];
  if (hash) { strip.hidden = false; $('#fp').innerHTML = groups(hash, want, 4); $('#fp-got').innerHTML = groups(hash, want, 8); }
  $('#fp-pub').innerHTML = want ? groups(want, null, 8) : 'No record published for this copy.';
  ink(bad, status === 'match' || status === 'mismatch');
  if (status === 'match') listVersions();
  if (!watching && hash) { watching = true; watch.observe(document.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['src', 'href', 'action', 'formaction', 'srcdoc']}); }
}
// ---- the watch: once the fingerprint is taken, anything that alters the page in the browser (an injected script or
// frame, a rewritten link, changed text) breaks the seal live. Only this page's own moving parts are ignored.
const OWN = '#seal, #strip, #proof, #trail, #verify-form, #claim-panel, #receipt-out, #impact, #quiz, #worth, [data-copy], .bill .count, .bill .gauge, .tiers .n, .tiers .sub, .total, .found, #q-buy';
let watching = false; const changed = {n: 0, what: ''};
const ours = n => { const e = n.nodeType === 1 ? n : n.parentElement; return !e || !!e.closest(OWN); };
const kindOf = n => n.nodeType === 3 ? 'new text' : n.nodeType === 1 ? `a new ${n.tagName.toLowerCase()} element` : '';
const watch = new MutationObserver(list => {
  let first = '';
  for (const m of list) {
    if (m.type === 'childList') {
      for (const n of [...m.addedNodes, ...m.removedNodes]) {
        if (ours(n) || (n.nodeType === 3 && !n.textContent.trim()) || n.nodeType === 8) continue;
        if (n.tagName === 'A' && /^blob:/.test(n.getAttribute('href') || '')) continue;      // our own receipt download
        if (!ours(m.target)) { changed.n++; first = first || (m.addedNodes.length ? kindOf(n) : 'removed content'); }
      }
    } else if (!ours(m.target)) {
      if (m.type === 'attributes' && /^(mailto|blob):/.test(m.target.getAttribute(m.attributeName) || '')) continue;
      changed.n++; first = first || (m.type === 'attributes' ? `a rewritten ${m.attributeName} on a ${m.target.tagName.toLowerCase()}` : 'changed text');
    }
  }
  if (!first || (self.status !== 'match' && self.status !== 'changed')) return;   // only a page that arrived intact can be said to have changed since
  changed.what = changed.n > 1 ? `${first} and ${changed.n - 1} more change${changed.n > 2 ? 's' : ''}` : first;
  self.status = 'changed'; showSelf();
});
// ---- the record: every published version of this page, from the published record. Nothing is kept on this device.
let listed = false;
function listVersions() {
  if (listed) return; listed = true;
  const hist = (self.record && self.record.history) || [];
  if (!hist.length) return;
  const day = t => new Date(t).toLocaleDateString('en-US', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
  $('#history').innerHTML = hist.map(v => `<li><b>${esc(day(v.date))}.</b> ${esc(v.note)}<code>${esc(v.sha256)}</code></li>`).join('');
  $('#record').hidden = false;
}
// a command that computes the same value without this page's code
$('#proof-cmd').textContent = `curl -s ${location.origin}${location.pathname} | perl -0pe 's#<script>\\(function\\(\\)\\{function c\\(\\).*?</script>(?=</body></html>\\n\\z)##s' | sha256sum`;

// ---- 2. copy as command
$$('[data-copy]').forEach(b => { const label = b.textContent; b.addEventListener('click', async () => {
  const t = $(b.dataset.copy).textContent;
  try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch (_) { b.textContent = 'Select it'; }
  setTimeout(() => b.textContent = label, 1800);
}); });

// ---- 3. verify a file or text: hash locally, look it up in the registry if one is published
const out = $('#verify-out');
let registry;
const canonical = t => t.replace(/\r\n?/g, '\n').normalize('NFC').split('\n').map(l => l.replace(/[ \t ]+$/, '')).join('\n').replace(/^\n+|\n+$/g, '');
const emailPart = t => { const ls = canonical(t).split('\n'), i = ls.findIndex(l => l.startsWith('This email is verifiable:')); if (i >= 0) ls.splice(i, 1); return canonical(ls.join('\n')); };
async function lookup(h) {    // same format as /v/registry.json: k finds it, c confirms it, d is the date under the code
  const code = h.slice(0, 12), k = hex(await sha('invictra-verify:key:' + code));
  const hit = (registry || []).find(e => e.k === k);
  if (!hit || hit.c !== hex(await sha('invictra-verify:check:' + h))) return null;
  const pad = await sha('invictra-verify:date:' + code);
  const d = String.fromCharCode(...(hit.d.match(/../g) || []).map((x, i) => parseInt(x, 16) ^ pad[i]));
  return /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}) : 'an unrecorded date';
}
async function verify(data, what) {
  const h = hex(await sha(data));
  const reg = self.record && self.record.registry;
  if (reg && registry === undefined) registry = await getJSON(reg) || [];
  let date = null;
  if (reg) {   // raw bytes first, then the text in the canonical email form
    date = await lookup(h);
    if (!date) date = await lookup(hex(await sha(emailPart(typeof data === 'string' ? data : new TextDecoder().decode(data)))));
  }
  const want = $('#verify-want').value.toLowerCase().replace(/[^0-9a-f]/g, '');
  const cmp = !want ? '' : want === h ? '<p><b>The two fingerprints are the same.</b></p>' : `<p><b class="x">The two fingerprints differ.</b>${want.length !== 64 ? ' The one you gave is not 64 characters long.' : ''}</p>`;
  const verdict = !reg ? '' : date ? `<p><b>Matches an Invictra record from ${esc(date)}.</b></p>` : '<p><b>Not in our record.</b></p>';
  out.innerHTML = `<p><b>${esc(what)}</b></p><p class="mono">${esc(h.match(/.{8}/g).join(' '))}</p>${cmp}${verdict}<p class="quiet">Computed on this device.</p>`;
  out.scrollIntoView({block: 'nearest', behavior: still.matches ? 'auto' : 'smooth'});
}
const fromFile = f => f.arrayBuffer().then(b => verify(b, f.name || 'File'));
$('#verify-file').addEventListener('change', e => e.target.files[0] && fromFile(e.target.files[0]));
$('#verify-form').addEventListener('submit', e => { e.preventDefault(); const t = $('#verify-text').value; t ? verify(t, 'Pasted text') : out.textContent = 'Paste some text or choose a file first.'; });
document.addEventListener('paste', e => {      // paste anywhere outside a field
  const t = e.clipboardData && e.clipboardData.getData('text/plain');
  if (t && !e.target.closest('input, textarea')) verify(t, 'Pasted text');
});
['dragenter', 'dragover'].forEach(t => crest.addEventListener(t, e => { e.preventDefault(); crest.classList.add('drop'); }));
['dragleave', 'drop'].forEach(t => crest.addEventListener(t, () => crest.classList.remove('drop')));
crest.addEventListener('drop', e => {
  e.preventDefault();
  const f = e.dataTransfer.files[0], t = e.dataTransfer.getData('text/plain');
  if (f) fromFile(f); else if (t) verify(t, 'Dropped text');
});

// ---- 4. sourced claims: each Source button opens the exact source and its fingerprint as fetched at build time
let claims;
const panel = $('#claim-panel');
let opener = null;
async function openClaim(btn) {
  claims = claims || await getJSON(dir + 'claims.json') || {claims: {}};
  const c = claims.claims[btn.dataset.claim];
  if (!c) return;
  closeClaim();
  opener = btn; btn.setAttribute('aria-expanded', 'true');
  panel.innerHTML = `<p><b>${esc(c.claim)}</b></p>
    <blockquote>${esc(c.quote)}</blockquote>
    <dl><div><dt>Source</dt><dd><a href="${esc(c.view || c.url)}">${esc(c.view || c.url)}</a></dd></div>
    <div><dt>SHA-256 as fetched</dt><dd class="mono">${esc(c.sha256)}</dd></div>
    <div><dt>Fetched</dt><dd>${esc(c.fetched)}</dd></div></dl>
    ${c.note ? `<p class="quiet">${esc(c.note)}</p>` : ''}
    <p style="margin-top:1rem"><button type="button" class="lnk x">Close</button></p>`;
  panel.hidden = false;
  const r = btn.getBoundingClientRect(), w = Math.min(440, innerWidth - 24);
  panel.style.width = w + 'px';
  panel.style.left = Math.max(12, Math.min(r.left + scrollX - 20, scrollX + innerWidth - w - 12)) + 'px';
  panel.style.top = r.bottom + scrollY + 10 + 'px';
  panel.querySelector('.x').addEventListener('click', () => closeClaim(true));
  panel.focus();
}
// the source dialog is modal: Tab stays inside it until it closes
panel.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...panel.querySelectorAll('a, button')], a = f[0], z = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === a || document.activeElement === panel)) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } });
function closeClaim(back) {
  if (panel.hidden) return;
  panel.hidden = true;
  if (opener) { opener.setAttribute('aria-expanded', 'false'); back && opener.focus(); opener = null; }
}
$$('[data-claim]').forEach(b => b.addEventListener('click', () => b.getAttribute('aria-expanded') === 'true' ? closeClaim(true) : openClaim(b)));
document.addEventListener('click', e => !panel.hidden && !panel.contains(e.target) && !e.target.closest('[data-claim]') && closeClaim());

// ---- 5. receipt: an HTML copy of what this page promised, with its fingerprint. A record, not a signature.
$('#receipt').addEventListener('click', async () => {
  claims = claims || await getJSON(dir + 'claims.json') || {claims: {}};
  const now = new Date(), when = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const promises = $$('[data-promise]').map(el => [el.dataset.promise, el.innerText.replace(/\s+/g, ' ').trim()]);
  const rows = rs => rs.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
  const sourced = Object.values(claims.claims).map(c => [c.claim, c.url, c.sha256, c.fetched]);
  const status = {match: 'matches the published record', mismatch: 'DOES NOT match the published record', changed: 'the page changed in the browser after it arrived', none: 'no published record was available', error: 'could not be computed'}[self.status] || 'not yet computed';
  const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Invictra page receipt ${when}</title>
<style>body{font:15px/1.6 Georgia,'Times New Roman',serif;max-width:760px;margin:56px auto;padding:0 24px;color:#000}h1{font:400 34px/1.1 Didot,'Bodoni 72',Georgia,serif;margin:0 0 24px;padding-bottom:20px;border-bottom:2px solid #000}h2{font:700 15px/1.4 Georgia,serif;margin:36px 0 8px}td{border-top:1px solid #c5ccc7;padding:8px 10px 8px 0;vertical-align:top;word-break:break-word}tr:last-child td{border-bottom:1px solid #c5ccc7}table{border-collapse:collapse;width:100%}p.n{color:#474c49;font-size:13px;margin-top:40px;padding-top:16px;border-top:2px solid #000}.m{font:12px ui-monospace,monospace;word-break:break-all}</style>
<h1>Receipt: what invictra.dev promised</h1>
<p>Page <b>${esc(location.href.split('#')[0])}</b><br>Saved ${esc(when)} (by this browser’s clock)<br>
Page fingerprint (SHA-256 of the page’s HTML): <span class="m">${esc(self.hash || 'not computed')}</span><br>Record check: ${status}${self.record ? ` (record built ${esc(self.record.built)})` : ''}</p>
<h2>What the page said</h2><table>${rows(promises)}</table>
<h2>Claims with a source</h2><table><tr><td>Claim</td><td>Source</td><td>SHA-256 of the source when the page was built</td><td>Fetched</td></tr>${rows(sourced)}</table>
<p class="n">This receipt was made by your browser from the page in front of you. It is a record you keep, not a cryptographic signature: it does not prove who made it, and anyone can edit a file. What makes it checkable is the page fingerprint: if the page at that address, or a copy of it, hashes to the same SHA-256, it said exactly what is recorded here.</p></html>`;
  const blob = new Blob([html], {type: 'text/html'}), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `invictra-receipt-${when.slice(0, 16).replace(/[:T]/g, '')}.html`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  $('#receipt-out').textContent = `Receipt saved. Its own fingerprint: ${short(hex(await sha(html)))}`;
});

// ---- 6. figure trails: press a figure on the sample page, see what it was counted from
const trail = $('#trail'), arts = $$('#trail article'), figs = $$('[data-trail]');
const closer = Object.assign(document.createElement('button'), {type: 'button', className: 'lnk x', textContent: 'Close'});
let figOpen = null;
function showTrail(id, btn) {
  figs.forEach(f => f.setAttribute('aria-expanded', String(f === btn)));
  arts.forEach(a => a.hidden = a.id !== id);
  trail.classList.toggle('open', !!btn); figOpen = btn || null;
  if (btn) {
    const a = $('#' + id); a.append(closer); a.tabIndex = -1; a.focus({preventScroll: true});
    if (matchMedia('(max-width:820px)').matches) btn.scrollIntoView({block: 'start'});   // the sheet rises from below, so lift the figure clear of it
  }
}
figs.forEach(f => { f.setAttribute('aria-controls', 'trail'); f.addEventListener('click', () => f === figOpen ? showTrail('t-intro') : showTrail(f.dataset.trail, f)); });
closer.addEventListener('click', () => { const b = figOpen; showTrail('t-intro'); b && b.focus(); });
showTrail('t-intro');
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; closeClaim(true); if (figOpen) closer.click(); });

// ---- 7. the figure that changes: published, sourced figures, one at a time, with pause and next (D-0003, WCAG 2.2.2).
// It also holds while the pointer or focus is on it. With reduced motion it never turns by itself.
{
  const lines = $$('#impact .line'), box = $('#impact');
  let k = 0, timer = 0, held = false, hover = false;
  const show = i => { k = (i + lines.length) % lines.length; lines.forEach((l, j) => l.classList.toggle('cur', j === k));
    box.classList.remove('run'); void box.offsetWidth; box.classList.add('run'); };
  const tick = () => { clearInterval(timer); box.classList.toggle('held', held || hover);
    if (!held && !hover && !still.matches) timer = setInterval(() => show(k + 1), 7000); };
  show(Math.floor(Math.random() * lines.length));   // a random first figure keeps the headline test fair
  const pause = $('#impact-pause');
  pause.hidden = still.matches;
  pause.addEventListener('click', () => { held = !held; pause.setAttribute('aria-pressed', held); pause.textContent = held ? 'Play' : 'Pause'; tick(); });
  $('#impact-next').addEventListener('click', () => { show(k + 1); tick(); });
  ['mouseenter', 'focusin'].forEach(t => box.addEventListener(t, () => { hover = true; tick(); }));
  ['mouseleave', 'focusout'].forEach(t => box.addEventListener(t, () => { hover = false; tick(); }));
  tick();
}

// ---- 8. the readiness instrument: eight answers fill an evidence map on this page. Nothing leaves it unless the person sends it.
{
  const quiz = $('#quiz'), qout = $('#quiz-out'), sets = $$('#quiz fieldset'), KEY = 'invictra-readiness', map = $('#emap');
  const EV = JSON.parse($('#evidence').textContent), areas = EV.areas;
  const answers = () => sets.map(f => (f.querySelector('input:checked') || {}).value || '');
  const word = {y: 'Yes', n: 'No', u: 'Not sure', '': 'Not answered'};
  const today = () => new Date().toISOString().slice(0, 10);
  let savedNote = '', qfile = null, saved = null;
  // the map: one cell per area, each a button that takes you to its question
  map.innerHTML = areas.map((a, i) => `<button type="button" data-i="${i}"><span class="n">${i + 1}</span>${esc(a.area)}<em>Not answered</em></button>`).join('');
  map.hidden = false;
  const cells = $$('#emap button');
  // under each question, what a No or Not sure opens: the check, what the reviewer asks for, and where it maps
  sets.forEach((f, i) => {
    const a = areas[i], d = document.createElement('div');
    d.className = 'gap'; d.hidden = true;
    const fw = [...a.aiuc.map(x => `AIUC-1 ${x.id}, ${x.title} (${x.coverage === 'partial' ? 'Tallyward covers part of it' : 'Tallyward output is evidence only'})`),
                ...a.eu.map(x => `EU AI Act ${x}`), ...a.nist.map(x => `NIST AI RMF ${x}`)];
    d.innerHTML = `<p><b>The check that proves it.</b> ${a.checks.map(c => `<code class="nb">${esc(c.id)}</code> ${esc(c.title)}.`).join(' ')}${a.limit ? ' ' + esc(a.limit) : ''}</p>
      <p><b>What the reviewer asks to see.</b> ${esc(a.ask)}</p>
      <p><b>Where it maps.</b></p><ul>${fw.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <p><b>First step.</b> ${esc(f.dataset.fix)}</p>`;
    f.appendChild(d);
  });
  function render() {
    const a = answers(), done = a.filter(Boolean).length;
    saved = null;
    a.forEach((v, i) => {
      cells[i].className = v; cells[i].querySelector('em').textContent = v === 'y' ? 'You can show it' : v ? 'A reviewer will find it' : 'Not answered';
      sets[i].querySelector('.gap').hidden = !(v === 'n' || v === 'u');
    });
    if (!done) { qout.innerHTML = ''; return; }
    const show = areas.filter((x, i) => a[i] === 'y'), gaps = areas.filter((x, i) => a[i] === 'n' || a[i] === 'u');
    const unsure = a.filter(v => v === 'u').length;
    qout.innerHTML = `<p class="score">${done < sets.length ? `${done} of ${sets.length} answered.` : gaps.length ? `${gaps.length} of ${sets.length} areas a reviewer will find open.` : 'Every area answered yes.'}</p>
      ${show.length ? `<p><b>What you can show today</b>, if you bring the evidence:</p><ul>${show.map(x => `<li>${esc(x.area)}: ${esc(x.ask)}</li>`).join('')}</ul>` : ''}
      ${gaps.length ? `<p><b>What you cannot show yet.</b>${unsure ? ' A reviewer reads “not sure” as no.' : ''}</p><ul>${gaps.map(x => `<li>${esc(x.area)}: run <code class="nb">${esc(x.checks[0].id)}</code>, then close what it finds.</li>`).join('')}</ul>` : ''}
      ${done === sets.length ? `<p class="acts"><button type="button" class="btn" id="quiz-file">Keep my result</button><button type="button" class="lnk" id="quiz-send">Send my answers</button><button type="button" class="lnk" id="quiz-keep">${savedNote ? 'Forget my answers on this device' : 'Keep my answers on this device'}</button></p><div id="quiz-saved" aria-live="polite"></div><p class="small quiet" id="quiz-note">${esc(savedNote || 'Nothing is kept unless you ask. Sending opens your own email, with your answers written in.')}</p>` : ''}`;
  }
  const asText = a => 'Invictra readiness check, ' + today() + '\n\n' + sets.map((f, i) => `${i + 1}. ${f.querySelector('legend').textContent}\n   ${word[a[i]]}`).join('\n') + '\n' +
    (qfile ? `\nQuestionnaire: ${qfile.name}, SHA-256 ${qfile.sha256}\n` : '');
  const result = a => JSON.stringify({made: new Date().toISOString(), page: 'https://invictra.dev/#quiz', tallyward: EV.tallyward, questionnaire: qfile,
    answers: areas.map((x, i) => ({area: x.area, question: sets[i].querySelector('legend').textContent, answer: word[a[i]], checks: x.checks.map(c => c.id), evidence: x.ask}))}, null, 1) + '\n';
  // keyboard first: Y, N or ? answers the question you are on and moves to the next
  quiz.addEventListener('keydown', e => {
    const f = e.target.closest('fieldset'), v = {y: 'y', n: 'n', '?': 'u'}[e.key.toLowerCase()];
    if (!f || !v || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const r = f.querySelector(`input[value="${v}"]`); r.checked = true; render();
    const next = sets[sets.indexOf(f) + 1];
    (next ? next.querySelector('input:checked') || next.querySelector('input') : qout.querySelector('button') || r).focus();
  });
  map.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const f = sets[+b.dataset.i]; (f.querySelector('input:checked') || f.querySelector('input')).focus();
    f.scrollIntoView({block: 'center', behavior: still.matches ? 'auto' : 'smooth'});
  });
  // the questionnaire: fingerprinted here, never uploaded
  const qin = $('#qfile-in'), qbox = $('#qfile'), qres = $('#qfile-out');
  async function takeFile(file) {
    const h = hex(await sha(await file.arrayBuffer()));
    qfile = {name: file.name, bytes: file.size, sha256: h};
    qres.innerHTML = `<p class="mono">${esc(h.match(/.{8}/g).join(' '))}</p><p class="small">${esc(file.name)}, ${file.size.toLocaleString('en-US')} bytes, fingerprinted on this device at ${new Date().toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})}. The file was read here and was not uploaded.</p>`;
    render();
  }
  qin.addEventListener('change', () => qin.files[0] && takeFile(qin.files[0]));
  ['dragenter', 'dragover'].forEach(t => qbox.addEventListener(t, e => { e.preventDefault(); e.stopPropagation(); qbox.classList.add('drop'); }));
  ['dragleave', 'drop'].forEach(t => qbox.addEventListener(t, () => qbox.classList.remove('drop')));
  qbox.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); const f = e.dataTransfer.files[0]; if (f) takeFile(f); });
  quiz.addEventListener('change', e => e.target.name && e.target.name.startsWith('q') && render());
  quiz.addEventListener('submit', e => e.preventDefault());
  qout.addEventListener('click', async e => {
    const id = e.target.id, a = answers();
    if (id === 'quiz-send') {
      const to = ($('#mail-contact').getAttribute('href') || '').replace(/^mailto:/, '').split('?')[0];
      location.href = `mailto:${to}?subject=${encodeURIComponent('Readiness check')}&body=${encodeURIComponent(asText(a))}`;
    } else if (id === 'quiz-file') {
      const body = saved || result(a), name = `invictra-readiness-${today()}.json`, h = hex(await sha(body));
      saved = body;
      const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([body], {type: 'application/json'}));
      l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 4000);
      $('#quiz-saved').innerHTML = `<p><b>Saved ${esc(name)}.</b> Its SHA-256, computed on this device:</p><p class="mono">${esc(h.match(/.{8}/g).join(' '))}</p>
        <p class="small">To check later that the file is unchanged, run this where you saved it and compare:</p>
        <div class="cmd"><code id="quiz-cmd">shasum -a 256 ${esc(name)}</code><button type="button" data-copy="#quiz-cmd">Copy</button></div>
        <p class="small quiet">On Windows: <code>certutil -hashfile ${esc(name)} SHA256</code>. The fingerprint shows the file is unchanged, not who made it: your answers become signed evidence when Tallyward runs the checks on your own exports.</p>`;
      const b = $('#quiz-saved [data-copy]');
      b.addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#quiz-cmd').textContent); b.textContent = 'Copied'; } catch (_) { b.textContent = 'Select it'; } setTimeout(() => b.textContent = 'Copy', 1800); });
    } else if (id === 'quiz-keep') {
      try {
        if (savedNote) { localStorage.removeItem(KEY); savedNote = ''; }
        else { localStorage.setItem(KEY, JSON.stringify({a, when: Date.now()})); savedNote = 'Kept on this device only. When you come back, your answers will be here.'; }
      } catch (_) { savedNote = ''; }
      render();
    }
  });
  try {   // only present if the person asked for it with "Keep my answers on this device"
    const kept = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (kept && Array.isArray(kept.a)) {
      kept.a.forEach((v, i) => { const r = sets[i] && sets[i].querySelector(`input[value="${v}"]`); if (r) r.checked = true; });
      savedNote = `Your answers from ${new Date(kept.when).toLocaleDateString('en-US', {day: 'numeric', month: 'long', year: 'numeric'})}, kept on this device because you asked.`;
    }
  } catch (_) {}
  render();
}
// the license for your count, worked as a bill: the rates are read from the table above, so the page holds one copy of each price
const qn = document.getElementById('q-n');
if (qn) {
  const at = k => +document.querySelector(`[data-promise="${k}"]`).textContent.replace(/\D/g, '');
  const floor = at('Console floor'), top = at('Console ceiling'), out = document.getElementById('q-y'), fo = document.getElementById('q-f');
  const note = document.getElementById('q-note'), yrs = document.getElementById('q-yrs'), yh = document.getElementById('q-yh'), live = document.getElementById('q-live'), gauge = $('.bill .gauge'), buy = document.getElementById('q-buy');
  const bands = [[100, 300, at('Console, 101 to 300')], [300, 2000, at('Console, 301 to 2,000')], [2000, 10000, at('Console, 2,001 to 10,000')], [10000, Infinity, at('Console, above 10,000')]];
  const bill = n => bands.reduce((s, [lo, hi, r]) => s + r * Math.max(0, Math.min(n, hi) - lo), floor);
  const capN = 10000 + Math.floor((top - bill(10000)) / bands[3][2]) + 1;   // the first count the ceiling holds down
  const usd = v => '$' + Math.round(v).toLocaleString('en-US'), num = v => v.toLocaleString('en-US');
  const cell = (row, cls) => row.appendChild(Object.assign(document.createElement('dd'), {className: cls}));
  const rows = [...document.querySelectorAll('.tiers > div')].map((row, i, all) => { row.classList.add('band'); row.classList.toggle('cap', i === all.length - 1); const n = cell(row, 'n'); row.insertBefore(n, row.querySelector('dd')); return {row, n, sub: cell(row, 'sub')}; });
  const segs = [[0, 100], ...bands.slice(0, 3).map(([lo, hi]) => [lo, hi]), [10000, capN]];
  gauge.innerHTML = segs.map(([, hi], i) => `<span>${i ? '' : '<b class="lo">1</b>'}<i></i><b${hi === capN ? ` title="${num(capN)} people: where the ${usd(top)} ceiling takes over"` : ''}>${hi === capN ? 'ceiling' : num(hi)}</b></span>`).join('');
  gauge.querySelectorAll('span').forEach((s, i) => s.style.setProperty('--i', i));   // each band fills after the one below it
  const fill = [...gauge.querySelectorAll('i')];
  qn.hidden = qn.labels[0].hidden = gauge.hidden = false;
  // strict whole counts: digits and commas only; 2.7 and 1e4 are refused with a reason, never rounded or expanded
  const read = v => {
    const s = v.trim();
    if (!s) return {why: ''};
    if (/^[\d,\s]+$/.test(s)) { const n = +s.replace(/[,\s]/g, ''); return n >= 1 && Number.isSafeInteger(n) ? {n} : {why: n ? 'That count is too long to read. Type it in digits, such as 25,000.' : 'The count starts at 1 person.'}; }
    if (/^[\d,]*\.\d*$/.test(s) && /\d/.test(s)) { const d = +s.replace(/,/g, ''); return {why: `People are counted whole: type ${num(Math.floor(d) || 1)} or ${num(Math.floor(d) + 1)}, not ${s}.`}; }
    if (/^\d*\.?\d*e/i.test(s)) return {why: `Type the count in digits, such as 10,000. A short form like ${s} is not read.`};
    if (/^-/.test(s)) return {why: 'The count starts at 1 person.'};
    return {why: 'Type digits only, with commas if you like, such as 1,250.'};
  };
  let hush;
  const say = t => { clearTimeout(hush); hush = setTimeout(() => { live.textContent = t; }, 900); };   // the screen reader hears the result once typing pauses, not every key
  const clear = why => {
    note.textContent = why; qn.setAttribute('aria-invalid', String(!!why));
    out.innerHTML = '<span class="k">Type how many staff and contractors signed in during the last 90 days.</span>'; fo.textContent = ''; yrs.hidden = yh.hidden = true; buy.textContent = 'Ask for a quote'; buy.removeAttribute('data-n');
    rows.forEach(r => { r.row.classList.add('off'); r.row.classList.remove('x', 'eq'); r.n.textContent = r.sub.textContent = ''; }); fill.forEach(f => f.style.setProperty('--f', 0));
    say(why || '');
  };
  const show = n => {
    note.textContent = ''; qn.removeAttribute('aria-invalid');
    const raw = bill(n), y = Math.min(top, raw), people = `${num(n)} ${n === 1 ? 'person' : 'people'}`;
    rows.forEach((r, i) => {
      const [lo, hi, rate] = i === 0 ? [0, 100, 0] : bands[i - 1] || [], k = Math.max(0, Math.min(n, hi) - lo), cap = i > bands.length;
      const lit = cap ? raw > top : i === 0 || k > 0;
      r.row.classList.toggle('off', !lit);
      // a band the count never reaches shows its rate only: no count, no $0
      r.n.textContent = !lit ? '' : cap ? `the bands make ${usd(raw)}` : i === 0 ? 'flat' : num(k);
      r.row.classList.toggle('x', !cap && i > 0 && k > 0); r.row.classList.toggle('eq', i === 0);   // people × rate = subtotal; the floor is flat
      r.sub.textContent = !lit ? '' : cap ? '−' + usd(raw - top) : usd(i === 0 ? floor : k * rate);
    });
    fill.forEach((f, i) => { const [lo, hi] = segs[i]; f.style.setProperty('--f', Math.min(1, Math.max(0, (n - lo) / (hi - lo)))); });
    out.innerHTML = `<span class="k">A year at ${people}${y === top ? ', the ceiling' : ''}</span> <span class="tot">${usd(y).replace(/,/g, '<span class="cm">,</span>')}</span>`;   // Bodoni's comma reads as a full stop at this size
    // D-0101: the founding ramp and the $4,000 credit go to 2,001 people or more, a three-year prepay, or an invitation; up to ten customers
    const big = n > 2000;
    fo.textContent = big ? 'As one of up to ten founding customers, year one is half and the $4,000 pilot counts toward it.' : 'At this size, list price runs from year one unless founding terms apply.';
    yh.hidden = big;   // at 2,000 or fewer the whole grid sits under its condition
    // each year to the whole dollar, so the cards add up as printed; the lead figure is everything paid over three years, the $4,000 pilot included
    const pilot = 4000, ramp = [Math.round(y / 2) - pilot, Math.round(y * 3 / 4), y];
    yrs.innerHTML = [['Three years with the pilot', pilot + ramp[0] + ramp[1] + ramp[2]], [`Year one, after the ${usd(pilot)} pilot`, ramp[0]], ['Year two', ramp[1]], ['Year three', ramp[2]]]
      .map(([t, v]) => `<div><dt>${t}</dt><dd>${usd(v)}</dd></div>`).join('');
    yrs.hidden = false;
    buy.innerHTML = `${big ? 'Hold a founding place' : 'Ask for a quote'} <span>at ${people}</span>`; buy.dataset.n = n; buy.dataset.y = y;
    say(`A year at ${people} costs ${usd(y)}${y === top ? ', the ceiling' : ''}. ${fo.textContent}`);
  };
  // the buy step opens the visitor's own mail with the count and the year written in, as the readiness check does; with no address on the page it goes to #write
  buy.addEventListener('click', () => {
    const to = ($('#mail-contact').getAttribute('href') || '').replace(/^mailto:/, '').split('?')[0], n = +buy.dataset.n, y = +buy.dataset.y;
    if (!to || !n) return buy.setAttribute('href', '#write');
    const what = n > 2000 ? 'founding place' : 'quote', people = `${num(n)} ${n === 1 ? 'person' : 'people'}`;
    buy.href = `mailto:${to}?subject=${encodeURIComponent(`Tallyward Console: ${what} at ${people}`)}&body=${encodeURIComponent(`Staff and contractors signed in, last 90 days: ${num(n)}\nA year at that count, from the price on invictra.dev: ${usd(y)}\n\nOrganization:\nEmail domains:\n`)}`;
  });
  qn.addEventListener('input', () => {
    const v = qn.value, {n, why} = read(v);
    if (!n) return clear(why);
    const f = num(n);   // the count is printed as the page prints it, 1,000, while it is typed; the caret keeps its place among the digits
    if (f !== v) { const d = v.slice(0, qn.selectionStart).replace(/\D/g, '').replace(/^0+/, '').length; let i = 0; for (let seen = 0; i < f.length && seen < d; i++) if (f[i] !== ',') seen++; qn.value = f; qn.setSelectionRange(i, i); }
    show(n);
  });
  show(read(qn.value).n || 1000);   // the default count, or one the browser kept on going back; the live line stays quiet until someone types
  clearTimeout(hush);
}
selfProof();
