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
const here = location.pathname.replace(/index\.html$/, ''), dir = new URL('..', import.meta.url).href;   // the site root: page.js lives in js/, and the subpages read the root's claims and fingerprint

// ---- the mark: its cut stays pale until the check has run, light when all 64 characters agree,
// and turn red when any differ. The words follow the light.
const seal = $('#seal'), crest = $('.crest'), verdict = $('#verdict');
let seen = false, pending = null; let inkDone = null;
new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { seen = true; io.disconnect(); pending && pending(); } }, {threshold: .25}).observe(crest || document.body);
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
    match: ['<b>Seal intact.</b> The page you received matches, byte for byte, the fingerprint this server publishes for it.', 'The two fingerprints agree in all 64 characters. Watching for changes while the page is open.'],
    mismatch: [`<b>Seal broken.</b> ${bad.size} of 64 characters differ from the published record. Reload once. If it still differs, do not rely on this copy: run the command at invictra.dev/check/, or write to security at invictra dot dev.`, `<b>The two fingerprints differ</b> in ${bad.size} of 64 characters, marked in red.`],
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
  ask();   // the dial resolves to what was just computed
  if (!watching && hash) { watching = true; watch.observe(document.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['src', 'href', 'action', 'formaction', 'srcdoc']}); }
}
// ---- the watch: once the fingerprint is taken, anything that alters the page in the browser (an injected script or
// frame, a rewritten link, changed text) breaks the seal live. Only this page's own moving parts are ignored.
const OWN = '#seal, #strip, #proof, #trail, #verify-form, #claim-panel, #receipt-out, #checks, #worth, [data-copy], [data-engrave], .bill .count, .bill .gauge, .tiers .n, .tiers .sub, .total, .found, #q-buy, .moments, .term, .monday';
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
  if (listed || !$('#history')) return; listed = true;
  const hist = (self.record && self.record.history) || [];
  if (!hist.length) return;
  const day = t => new Date(t).toLocaleDateString('en-US', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
  $('#history').innerHTML = hist.map(v => `<li><b>${esc(day(v.date))}.</b> ${esc(v.note)}<code>${esc(v.sha256)}</code></li>`).join('');
  if ($('#record')) $('#record').hidden = false;
}
// a command that computes the same value without this page's code
if ($('#proof-cmd')) $('#proof-cmd').textContent = `curl -s ${location.origin}/ | perl -0pe 's#<script>\\(function\\(\\)\\{function c\\(\\).*?</script>(?=</body></html>\\n\\z)##s' | sha256sum`;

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
if (out) {
$('#verify-file').addEventListener('change', e => e.target.files[0] && fromFile(e.target.files[0]));
$('#verify-form').addEventListener('submit', e => { e.preventDefault(); const t = $('#verify-text').value; t ? verify(t, 'Pasted text') : out.textContent = 'Paste some text or choose a file first.'; });
document.addEventListener('paste', e => {      // paste anywhere outside a field
  const t = e.clipboardData && e.clipboardData.getData('text/plain');
  if (t && !e.target.closest('input, textarea')) verify(t, 'Pasted text');
});
}
if (crest && out) {   // the verify form lives on /sample/; the home's mark takes no drop
['dragenter', 'dragover'].forEach(t => crest.addEventListener(t, e => { e.preventDefault(); crest.classList.add('drop'); }));
['dragleave', 'drop'].forEach(t => crest.addEventListener(t, () => crest.classList.remove('drop')));
crest.addEventListener('drop', e => {
  e.preventDefault();
  const f = e.dataTransfer.files[0], t = e.dataTransfer.getData('text/plain');
  if (f) fromFile(f); else if (t) verify(t, 'Dropped text');
});
}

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
    <p class="gap-t"><button type="button" class="lnk x">Close</button></p>`;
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
$('#receipt')?.addEventListener('click', async () => {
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
if (trail) showTrail('t-intro');
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; closeClaim(true); if (figOpen) closer.click(); });

// ---- 8. the eight checks: each plays its recorded run line by line while it is on screen (D-0160). The lines are in the HTML,
// checked at build time against recordings/; this only reveals them. Without motion, or without this script, every line shows.
const track = $('#track');
if (track) {
  const slides = $$('#track > .ck'), dots = $$('.ck-dots a');
  const sealed = $$('#track .sealed');
  if (!still.matches) $$('#track [data-at]').forEach(el => el.classList.add('wait'));
  const play = s => { if (s.dataset.played) return; s.dataset.played = '1';
    s.querySelectorAll('[data-at]').forEach(el => setTimeout(() => el.classList.remove('wait'), still.matches ? 0 : +el.dataset.at)); };
  const mark = s => dots.forEach(d => d.getAttribute('href') === '#' + s.id ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'));
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { play(e.target); mark(e.target); } }), {threshold: .5});
  slides.forEach(s => seen.observe(s));
  // arrows and Home/End move between checks; Tab walks them in order on its own
  const go = (s, i) => { const t = slides[Math.max(0, Math.min(slides.length - 1, i))]; if (!t || t === s) return;
    t.focus({preventScroll: true}); t.scrollIntoView({block: 'nearest', inline: 'start', behavior: still.matches ? 'auto' : 'smooth'}); };
  track.addEventListener('keydown', e => {
    const s = e.target.closest('.ck'); if (!s || e.target.closest('input, textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
    const i = slides.indexOf(s), to = {ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: slides.length - 1}[e.key];
    if (to === undefined || (e.target !== s && /^Arrow(Up|Down)$/.test(e.key))) return;
    e.preventDefault(); go(s, to);
  });
  dots.forEach(d => d.addEventListener('click', e => { e.preventDefault(); go(null, slides.findIndex(s => '#' + s.id === d.getAttribute('href'))); }));
  // the sealed line lights only once this browser has checked the bundle's signature (moment.js) and found the same record in it
  const light = r => {
    const recs = Object.fromEntries(JSON.parse($('#m-bundle').textContent).statement.records.map(x => [x.control_id, x]));
    sealed.forEach(p => {
      const rec = recs[p.dataset.ctl], same = rec && rec.summary === p.querySelector('[data-rec$=":summary"]').textContent;
      if (r.sig === null) { p.querySelector('.sig-ck').textContent = 'This browser cannot check an Ed25519 signature yet.'; return; }
      p.classList.add(r.ok && same ? 'ok' : 'bad');
      p.querySelector('.sig-ck').textContent = r.ok && same ? 'Checked in your browser just now: the bundle’s Ed25519 signature is valid, and this line is its record.' : 'Checked in your browser just now: invalid. This line does not match the signed bundle.';
    });
  };
  const box = $('.moments');
  if (box && box.dataset.checked) light(JSON.parse(box.dataset.checked)); else document.addEventListener('kel-checked', e => light(e.detail), {once: true});

  // ---- the config drop: an MCP or agent config is read here and answers what it can. Nothing is sent: this block has no fetch.
  const cfg = $('#cfg'), cin = $('#cfg-in'), cout = $('#cfg-out');
  // Tallyward's own rule for a pinned MCP server (tallyward/openscan/repo.py, mcp_servers), carried over line for line in meaning
  const PIN = /@\d+(\.\d+)*|==\d/, RUNNERS = new Set(['tsx', 'ts-node', 'node', 'bun', 'deno', 'python', 'python3', 'esno', 'vite-node']);
  const OPTV = new Set(['--prefix', '--from', '-p', '--package', '--spec', '--with', '--python', '--registry', '--cache', '--index-url', '--extra-index-url', '-c', '--call', '--userconfig', '--node-options']);
  const launch = (args, cmd) => {
    const from = new Set(['--from', '--package', '--spec', ...(['npx', 'pnpx', 'bunx'].includes(cmd) ? ['-p'] : [])]);
    const pkgs = []; let source = null, skip = false;
    for (const a of args) {
      if (skip) { skip = false; continue; }
      if (a.startsWith('-')) { const [name, ...v] = a.split('='); if (OPTV.has(name)) { if (from.has(name)) source = v.length ? v.join('=') : ''; else skip = !v.length; } continue; }
      if (source === '') { source = a; continue; }
      if (!['run', 'dlx', 'exec'].includes(a)) pkgs.push(a);
    }
    return [pkgs[0] || '', source];
  };
  const pinOf = c => {
    const cmd = typeof c.command === 'string' ? c.command : '', args = Array.isArray(c.args) ? c.args.filter(a => typeof a === 'string') : [];
    if (typeof c.url === 'string' || ['http', 'sse', 'streamable-http'].includes(c.type)) return 'remote';
    if (cmd === 'docker' && args.includes('run')) {
      const ps = args.filter(a => !a.startsWith('-') && a !== 'run'), pkg = [...ps].reverse().find(a => a.includes('/') || a.includes(':')) || ps[0] || '';
      return pkg.includes('@sha256:') || /:[\w.]*\d[\w.-]*$/.test(pkg) ? 'pinned' : 'unpinned';
    }
    if (['npx', 'uvx', 'pipx', 'bunx', 'pnpx'].includes(cmd)) {
      const [pkg, source] = launch(args, cmd), t = source || pkg;
      if (!t || /^[$.\/~]/.test(t) || /\.(whl|tgz|tar\.gz)$/.test(t) || (!source && RUNNERS.has(pkg))) return 'local';
      const s = t.replace(/^@+/, ''), tail = s.includes('/') ? s.slice(s.indexOf('/') + 1) : s;
      return PIN.test(tail) && !t.includes('@latest') ? 'pinned' : 'unpinned';
    }
    return 'local';
  };
  const SECRET = /key|token|secret|password|passwd|credential|auth/i;
  const literal = v => typeof v === 'string' && v.trim() !== '' && !/^\$\{?[\w:-]+\}?$/.test(v.trim()) && !/^<.*>$/.test(v.trim());
  const list = a => a.map(esc).join(', ');
  function readCfg(text, name) {
    let doc;
    try { doc = JSON.parse(text); } catch (_) {   // JSON with comments and trailing commas, as VS Code writes it
      try { doc = JSON.parse(text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')); } catch (_) { doc = null; }
    }
    const raw = doc && (doc.mcpServers || doc.servers || (doc.mcp && doc.mcp.servers));
    const servers = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw).filter(([, c]) => c && typeof c === 'object') : [];
    if (!servers.length) { cout.innerHTML = `<p class="x"><b>${esc(name)}</b> holds no MCP servers this page can read: it looks for <code>mcpServers</code> or <code>servers</code>. Nothing was sent anywhere.</p>`; return; }
    const names = servers.map(([n]) => n), pins = servers.map(([n, c]) => [n, pinOf(c)]);
    const unpinned = pins.filter(([, p]) => p === 'unpinned').map(([n]) => n), remote = pins.filter(([, p]) => p === 'remote').map(([n]) => n);
    const secrets = servers.filter(([, c]) => [c.env, c.headers].some(o => o && typeof o === 'object' && Object.entries(o).some(([k, v]) => SECRET.test(k) && literal(v)))).map(([n]) => n);
    const auto = servers.flatMap(([n, c]) => [...(Array.isArray(c.autoApprove) ? c.autoApprove : []), ...(Array.isArray(c.alwaysAllow) ? c.alwaysAllow : [])].map(t => `${n}: ${t}`));
    const allow = doc.permissions && Array.isArray(doc.permissions.allow) ? doc.permissions.allow.filter(x => typeof x === 'string' && x.startsWith('mcp__')) : [];
    const need = 'Not in an agent config. Tallyward reads it from your platform exports.';
    const rows = [
      ['Inventory', true, `${names.length} MCP server${names.length > 1 ? 's' : ''}: ${list(names)}. Only what this file starts; your platforms run more.`],
      ['Owners', false, need],
      ['Data reach', false, need],
      ['Approval', true, auto.length || allow.length ? `${auto.length + allow.length} tool${auto.length + allow.length > 1 ? 's run' : ' runs'} without asking: ${list([...auto, ...allow].slice(0, 6))}${auto.length + allow.length > 6 ? ', and more' : ''}.` : 'No tool in this file is set to run without asking.'],
      ['MCP supply', true, `${names.length - unpinned.length - remote.length} of ${names.length} pinned to a version or local.${unpinned.length ? ` Not pinned: ${list(unpinned)}.` : ''}${remote.length ? ` Remote, with no version to pin: ${list(remote)}.` : ''}`],
      ['Credentials', true, secrets.length ? `A secret is written into the file for ${list(secrets)}. Its value is not shown here.` : 'No secret is written into this file.'],
      ['Agent identity', false, need],
      ['Action log', false, need]];
    const bad = r => (r[0] === 'MCP supply' && (unpinned.length || remote.length)) || (r[0] === 'Credentials' && secrets.length) || (r[0] === 'Approval' && (auto.length || allow.length));
    cout.innerHTML = `<p><b>${esc(name)}</b>, read in this browser and kept here. Four of the eight answered from it; the other four need your exports.</p>
      <ol class="cfg-res">${rows.map(r => `<li class="${r[1] ? (bad(r) ? 'open' : 'ans') : 'need'}"><b>${r[0]}</b><span>${r[2]}</span></li>`).join('')}</ol>`;
  }
  const take = f => { if (f.size > 1e6) { cout.innerHTML = '<p class="x">That file is over a megabyte: an agent config is a few kilobytes.</p>'; return; } f.text().then(t => readCfg(t, f.name || 'Config')); };
  cin.addEventListener('change', () => cin.files[0] && take(cin.files[0]));
  ['dragenter', 'dragover'].forEach(t => cfg.addEventListener(t, e => { e.preventDefault(); e.stopPropagation(); cfg.classList.add('drop'); }));
  ['dragleave', 'drop'].forEach(t => cfg.addEventListener(t, () => cfg.classList.remove('drop')));
  cfg.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); const f = e.dataTransfer.files[0]; if (f) take(f); });
}

// ---- 9. the engraving: guilloche drawn from sines, as the sample report's band is (build_samples.py), so no image is loaded.
// r(t) = R + A sin(k t + phase); each ring is n phase-shifted lines. The lines draw in, and the rose turns, with the reader's scroll.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
const rose = (R, A, k, ph, n = 360, f = (x, y) => [x, y]) => { let d = ''; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, r = R + A * Math.sin(k * t + ph),
  [x, y] = f(r * Math.cos(t), r * Math.sin(t)); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } return d + 'Z'; };
// depth: the pseudo-3d engine's rot() (motion-library) cut down to a flat ring turned by th about an axis at phi in its own plane, seen
// straight on. The geometry is baked into the path, never a CSS transform, so reduced motion carries depth with nothing moving.
const tiltAt = (phi, th) => { const c = Math.cos(phi), s = Math.sin(phi), k = Math.cos(th);
  return (x, y) => { const u = x * c + y * s, v = (-x * s + y * c) * k; return [u * c - v * s, u * s + v * c]; }; };
const RINGS = {hero: [[94, 3, 30, 3], [84, 4, 22, 3], [70, 3, 36, 2]], dial: [[190, 5, 54, 3], [174, 6, 40, 3], [100, 6, 30, 3], [84, 4, 42, 2], [66, 3, 24, 2]]};
for (const svg of $$('svg[data-engrave]')) {
  const kind = svg.dataset.engrave;
  if (kind === 'band') {   // build_samples.py guilloche(): n waves inside a slow envelope
    const g = el('g', {class: 'ring'});
    for (let j = 0; j < 7; j++) { let d = ''; for (let x = 0; x <= 1200; x += 4) { const env = .62 + .38 * Math.cos(2 * Math.PI * x / 480);
      d += (x ? 'L' : 'M') + x + ' ' + (13 + 11.5 * env * Math.sin(2 * Math.PI * x / 96 + j * 2 * Math.PI / 7)).toFixed(1); } g.append(el('path', {d, pathLength: 1})); }
    svg.append(g); continue;
  }
  const rings = el('g', {class: 'rings'});
  for (const [R, A, k, n] of RINGS[kind]) { const g = el('g', {class: 'ring'}); for (let j = 0; j < n; j++) { const e = el('path', {d: rose(R, A, k, j * 2 * Math.PI / n), pathLength: 1}); e.rose = [R, A, k, j * 2 * Math.PI / n]; g.append(e); } rings.append(g); }
  svg.prepend(rings);
  if (kind === 'dial') {   // light: each ring's far side engraved paler than its near side, along the line it tilts on
    const defs = el('defs', {});
    rings.querySelectorAll('.ring').forEach((g, i) => { const lg = el('linearGradient', {id: 'dg' + i, gradientUnits: 'userSpaceOnUse'});
      lg.append(el('stop', {offset: 0}), el('stop', {offset: 1})); defs.append(lg); g.querySelectorAll('path').forEach(e => e.style.stroke = `url(#dg${i})`); });
    svg.prepend(defs);
  }
  if (kind === 'dial') {   // 64 places for the fingerprint, set round the dial between the rings
    const g = el('g', {class: 'digits mono'});   // a fingerprint: D-0082 keeps the slashed zero here
    for (let i = 0; i < 64; i++) { const a = i / 64 * 360 - 90, r = 137, x = r * Math.cos(a * Math.PI / 180), y = r * Math.sin(a * Math.PI / 180);
      const t = el('text', {x: x.toFixed(1), y: y.toFixed(1), transform: `rotate(${(a + 90).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`}); t.textContent = '·'; g.append(t); }
    svg.append(g);
  }
}
// scroll position, read once a frame and only while the part is on screen. CSS scroll timelines draw the rings where the browser has
// them; elsewhere this sets the same --p. The dial's digits always come from here, because a glyph cannot be animated in CSS.
const story = $('#check'), digits = $$('.digits text'), timeline = CSS.supports('animation-timeline: view()');
let frame = 0, live = new Set();
const HEX = '0123456789abcdef';
function tick() {
  frame = 0; const vh = innerHeight;
  if (live.has(seal) && !timeline) seal.style.setProperty('--s', Math.min(1, scrollY / vh).toFixed(3));
  if (live.has(story)) {
    const r = story.getBoundingClientRect(), p = still.matches ? 1 : Math.min(1, Math.max(0, (vh * .9 - r.top) / (r.height * .75)));
    if (!timeline) story.style.setProperty('--p', p.toFixed(3));
    dialAt(p, still.matches ? +($('.dial').getBoundingClientRect().bottom <= vh) : p);   // reduced: lit once the whole dial is in view
  }
}
function dialAt(p, q) {   // q: how far into the story; under reduced motion only 0 (arriving) or 1 (read)   // a digit resolves once the reader has scrolled to it, and only to what this browser computed
  const {hash, want, status} = self; let all = !!hash;
  digits.forEach((t, i) => {
    const due = p >= .12 + .7 * i / 63;
    const c = !hash ? (due && !still.matches && status === 'pending' ? HEX[(Math.random() * 16) | 0] : '·') : due ? hash[i] : HEX[(Math.random() * 16) | 0];
    if (t.textContent !== c) t.textContent = c;
    const cls = hash && due ? (want && want[i] !== hash[i] ? 'x' : 'k') : '';
    if (t.getAttribute('class') !== cls) cls ? t.setAttribute('class', cls) : t.removeAttribute('class');
    all = all && due;
  });
  const dial = $('.dial'); if (!dial) return;
  const lit = all && status === 'match' && (!still.matches || q === 1);
  dial.classList.toggle('on', lit); dial.classList.toggle('bad', all && status === 'mismatch');
  // the armillary: the rings lean open as the reader arrives and settle flat only when the fingerprint matches; a broken seal never settles.
  // Reduced motion: two composed states, leaning then flat, swapped at once with no frame in between.
  const ease = x => (x = Math.min(1, Math.max(0, x))) * x * (3 - 2 * x);
  tilt(dial, still.matches ? +!lit : ease(q / .4) * (1 - (lit ? ease((q - .82) / .15) : 0)));
}
let leant = -1;
function tilt(dial, t) {
  if (Math.abs(t - leant) < .002) return; leant = t;
  dial.querySelectorAll('.ring').forEach((g, i) => {
    const phi = (20 + 47 * i) * Math.PI / 180, th = t * (52 + 5 * i) * (i % 2 ? -1 : 1) * Math.PI / 180, f = tiltAt(phi, th);
    g.querySelectorAll('path').forEach(e => e.setAttribute('d', rose(...e.rose, 360, f)));
    const lg = dial.querySelector('#dg' + i), far = 200 * Math.cos(th), nx = -Math.sin(phi) * far, ny = Math.cos(phi) * far, z = Math.sin(th) < 0 ? -1 : 1;
    lg.setAttribute('x1', (z * nx).toFixed(1)); lg.setAttribute('y1', (z * ny).toFixed(1)); lg.setAttribute('x2', (-z * nx).toFixed(1)); lg.setAttribute('y2', (-z * ny).toFixed(1));
    lg.firstChild.setAttribute('stop-opacity', (1 - .78 * Math.abs(Math.sin(th))).toFixed(2));
  });
}
const ask = () => { if (!frame) frame = requestAnimationFrame(tick); };
if (story || seal) {
  const watchOn = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? live.add(e.target) : live.delete(e.target)); ask(); });
  [seal, story].forEach(x => x && watchOn.observe(x));
  addEventListener('scroll', ask, {passive: true}); addEventListener('resize', ask, {passive: true});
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
    out.innerHTML = '<span class="k">Type how many staff and contractors signed in during the last 90 days.</span>'; fo.textContent = ''; yrs.hidden = yh.hidden = true; buy.textContent = 'Write with your count to buy'; buy.removeAttribute('data-n');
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
    fo.textContent = big ? 'While one of the ten founding places is open, year one is half and the pilot counts toward it. After that, list price from year one.' : n < 100 ? 'Under 100 people, open Tallyward may be free for you: see who its license covers below. The Console runs at list price unless founding terms apply.' : 'At this size, list price runs from year one unless founding terms apply.';
    yh.hidden = big;   // at 2,000 or fewer the whole grid sits under its condition
    // each year to the whole dollar, so the cards add up as printed; the lead figure is everything paid over three years, the pilot included
    // D-0124: the report's price, plus a quarter of what the year costs above its price at 2,000 people: no jump at 2,001
    const rep = at('Readiness report price'), pilot = Math.max(rep, Math.round(rep + (y - Math.min(top, bill(2000))) / 4)), ramp = [Math.round(y / 2) - pilot, Math.round(y * 3 / 4), y];
    yrs.innerHTML = [['Three years with the pilot', pilot + ramp[0] + ramp[1] + ramp[2]], [`Year one, after the ${usd(pilot)} pilot`, ramp[0]], ['Year two', ramp[1]], ['Year three', ramp[2]]]
      .map(([t, v]) => `<div><dt>${t}</dt><dd>${usd(v)}</dd></div>`).join('');
    yrs.hidden = false;
    buy.innerHTML = `${big ? 'Hold a founding place' : 'Write with your count to buy'} <span>at ${people}</span>`; buy.dataset.n = n; buy.dataset.y = y;
    say(`A year at ${people} costs ${usd(y)}${y === top ? ', the ceiling' : ''}. ${fo.textContent}`);
  };
  // the buy step opens the visitor's own mail with the count and the year written in, as the readiness check does; with no address on the page it goes to #write
  buy.addEventListener('click', () => {
    const to = ($('#mail-contact').getAttribute('href') || '').replace(/^mailto:/, '').split('?')[0], n = +buy.dataset.n, y = +buy.dataset.y;
    if (!to || !n) return buy.setAttribute('href', '#write');
    // the order carries every figure the cards show, so the purchase order and our invoice start from the same numbers
    const cards = [...yrs.children].map(d => `${d.firstChild.textContent}: ${d.lastChild.textContent}`).join('\n');
    const what = n > 2000 ? 'founding place' : 'order', people = `${num(n)} ${n === 1 ? 'person' : 'people'}`;
    buy.href = `mailto:${to}?subject=${encodeURIComponent(`Tallyward Console: ${what} at ${people}`)}&body=${encodeURIComponent(`Staff and contractors signed in, last 90 days: ${num(n)}\nA year at that count, from the price on invictra.dev: ${usd(y)}\n${n > 2000 ? 'Founding terms, while a place is open' : 'If founding terms apply'}:\n${cards}\n\nOrganization:\nEmail domains:\n`)}`;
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
if (seal) selfProof();
else if ($('#history')) getJSON(dir + 'page-fingerprint.json').then(r => { self.record = r; listVersions(); });   // /check/: the home page's published versions

// ---- 10. the hand (D-0180): the strands, the mark and the command boxes answer the pointer, drawn by the dial's own engine
// (rose, tiltAt). Each has a composed still state under reduced motion: depth from a fixed light, and nothing moves.
if (seal) {
  const strands = [...seal.querySelectorAll('.rose .ring')], n = strands.length, rest = [-.34, -.26];   // still: lit from the upper left
  let aim = [0, 0], at = [0, 0], tap = -1e9, run = 0;
  const art = crest && crest.querySelector('path:not(.tr)'), cuts = crest ? [...crest.querySelectorAll('.tr')] : [];
  const cast = [];
  if (art) {   // the mark struck in depth: its side is the letters set back five times along the light, behind the face
    const defs = el('defs', {}), clip = el('clipPath', {id: 'cut'}), side = el('g', {class: 'cast'});
    cuts.forEach(c => clip.append(el('path', {d: c.getAttribute('d')}))); defs.append(clip);
    for (let i = 1; i <= 5; i++) cast.push(side.appendChild(el('path', {d: art.getAttribute('d'), 'fill-rule': 'evenodd'})));
    let d = ''; for (let y = 0; y <= 320; y += 5) d += `M80 ${y}L320 ${y - 64}`;   // hairlines in the cut, drifting while the check runs
    const hatch = el('g', {class: 'hatch', 'clip-path': 'url(#cut)'}); hatch.append(el('path', {d}));
    crest.prepend(defs, side);
    crest.append(hatch, el('path', {class: 'engr', d: 'M111.9 160L128 188L208.8 48', pathLength: 1}));   // the line engraved through the check, drawn once the seal holds
  }
  const draw = () => {
    run = 0; const age = (performance.now() - tap) / 1000;
    at = at.map((v, i) => v + (aim[i] - v) * .16);
    if (Math.abs(aim[0] - at[0]) + Math.abs(aim[1] - at[1]) < .003) at = [...aim];   // land exactly, so the rest state is the same drawing every time
    const v = still.matches ? rest : at, m = Math.min(1, Math.hypot(...v)), phi = Math.atan2(v[1], v[0]) + Math.PI / 2;
    strands.forEach((g, i) => {
      const j = n - 1 - i, th = m * (10 + 8 * i) * Math.PI / 180, f = tiltAt(phi, th), sx = v[0] * (2 + 3 * i), sy = v[1] * (2 + 3 * i);   // each strand leans and travels its own amount: layers
      const wave = still.matches ? 0 : Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (age - .08 * j) / .45))));   // a tap rings out from the inner strand
      g.querySelectorAll('path').forEach(e => { const [R, A, k, ph] = e.rose; e.setAttribute('d', rose(R, A * (1 + 1.1 * wave), k, ph, 360, (x, y) => { const [a, b] = f(x, y); return [a + sx, b + sy]; })); });
    });
    const lx = m > .02 ? v[0] : rest[0], ly = m > .02 ? v[1] : rest[1];   // the side falls away from the light; at rest the light is the still one
    cast.forEach((e, i) => e.setAttribute('transform', `translate(${(-lx * 7 * (i + 1) / 5).toFixed(2)} ${(-ly * 7 * (i + 1) / 5).toFixed(2)})`));
    if (!still.matches && (Math.abs(aim[0] - at[0]) + Math.abs(aim[1] - at[1]) > .003 || age < 1)) run = requestAnimationFrame(draw);
  };
  const go = () => run || (run = requestAnimationFrame(draw));
  const face = seal.querySelector('.rose');
  seal.addEventListener('pointermove', e => { const r = face.getBoundingClientRect(); aim = [e.clientX - r.left, e.clientY - r.top].map((p, i) => Math.max(-1, Math.min(1, p / [r.width, r.height][i] * 2 - 1))); go(); });
  seal.addEventListener('pointerleave', () => { aim = [0, 0]; go(); });
  seal.addEventListener('pointerdown', () => { tap = performance.now(); go(); });
  still.addEventListener('change', go); draw();
}
// the command boxes lean toward the pointer and, by touch, give a little sideways and spring back; vertical swipes still scroll the page.
// shortcut: no mouse drag, so a reader can still select the command with the mouse; add one on a handle if it is ever asked for.
for (const box of $$('.cmd, .crest, [data-lean]')) {   // the struck mark leans with its side, in real perspective
  box.classList.add('lean'); let from = null;
  const put = (k, v) => box.style.setProperty(k, v.toFixed(3));
  const settle = () => { from = null; box.classList.add('back'); ['--lx', '--ly', '--dx'].forEach(k => put(k, 0)); };
  box.addEventListener('pointermove', e => {
    if (still.matches) return; const r = box.getBoundingClientRect(); box.classList.remove('back');
    put('--lx', (e.clientX - r.left) / r.width * 2 - 1); put('--ly', (e.clientY - r.top) / r.height * 2 - 1);
    if (from !== null) put('--dx', Math.max(-1, Math.min(1, (e.clientX - from) / 60)) * 8);
  });
  box.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') from = e.clientX; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => box.addEventListener(t, settle));
}
