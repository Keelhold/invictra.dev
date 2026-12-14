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

// ---- the breast tiles: 194 triangles traced from /img/eagle-hero-1040.webp (left right top bottom apex-up), row by row
const TILES = '415 426 372 382 1,424 437 370 380 0,435 446 372 382 1,444 457 370 379 0,454 466 372 383 1,494 506 372 382 1,533 545 372 382 1,573 584 372 382 1,613 624 372 382 1,405 416 390 399 1,414 427 387 397 0,425 436 389 399 1,434 446 387 397 0,445 455 389 399 1,454 467 387 396 0,464 476 389 399 1,474 486 387 397 0,484 496 389 399 1,493 506 387 397 0,504 515 389 399 1,513 526 387 397 0,524 535 389 399 1,533 546 387 397 0,543 555 389 399 1,553 565 387 397 0,563 575 389 399 1,573 585 387 396 0,584 594 389 399 1,593 605 387 397 0,603 614 389 399 1,612 625 387 397 0,623 634 390 399 1,404 417 403 414 0,414 426 406 416 1,424 436 403 413 0,434 446 406 416 1,444 456 403 413 0,455 465 406 416 1,464 476 403 413 0,475 485 406 416 1,483 496 403 414 0,494 506 406 416 1,503 516 404 414 0,514 525 406 416 1,523 536 404 414 0,534 545 406 416 1,543 555 403 414 0,554 565 406 416 1,563 575 403 413 0,574 584 406 416 1,583 595 403 413 0,593 605 406 416 1,602 615 403 414 0,613 625 406 416 1,622 635 403 414 0,414 426 421 430 0,424 436 423 433 1,434 446 421 431 0,444 456 423 434 1,454 466 421 430 0,464 476 423 433 1,474 486 421 431 0,484 496 423 433 1,494 506 421 431 0,504 515 424 433 1,513 526 421 430 0,524 535 423 433 1,534 545 421 430 0,543 555 423 433 1,553 565 421 431 0,563 575 423 433 1,573 585 421 430 0,583 595 423 434 1,592 605 421 431 0,603 615 423 433 1,613 624 421 431 0,414 426 440 450 1,424 436 437 448 0,434 446 440 450 1,444 456 438 448 0,454 466 440 451 1,464 476 437 447 0,474 485 440 450 1,484 496 438 447 0,494 506 440 451 1,503 516 438 447 0,514 525 440 450 1,523 536 438 447 0,533 545 440 451 1,543 555 437 447 0,554 565 440 450 1,563 575 437 447 0,573 585 440 451 1,583 595 438 448 0,593 605 440 450 1,603 615 437 447 0,613 625 440 450 1,414 426 455 464 0,424 436 457 467 1,434 447 455 465 0,444 456 457 467 1,454 466 455 465 0,464 476 457 467 1,473 486 455 464 0,484 496 457 468 1,493 506 455 464 0,504 515 457 467 1,513 526 455 464 0,524 535 457 467 1,533 546 455 464 0,544 555 457 468 1,553 566 455 464 0,563 575 457 467 1,573 585 455 465 0,583 595 457 467 1,593 605 455 465 0,603 615 457 467 1,612 625 455 465 0,414 426 474 484 1,424 437 472 482 0,434 446 474 484 1,444 456 472 482 0,454 465 474 484 1,464 476 472 482 0,474 485 474 485 1,483 496 472 482 0,494 505 475 485 1,503 516 472 481 0,514 525 474 484 1,523 536 472 481 0,533 546 474 485 1,543 556 472 482 0,554 565 474 484 1,563 575 472 482 0,573 585 474 485 1,583 595 472 482 0,594 604 474 484 1,602 615 472 482 0,613 625 474 484 1,414 426 489 499 0,424 436 492 502 1,434 446 489 498 0,444 456 492 502 1,454 466 489 499 0,464 475 492 501 1,473 486 489 498 0,484 495 491 502 1,493 506 489 499 0,504 515 491 502 1,513 526 489 499 0,524 535 491 501 1,533 546 489 499 0,544 555 491 501 1,553 566 489 498 0,564 575 492 501 1,573 585 489 499 0,583 595 492 502 1,593 605 489 499 0,603 615 492 502 1,613 625 489 499 0,414 426 508 519 1,424 436 506 517 0,434 445 508 519 1,444 456 506 516 0,454 465 509 518 1,463 476 506 516 0,474 485 509 518 1,483 496 506 516 0,494 505 509 519 1,503 516 506 516 0,514 525 509 519 1,523 536 506 516 0,534 545 509 519 1,543 556 506 516 0,554 565 509 518 1,563 576 506 515 0,574 585 509 518 1,583 595 506 516 0,594 605 508 519 1,603 615 506 517 0,614 625 508 519 1,493 506 523 533 0,504 515 526 536 1,513 526 523 533 0,524 535 526 536 1,533 546 523 533 0,503 516 541 550 0,514 525 543 553 1,523 536 541 550 0,513 526 558 567 0,514 525 578 588 1,504 515 596 605 1,513 526 592 601 0,524 535 596 605 1'.split(',').map(t => t.split(' ').map(Number));
const box = $('.eagle-box'), img = box.querySelector('img'), fpc = box.querySelector('.fp');
fpc.width = 1040; fpc.height = 933;
const fx = fpc.getContext('2d');
let shown = new Float32Array(TILES.length), live3d = null;
// tile i is lit when bit i of the fingerprint is 1 (bits read left to right, most significant first)
const bits = h => TILES.map((_, i) => (parseInt(h[i >> 2], 16) >> (3 - (i & 3))) & 1);
function paint(levels) {
  fx.clearRect(0, 0, 1040, 933);
  TILES.forEach(([l, r, t, b, up], i) => {
    if (levels[i] < .01) return;
    fx.globalAlpha = levels[i];
    fx.fillStyle = up ? '#e0b25a' : '#c9973c';
    fx.beginPath();
    if (up) { fx.moveTo(l, b); fx.lineTo(r, b); fx.lineTo((l + r) / 2, t); } else { fx.moveTo(l, t); fx.lineTo(r, t); fx.lineTo((l + r) / 2, b); }
    fx.fill();
  });
  live3d && live3d.redrawFingerprint();
}
let anim = 0;
function reform(h) {           // tiles re-form row by row into the new fingerprint
  const from = shown.slice(), to = bits(h), t0 = performance.now();
  cancelAnimationFrame(anim);
  if (still.matches) { shown = Float32Array.from(to); return paint(shown); }
  const step = now => {
    let busy = false;
    TILES.forEach((tile, i) => {
      const k = Math.min(1, Math.max(0, (now - t0 - (tile[2] - 370) * 4.5 - (i % 7) * 18) / 520));
      const e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      shown[i] = from[i] + (to[i] - from[i]) * e; if (k < 1) busy = true;
    });
    paint(shown); if (busy) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}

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
  const fp = `This page’s fingerprint <code title="SHA-256 ${self.hash}">${short(self.hash)}</code>`;
  proof.dataset.state = self.status;
  say(self.status === 'match' ? `${fp} matches the published record.`
    : self.status === 'mismatch' ? `${fp} <b>does not match</b> the published record (<code>${short(self.record.pages[location.pathname.replace(/index\.html$/, '')])}</code>).`
    : `${fp}. There is no published record to compare it with.`);
  reform(self.hash); restore.hidden = true;
}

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
  const msg = `${esc(what)} · fingerprint <code title="SHA-256 ${h}">${short(h)}</code>. ${verdict}`;
  out.innerHTML = `<p>${msg}</p><p class="mono">${h}</p><p class="mute">Computed on this device. Nothing was uploaded.</p>`;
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
