// "The page is evidence." Self-proof, drop-to-verify, sourced claims, receipts and section seals.
// Everything runs in this browser. Nothing you drop, paste or verify is sent anywhere.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const enc = new TextEncoder();
const sha = async data => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const short = h => h.slice(0, 4) + '…' + h.slice(-3);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const getJSON = url => fetch(url, {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null);
document.documentElement.classList.add('pf');

// ---- the engraving: the page's SHA-256 cut into the front of the eagle's base, one mark per hex digit (64 marks).
// A mark's length is its digit, 0 to f. Marks that differ from the published record are cut in red.
const box = $('.eagle-box'), img = box.querySelector('img'), fpc = box.querySelector('.fp');
fpc.width = 1040; fpc.height = 934;
const fx = fpc.getContext('2d');
const CX = 497, CY = 727, RX = 262, RY = 52;          // the base's front face in /img/eagle-hero-1040.webp
const MARKS = Array.from({length: 64}, (_, i) => { const t = (22 + 136 * i / 63) * Math.PI / 180; return [CX - RX * Math.cos(t), CY + RY * Math.sin(t)]; });
const digits = h => Array.from(h.slice(0, 64), c => parseInt(c, 16) / 15);
let shown = new Float32Array(64), bad = new Set(), live3d = null;
function paint(levels) {
  fx.clearRect(0, 0, 1040, 934); fx.lineWidth = 2.4; fx.lineCap = 'butt';
  MARKS.forEach(([x, y], i) => {
    fx.strokeStyle = bad.has(i) ? 'rgba(229,138,122,.95)' : 'rgba(232,186,98,.96)';
    fx.beginPath(); fx.moveTo(x, y); fx.lineTo(x, y + 4 + levels[i] * 18); fx.stroke();
  });
  live3d && live3d.redrawFingerprint();
}
let anim = 0;
function reform(h) {           // the cut runs left to right across the base, like a stylus
  const from = shown.slice(), to = digits(h), t0 = performance.now();
  cancelAnimationFrame(anim);
  if (still.matches) { shown = Float32Array.from(to); return paint(shown); }
  const step = now => {
    let busy = false;
    for (let i = 0; i < 64; i++) {
      const k = Math.min(1, Math.max(0, (now - t0 - i * 16) / 420)), e = 1 - (1 - k) ** 3;
      shown[i] = from[i] + (to[i] - from[i]) * e; if (k < 1) busy = true;
    }
    paint(shown); if (busy) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}
// the same 64 marks as a small dial, so the line under the eagle and the base can be compared at a glance
const dial = (h, diff) => `<svg class="dial" viewBox="-12 -12 24 24" width="22" height="22" aria-hidden="true">${Array.from(h.slice(0, 64), (c, i) => {
  const a = i / 64 * 2 * Math.PI - Math.PI / 2, r1 = 6.2, r2 = r1 + 1 + parseInt(c, 16) * .32;
  return `<line x1="${(r1 * Math.cos(a)).toFixed(2)}" y1="${(r1 * Math.sin(a)).toFixed(2)}" x2="${(r2 * Math.cos(a)).toFixed(2)}" y2="${(r2 * Math.sin(a)).toFixed(2)}"${diff && diff.has(i) ? ' class="x"' : ''}/>`;
}).join('')}</svg>`;
const groups = h => h.match(/.{8}/g).join(' ');       // 8 groups of 8: easy to read aloud and compare
const pair = h => `${h.slice(0, 4)} ${h.slice(4, 8)} … ${h.slice(-4)}`;

// ---- 1. page self-proof: SHA-256 of the exact HTML this address serves, against the record published at build time
const proof = $('#proof'), line = $('#proof-line');
let self = {hash: '', status: 'pending', record: null};
const say = html => { line.innerHTML = html; };
async function selfProof() {
  proof.hidden = false;
  try {
    const [buf, rec] = await Promise.all([
      fetch(location.href.split('#')[0], {cache: 'no-store'}).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)),
      getJSON('/page-fingerprint.json')]);
    self.hash = hex(await sha(buf)); self.record = rec;
    const want = rec && rec.pages && rec.pages[location.pathname.replace(/index\.html$/, '')];
    self.status = !want ? 'none' : want === self.hash ? 'match' : 'mismatch';
    showSelf();
  } catch (e) { self.status = 'error'; say('This page’s fingerprint could not be computed here.'); }
}
function showSelf() {
  const want = self.record && self.record.pages && self.record.pages[location.pathname.replace(/index\.html$/, '')];
  bad = new Set(want && want !== self.hash ? [...self.hash].map((c, i) => c !== want[i] ? i : -1).filter(i => i >= 0) : []);
  const fp = `This page’s fingerprint ${dial(self.hash, bad)}<code title="SHA-256 ${self.hash}">${pair(self.hash)}</code>`;
  proof.dataset.state = self.status;
  say(self.status === 'match' ? `${fp} matches the published record, mark for mark.`
    : self.status === 'mismatch' ? `${fp} <b>does not match</b> the published record: ${bad.size} of 64 marks differ, shown in red.`
    : `${fp}. There is no published record to compare it with.`);
  full.innerHTML = `<span class="mono">${groups(self.hash)}</span>`;
  reform(self.hash); restore.hidden = true;
}
// ---- check it yourself: the full value, and a command that computes it without this page's code
const full = $('#proof-full'), cmd = `curl -s ${location.origin}${location.pathname} | sha256sum`;
$('#proof-cmd').textContent = cmd;
$('#proof-copy').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText(cmd); e.target.textContent = 'Copied'; } catch (_) { e.target.textContent = 'Select and copy'; }
  setTimeout(() => e.target.textContent = 'Copy command', 1800);
});

