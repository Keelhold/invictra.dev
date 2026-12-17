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

// ---- the seal: the enamel ring on the eagle's base. The gold key is the published record, the silver key is the
// page you received. The ring is cut into 64 segments, one per hex digit of the fingerprint; each turns gold where
// the two keys agree on that digit and stays red where they differ. A whole gold ring means the page is unaltered.
const box = $('.eagle-box'), img = box.querySelector('.bird'), fpc = box.querySelector('.fp');
// the ring's place in the picture: data-ring="cx cy rx ry width height stroke" on .eagle-box
const [CX, CY, RX, RY, W, H, LW] = box.dataset.ring.split(' ').map(Number);
fpc.width = W; fpc.height = H;
const fx = fpc.getContext('2d');
let shown = new Float32Array(64), bad = new Set(), tone = 'silver', nib = new Float32Array(64), live3d = null, glint = -9, pulse = 1;
img.decode().then(() => paint(shown)).catch(() => {});   // the ring sits round the seal, nothing to mask
let bright = 0;                // 0 = ink on paper (closed), 1 = bright steel over the dark lids (open)
function paint(lit) {
  fx.clearRect(0, 0, W, H);
  fx.lineWidth = LW; fx.lineCap = 'butt';
  for (let i = 0; i < 64; i++) {
    if (lit[i] <= 0) continue;
    const t0 = Math.PI + 2 * Math.PI * i / 64, t1 = t0 + 2 * Math.PI / 64 * .86;   // a hairline gap between segments
    const g = .78 + .22 * nib[i], w = Math.max(0, 1 - Math.abs(i - glint) / 3);   // lustre follows the digit; w = the passing light
    const base = (ink, steel) => ink + (steel - ink) * bright;
    const mix = (a, b) => Math.round(a * g * (1 - w) + b * w);
    fx.strokeStyle = bad.has(i) ? `rgba(192,57,43,${lit[i] * pulse})` : tone === 'gold' ? `rgba(${mix(base(23, 222), 143)},${mix(base(26, 216), 42)},${mix(base(34, 204), 29)},${lit[i]})` : `rgba(150,146,138,${lit[i] * .9})`;   // ink where they agree, red where they differ
    fx.beginPath(); fx.ellipse(CX, CY, RX, RY, 0, t0, t1); fx.stroke();
  }
  live3d && live3d.redrawFingerprint();
}
let anim = 0;
function reform(h, kind) {     // the ring closes from the gold key, round the back, to the silver key and home
  tone = kind; nib = Float32Array.from(h.slice(0, 64), c => parseInt(c, 16) / 15);
  const t0 = performance.now(); cancelAnimationFrame(anim); shown = new Float32Array(64);
  if (still.matches) { shown.fill(1); return paint(shown); }
  const step = now => {
    let busy = false;
    for (let i = 0; i < 64; i++) { const k = Math.min(1, Math.max(0, (now - t0 - i * 22) / 260)); shown[i] = 1 - (1 - k) ** 3; if (k < 1) busy = true; }
    paint(shown); if (busy) anim = requestAnimationFrame(step); else settle();
  };
  anim = requestAnimationFrame(step);
}
function settle() {            // agreed: one light runs the ring from the gold key to the silver; differing: the red marks pulse
  const t0 = performance.now(), agreed = tone === 'gold' && !bad.size;
  if (!agreed && !bad.size) return;
  const step = now => {
    const t = (now - t0) / (agreed ? 1100 : 2400);
    if (t >= 1) { glint = -9; pulse = 1; return paint(shown); }
    if (agreed) glint = -3 + 70 * t * t * (3 - 2 * t); else pulse = .55 + .45 * Math.cos(t * 6 * Math.PI);
    paint(shown); anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}
// the same 64 segments as a small ring on the proof line
const dial = (h, diff) => `<svg class="dial" viewBox="-12 -12 24 24" width="22" height="22" aria-hidden="true">${Array.from(h.slice(0, 64), (c, i) => {
  const a = i / 64 * 2 * Math.PI - Math.PI / 2, r1 = 6.2, r2 = r1 + 1 + parseInt(c, 16) * .32;
  return `<line x1="${(r1 * Math.cos(a)).toFixed(2)}" y1="${(r1 * Math.sin(a)).toFixed(2)}" x2="${(r2 * Math.cos(a)).toFixed(2)}" y2="${(r2 * Math.sin(a)).toFixed(2)}"${diff && diff.has(i) ? ' class="x"' : ''}/>`;
}).join('')}</svg>`;
const groups = h => h.match(/.{8}/g).join(' ');       // 8 groups of 8: easy to read aloud and compare
const pair = h => `${h.slice(0, 4)} ${h.slice(4, 8)} … ${h.slice(-4)}`;

// ---- 1. page self-proof: SHA-256 of the exact HTML this address serves, against the record published at build time
const proof = $('#proof'), line = $('#proof-line');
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
let self = {hash: '', status: 'pending', record: null};
const say = html => { line.innerHTML = html; };
async function selfProof() {
  proof.hidden = false;
  try {
    const [buf, rec] = await Promise.all([
      fetch(location.href.split('#')[0], {cache: 'no-store'}).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)),
      getJSON('/page-fingerprint.json')]);
    self.hash = hex(await sha(unwrapCDN(buf))); self.record = rec;
    const want = rec && rec.pages && rec.pages[location.pathname.replace(/index\.html$/, '')];
    self.status = !want ? 'none' : want === self.hash ? 'match' : 'mismatch';
    showSelf();
  } catch (e) { self.status = 'error'; say('This page’s fingerprint could not be computed here.'); }
}
function showSelf(quiet) {
  const want = self.record && self.record.pages && self.record.pages[location.pathname.replace(/index\.html$/, '')];
  bad = new Set(want && want !== self.hash ? [...self.hash].map((c, i) => c !== want[i] ? i : -1).filter(i => i >= 0) : []);
  const fp = `This page’s fingerprint ${dial(self.hash, bad)}<code title="SHA-256 ${self.hash}">${pair(self.hash)}</code>`;
  proof.dataset.state = self.status;
  say(self.status === 'changed' ? `${fp} ${changed.prev === 'match' ? 'arrived intact, but' : 'was taken, and since then'} <b>this page has changed in your browser</b>: ${esc(changed.what)}. Something on your side, often an extension, altered it. The ring broke when it happened.`
    : self.status === 'match' ? `${fp} matches the published record, mark for mark. Watching live for changes.`
    : self.status === 'mismatch' ? `${fp} <b>does not match</b> the published record: ${bad.size} of 64 marks differ, shown in red.`
    : `${fp}. There is no published record to compare it with.`);
  full.innerHTML = `<span class="mono">${groups(self.hash)}</span>`;
  if (self.status === 'changed') bad = new Set(Array.from({length: 64}, (_, i) => i));
  if (!quiet) reform(self.hash, self.status === 'none' ? 'silver' : 'gold'); restore.hidden = true;
  if (!watching && self.status !== 'error') { watching = true; watch.observe(document.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['src', 'href', 'action', 'formaction', 'srcdoc']}); }
}
// ---- the watch: once the fingerprint is taken, anything that alters the page in the browser (an injected script or
// frame, a rewritten link, changed text) breaks the seal live. Only this site's own moving parts are ignored.
const OWN = '#proof, #verify, #claim-panel, #receipt-out, .hero-mark, .stamp, .proof-check';   // .hero-mark: the seal, its slip and hint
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
  if (!first) return;
  changed.what = changed.n > 1 ? `${first} and ${changed.n - 1} more change${changed.n > 2 ? 's' : ''}` : first;
  const again = self.status === 'changed'; if (!again) changed.prev = self.status;
  self.status = 'changed'; showSelf(again);    // the ring breaks once; later changes only update the count
});
// ---- check it yourself: the full value, and a command that computes it without this page's code
const full = $('#proof-full'), cmd = `curl -s ${location.origin}${location.pathname} | perl -0pe 's#<script>\\(function\\(\\)\\{function c\\(\\).*?</script>(?=</body></html>\\n\\z)##s' | sha256sum`;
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
  await ready;   // the record names the registry; a fast reviewer must not get a false 'not in our record'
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
  reform(h, 'silver');
}
const fromFile = f => f.arrayBuffer().then(b => verify(b, f.name || 'File'));
$('#verify-open').addEventListener('click', () => { out.textContent = ''; dlg.showModal(); });
const openFromLink = () => location.hash === '#verify' && !dlg.open && dlg.showModal();   // the evidence badge links here
openFromLink(); addEventListener('hashchange', openFromLink);
$('#verify-close').addEventListener('click', () => dlg.close());
dlg.addEventListener('close', () => location.hash === '#verify' && history.replaceState(null, '', location.pathname + location.search));   // so the same badge link opens it again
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