// ---- 3. drop-to-verify: hash locally, re-form the tiles, look it up in the /v/ registry if one is published
const restore = $('#proof-restore'), dlg = $('#verify'), out = $('#verify-out');
restore.addEventListener('click', () => { showSelf(); line.focus(); });
const canonical = t => t.replace(/\r\n?/g, '\n').normalize('NFC').split('\n').map(l => l.replace(/[ \t ]+$/, '')).join('\n').replace(/^\n+|\n+$/g, '');
const emailPart = t => { const ls = canonical(t).split('\n'), i = ls.findIndex(l => l.startsWith('This email is verifiable:')); if (i >= 0) ls.splice(i, 1); return canonical(ls.join('\n')); };
let registry;
async function lookup(h) {    // same format as /v/registry.json (ops/sigtest.py): k finds it, c confirms it, d is the date under the code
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
  if (reg) {   // raw bytes first, then the text in the /v/ page's canonical email form
    date = await lookup(h);
    if (!date) date = await lookup(hex(await sha(emailPart(typeof data === 'string' ? data : new TextDecoder().decode(data)))));
  }
  const verdict = !reg ? 'No Invictra records are published yet, so there is nothing to compare it with.'
    : date ? `<b>Matches an Invictra record from ${esc(date)}.</b>` : '<b>Not in our record.</b>';
  bad = new Set(); const msg = `${esc(what)} · fingerprint ${dial(h)}<code title="SHA-256 ${h}">${pair(h)}</code>. ${verdict}`;
  out.innerHTML = `<p>${msg}</p><p class="mono">${groups(h)}</p><p class="mute">Computed on this device. Nothing was uploaded.</p>`;
  proof.dataset.state = 'other'; say(msg); restore.hidden = false;
  reform(h);
}
const fromFile = f => f.arrayBuffer().then(b => verify(b, f.name || 'File'));
$('#verify-open').addEventListener('click', () => { out.textContent = ''; dlg.showModal(); });
$('#verify-close').addEventListener('click', () => dlg.close());
$('#verify-file').addEventListener('change', e => e.target.files[0] && fromFile(e.target.files[0]));
$('#verify-form').addEventListener('submit', e => { e.preventDefault(); const t = $('#verify-text').value; t ? verify(t, 'Pasted text') : out.textContent = 'Paste some text or choose a file first.'; });
const mark = $('.hero-mark');
['dragenter', 'dragover'].forEach(t => mark.addEventListener(t, e => { e.preventDefault(); mark.classList.add('drop'); }));
['dragleave', 'drop'].forEach(t => mark.addEventListener(t, () => mark.classList.remove('drop')));
mark.addEventListener('drop', e => {
  e.preventDefault();
  const f = e.dataTransfer.files[0], t = e.dataTransfer.getData('text/plain');
  if (f) fromFile(f); else if (t) verify(t, 'Dropped text');
});
let overEagle = false;
mark.addEventListener('pointerenter', () => overEagle = true); mark.addEventListener('pointerleave', () => overEagle = false);
document.addEventListener('paste', e => {    // paste onto the eagle: only while the pointer rests on it and no field has focus
  if (!overEagle || dlg.open || e.target.closest('input,textarea,[contenteditable]')) return;
  const t = e.clipboardData.getData('text/plain'); if (t) { e.preventDefault(); verify(t, 'Pasted text'); }
});

// ---- 4. sourced claims: each seal opens the exact source and its fingerprint as fetched at build time
let claims;
const panel = $('#claim-panel');
let opener = null;
async function openClaim(btn) {
  claims = claims || await getJSON('/claims.json') || {claims: {}};
  const c = claims.claims[btn.dataset.claim];
  if (!c) return;
  closeClaim();
  opener = btn; btn.setAttribute('aria-expanded', 'true');
  panel.innerHTML = `<p class="label">Sourced claim</p><p class="claim">${esc(c.claim)}</p>
    <blockquote>${esc(c.quote)}</blockquote>
    <dl><div><dt>Source</dt><dd><a href="${esc(c.view || c.url)}">${esc(c.view || c.url)}</a>${c.view ? `<br><small>fingerprinted file: <a href="${esc(c.url)}">${esc(c.url)}</a></small>` : ''}</dd></div>
    <div><dt>SHA-256 as fetched</dt><dd class="mono">${esc(c.sha256)}</dd></div>
    <div><dt>Fetched</dt><dd>${esc(c.fetched)}</dd></div></dl>
    ${c.note ? `<p class="mute">${esc(c.note)}</p>` : ''}
    <button type="button" class="x" aria-label="Close source">Close</button>`;
  panel.hidden = false;
  const r = btn.getBoundingClientRect(), w = Math.min(420, innerWidth - 24);
  panel.style.width = w + 'px';
  panel.style.left = Math.max(12, Math.min(r.left + scrollX - 20, scrollX + innerWidth - w - 12)) + 'px';
  panel.style.top = r.bottom + scrollY + 10 + 'px';
  panel.querySelector('.x').addEventListener('click', () => closeClaim(true));
  panel.focus();
}
function closeClaim(back) {
  if (panel.hidden) return;
  panel.hidden = true;
  if (opener) { opener.setAttribute('aria-expanded', 'false'); back && opener.focus(); opener = null; }
}
$$('.seal').forEach(b => b.addEventListener('click', () => b.getAttribute('aria-expanded') === 'true' ? closeClaim(true) : openClaim(b)));
document.addEventListener('keydown', e => e.key === 'Escape' && closeClaim(true));
document.addEventListener('click', e => !panel.hidden && !panel.contains(e.target) && !e.target.closest('.seal') && closeClaim());