// ---- 7. open the seal: press, the ring turns in eight detents against the gear, a bolt gives, the lids part,
// the eagle rises and the slip with the verdict comes out. Sound: real recordings (Kenney, CC0; /sound/CREDITS),
// fetched when a hand comes near the seal; the synth below stands in until they load or if they fail.
let ac;
const audio = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.state === 'suspended' && ac.resume(); return ac; } catch (_) { return null; } };
function noise(c, dur) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = c.createBufferSource(); n.buffer = b; return n; }
function env(c, t, peak, dur, node) { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + dur); node.connect(g); g.connect(c.destination); return g; }
const synth = {
  tick(t, k) {          // a pawl dropping into a tooth: a bright click with a little body
    const c = ac, n = noise(c, .04), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400 + k * 40; f.Q.value = 3.5;
    n.connect(f); env(c, t, .11, .018, f); n.start(t);
    const o = c.createOscillator(); o.frequency.value = 820; env(c, t, .025, .012, o); o.start(t); o.stop(t + .02);
  },
  thud(t) {             // the bolt gives
    const c = ac, o = c.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + .22);
    env(c, t, .3, .2, o); o.start(t); o.stop(t + .25);
    const n = noise(c, .1), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; n.connect(f); env(c, t, .25, .09, f); n.start(t);
  },
  slide(t, dur, up) {   // the lids running on their rails
    const c = ac, n = noise(c, dur), f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(up ? 700 : 2200, t); f.frequency.exponentialRampToValueAtTime(up ? 2200 : 700, t + dur);
    n.connect(f); const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.03, t + dur * .3); g.gain.linearRampToValueAtTime(0, t + dur);
    f.connect(g); g.connect(c.destination); n.start(t);
  },
  ring(t, ok) {         // the reveal: a small struck steel part (inharmonic partials); a dull knock if the seal is broken
    const c = ac;
    (ok ? [[1180, .03, .9], [3257, .012, .5], [6372, .005, .25]] : [[196, .05, .35], [541, .015, .2]]).forEach(([hz, g, d]) => { const o = c.createOscillator(); o.frequency.value = hz; env(c, t, g, d, o); o.start(t); o.stop(t + d + .05); });
  }
};
function brighten(to, ms) {     // the ring catches the light as the lids part, and gives it back as they close
  const from = bright, t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms); bright = from + (to - from) * k * k * (3 - 2 * k); paint(shown); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const rec = {}; let fetching;