// ---- 5. seal receipt: an HTML copy of what this page promised, with its fingerprint. A record, not a signature.
$('#receipt').addEventListener('click', async () => {
  claims = claims || await getJSON('/claims.json') || {claims: {}};
  const now = new Date(), when = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const promises = $$('[data-promise]').map(el => [el.dataset.promise, el.textContent.replace(/\s+/g, ' ').trim()]);
  const rows = (rs, cls) => rs.map(r => `<tr>${r.map(c => `<td${cls ? ` class="${cls}"` : ''}>${esc(c)}</td>`).join('')}</tr>`).join('');
  const sourced = Object.values(claims.claims).map(c => [c.claim, c.url, c.sha256, c.fetched]);
  const status = {match: 'matches the published record', mismatch: 'DOES NOT match the published record', none: 'no published record was available', error: 'could not be computed'}[self.status] || 'not yet computed';
  const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Invictra page receipt ${when}</title>
<style>body{font:15px/1.6 system-ui,sans-serif;max-width:780px;margin:40px auto;padding:0 20px;color:#16140f}h1{font:400 28px Georgia,serif}td{border-top:1px solid #ddd;padding:6px 8px;vertical-align:top}.m{font:12px ui-monospace,monospace;word-break:break-all}table{border-collapse:collapse;width:100%}p.n{color:#555;font-size:13px}</style>
<h1>Receipt: what invictra.dev promised</h1>
<p>Page <b>${esc(location.href.split('#')[0])}</b><br>Saved ${esc(when)} (by this browser’s clock)<br>
Page fingerprint (SHA-256 of the page’s HTML): <span class="m">${esc(self.hash || 'not computed')}</span><br>Record check: ${status}${self.record ? ` (record built ${esc(self.record.built)})` : ''}</p>
<h2>What the page said</h2><table>${rows(promises)}</table>
<h2>Claims with a source</h2><table><tr><td>Claim</td><td>Source</td><td>SHA-256 of the source when the page was built</td><td>Fetched</td></tr>${rows(sourced)}</table>
<p class="n">This receipt was made by your browser from the page in front of you. It is a record you keep, not a cryptographic signature: it does not prove who made it, and anyone can edit a file. What makes it checkable is the page fingerprint: if the page at that address, or a copy of it, hashes to the same SHA-256, it said exactly what is recorded here.</p></html>`;
  const blob = new Blob([html], {type: 'text/html'}), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `invictra-receipt-${when.slice(0, 16).replace(/[:T]/g, '')}.html`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  $('#receipt-out').textContent = `Receipt saved · its own fingerprint ${short(hex(await sha(html)))}`;
});

// ---- 6. section seals: a gold hairline draws and a fingerprint of the section's text is stamped as it settles
$$('main section[id]').forEach(async (s, i) => {
  const h = hex(await sha(s.innerText.replace(/\s+/g, ' ').trim()));
  const st = document.createElement('span');
  st.className = 'stamp'; st.setAttribute('aria-hidden', 'true');
  st.title = `SHA-256 of this section’s text: ${h}`;
  st.innerHTML = `<svg width="11" height="11"><use href="#seal"/></svg>§${String(i + 1).padStart(2, '0')} · ${h.slice(0, 8)}`;
  s.appendChild(st);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { s.classList.add('sealed'); o.disconnect(); } }, {rootMargin: '0px 0px -20% 0px'}).observe(s);
});

// ---- 2. go: hash the page now; bring the eagle to life later, only where it is affordable
paint(shown);
selfProof();
async function want3D() {
  if (still.matches) return false;
  const c = navigator.connection;
  if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return false;
  if ((navigator.hardwareConcurrency || 8) < 4 || (navigator.deviceMemory || 8) < 4) return false;
  try { const b = navigator.getBattery && await navigator.getBattery(); if (b && !b.charging && b.level < .2) return false; } catch (e) { /* no battery info */ }
  const t = document.createElement('canvas');
  return !!(t.getContext('webgl2') || t.getContext('webgl'));
}
const later = f => { const go = () => window.requestIdleCallback ? requestIdleCallback(f, {timeout: 2500}) : setTimeout(f, 1200);
  document.readyState === 'complete' ? go() : addEventListener('load', go); };
later(async () => {
  if (!(await want3D()) || !img.complete) return;
  try {
    const m = await import('/js/eagle3d.js');
    live3d = await m.start({box, img, fpCanvas: fpc, onFail: () => { live3d = null; }});
  } catch (e) { live3d = null; }    // the still image stays
});