function loadRec() {
  if (fetching || !window.OfflineAudioContext) return; fetching = true;
  const dc = new OfflineAudioContext(1, 1, 44100);   // decode without starting real audio before a click
  ['tick', 'latch', 'slide', 'ring', 'knock'].forEach(n => fetch(`/sound/${n}.wav`).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
    .then(b => dc.decodeAudioData(b)).then(buf => { rec[n] = buf; }).catch(() => {}));
}
function play(n, t, gain, rate = 1) {   // false when the recording is not ready, so the caller falls back to the synth
  if (!rec[n]) return false;
  const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = rec[n]; src.playbackRate.value = rate; g.gain.value = gain;
  src.connect(g); g.connect(ac.destination); src.start(t); return true;
}
const sound = {
  tick: (t, k) => play('tick', t, .35, .94 + k * .015) || synth.tick(t, k),   // each detent a shade higher, as the spring loads
  thud: t => play('latch', t, .55) || synth.thud(t),
  slide: (t, dur, up) => play('slide', t, .5, up ? 1 : .9) || synth.slide(t, dur, up),
  ring: (t, ok) => play(ok ? 'ring' : 'knock', t, ok ? .22 : .5) || synth.ring(t, ok)
};
const hm = $('.hero-mark'), slip = $('#slip'), gearEl = box.querySelector('.gear'), lids = box.querySelectorAll('.lid');
let opened = false, turning = false, turn = 0;
const ease = 'cubic-bezier(.22,.61,.36,1)', heavy = 'cubic-bezier(.45,0,.2,1)';   // heavy parts: no bounce, they start slow and land
const go = (el, to, ms, delay = 0, e = ease) => el.animate(to, {duration: ms, delay, easing: e, fill: 'forwards'});
function fillSlip() {
  const st = self.status, v = {match: 'Intact. This page is exactly as published.', mismatch: `Broken. ${bad.size} of 64 marks differ from the published record.`, changed: 'Broken in your browser after it arrived.', none: 'No published record to compare with.', error: 'Could not be checked here.', pending: 'Still checking…'}[st] || 'Checked.';
  slip.dataset.state = st; slip.querySelector('.slip-v').textContent = v;
  slip.querySelector('.slip-f').textContent = self.hash ? groups(self.hash) : '';
}
function toggleSeal() {
  if (turning) return; turning = true; opened = !opened;
  box.setAttribute('aria-expanded', String(opened)); box.setAttribute('aria-label', opened ? 'Close the seal' : 'Open the seal');
  hm.classList.toggle('open', opened); fillSlip();
  const c = audio(), t = c ? c.currentTime + .02 : 0, ok = self.status === 'match';
  const buzz = ms => navigator.vibrate && navigator.vibrate(ms);
  if (still.matches) { bright = opened ? 1 : 0; paint(shown); slip.hidden = !opened; c && sound.tick(t, 4); turning = false; return; }
  const lift = opened ? [{transform: 'translateY(0)'}, {transform: 'translateY(-16%)'}] : [{transform: 'translateY(-16%)'}, {transform: 'translateY(0)'}];
  const part = (sgn, open) => [{transform: `translateX(${open ? 0 : sgn * 34}%)`}, {transform: `translateX(${open ? sgn * 34 : 0}%)`}];   // straight out along a rail
  if (opened) {
    go(box, [{transform: 'scale(1)'}, {transform: 'scale(.975)'}, {transform: 'scale(1)'}], 200);      // the press
    c && sound.tick(t, 0); buzz(8);
    for (let k = 1; k <= 8; k++) {                                                                       // eight detents
      const at = 160 + k * 92;
      setTimeout(() => {
        turn += 11.25; go(fpc, [{transform: `rotate(${turn - 11.25}deg)`}, {transform: `rotate(${turn}deg)`}], 70, 0, 'cubic-bezier(.5,0,.1,1)');
        go(gearEl, [{transform: `rotate(${-(turn - 11.25) * 1.5}deg)`}, {transform: `rotate(${-turn * 1.5}deg)`}], 70);
        buzz(4);
      }, at);
      c && sound.tick(t + at / 1000, k);
    }
    const bolt = 160 + 9 * 92 + 60;
    setTimeout(() => { go(box, [{transform: 'translateY(0)'}, {transform: 'translateY(1.5px)'}, {transform: 'translateY(0)'}], 160); buzz(18); }, bolt);
    c && sound.thud(t + bolt / 1000);
    setTimeout(() => {
      brighten(1, 520);
      go(lids[0], part(-1, true), 560, 0, heavy); go(lids[1], part(1, true), 560, 0, heavy);
      go(img, lift, 640, 60, heavy);
      slip.hidden = false; go(slip, [{opacity: 0, transform: 'translateX(18px)', clipPath: 'inset(0 0 0 100%)'}, {opacity: 1, transform: 'translateX(0)', clipPath: 'inset(0 0 0 0)'}], 520, 300, ease);
    }, bolt + 120);
    if (c) { sound.slide(t + (bolt + 120) / 1000, .5, true); sound.ring(t + (bolt + 420) / 1000, ok); }
    setTimeout(() => { turning = false; }, bolt + 900);
  } else {
    go(slip, [{opacity: 1, transform: 'translateX(0)', clipPath: 'inset(0 0 0 0)'}, {opacity: 0, transform: 'translateX(18px)', clipPath: 'inset(0 0 0 100%)'}], 300, 0, ease).onfinish = () => { slip.hidden = true; };
    brighten(0, 520);
    go(img, lift, 420, 80, heavy); go(lids[0], part(-1, false), 440, 140, heavy); go(lids[1], part(1, false), 440, 140, heavy);
    if (c) { sound.slide(t + .12, .38, false); sound.thud(t + .54); [0, 1, 2, 3].forEach(k => sound.tick(t + .66 + k * .07, 8 - k * 2)); }
    setTimeout(() => {
      buzz(14); const from = turn; turn -= 90;     // the ring winds back the way it came
      go(fpc, [{transform: `rotate(${from}deg)`}, {transform: `rotate(${turn}deg)`}], 300); go(gearEl, [{transform: `rotate(${-from * 1.5}deg)`}, {transform: `rotate(${-turn * 1.5}deg)`}], 300);
    }, 640);
    setTimeout(() => { turning = false; }, 1000);
  }
}
box.addEventListener('click', toggleSeal);
['pointerenter', 'touchstart', 'focus'].forEach(ev => box.addEventListener(ev, loadRec, {once: true, passive: true}));
box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSeal(); } });
document.addEventListener('keydown', e => e.key === 'Escape' && opened && toggleSeal());

// ---- 2. go: hash the page now
paint(shown);
const ready = selfProof();
// shortcut: the WebGL moving-light eagle (eagle3d.js) is off: the owner judged its lighting artificial. The still render shows instead.
