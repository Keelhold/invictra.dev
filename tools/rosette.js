// Draws a rosette from a SHA-256 fingerprint. The same bytes always draw the same rosette; one changed byte
// draws a different one. Nothing is sent anywhere: the page and any file you pick are hashed in this browser.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const sha = async buf => hex(await crypto.subtle.digest('SHA-256', buf));
  function curves(h, r0, r1, most) {
    // A classic guilloche: one wave, repeated round the circle. The hash picks the wave count, its second
    // harmonic, how many copies and their phase, so the whole drawing follows from the fingerprint.
    const b = h.match(/../g).map(x => parseInt(x, 16));
    const k1 = 7 + b[0] % 8, k2 = 2 * k1 + 1 + b[1] % 3, n = Math.min(most || 99, 18 + b[2] % 12);
    const a2 = .14 + b[3] / 1800, p2 = b[4] / 40.7, twist = 1 + b[5] % 3;
    const mid = (r0 + r1) / 2, amp = (r1 - r0) / 2, out = [];
    for (let c = 0; c < n; c++) {
      const ph = 2 * Math.PI * c / n;
      let d = '';
      for (let s = 0; s < 720; s++) {
        const t = 2 * Math.PI * s / 720;
        const w = (Math.sin(k1 * t + ph * twist) + a2 * Math.sin(k2 * t + p2 + ph)) / (1 + a2);
        const r = mid + amp * w;
        d += (s ? 'L' : 'M') + (200 + r * Math.cos(t)).toFixed(1) + ',' + (200 + r * Math.sin(t)).toFixed(1);
      }
      out.push(d + 'Z');
    }
    return out;
  }
  function draw(g, h, r0, r1, most) {
    if (!g) return;
    g.replaceChildren(...curves(h, r0, r1, most).map(d => {
      const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); return p;
    }));
  }
  const state = document.getElementById('ros-state');
  function say(s, text, h) {
    if (!state) return;
    const span = (t, c) => Object.assign(document.createElement('span'), {textContent: t, className: c || ''});
    state.dataset.s = s;
    state.replaceChildren(document.createElement('i'), span(text));
    if (h) state.append(span(h.slice(0, 8) + '…' + h.slice(-8), 'mono'));
  }
  (async () => {
    // The record comes from our public Git history, a different host from this page, so whoever serves
    // the page cannot quietly change both. If that host cannot be reached we say so and check nothing.
    const plate = document.getElementById('proof');
    const src = plate && plate.dataset.record;
    try {
      const [page, rec] = await Promise.all([
        fetch(location.pathname, {cache: 'no-store'}).then(r => r.arrayBuffer()),
        fetch(src, {cache: 'no-store', mode: 'cors', credentials: 'omit'}).then(r => { if (!r.ok) throw 0; return r.json(); })]);
      const got = await sha(page);
      let pub = (rec.pages || {})[location.pathname] || '';
      // GitHub's raw host can serve a record up to five minutes old; on a mismatch, ask GitHub's API, which is
      // fresher, before saying anything is wrong.
      if (pub !== got && plate.dataset.api) {
        try {
          const r = await fetch(plate.dataset.api, {cache: 'no-store', mode: 'cors', credentials: 'omit',
            headers: {Accept: 'application/vnd.github.raw'}});
          if (r.ok) pub = ((await r.json()).pages || {})[location.pathname] || pub;
        } catch (e) { /* keep the raw record's answer */ }
      }
      draw(document.getElementById('ros-pub'), pub || got, 62, 140);
      draw(document.getElementById('ros-got'), got, 62, 140);
      const full = document.getElementById('ros-full'); if (full) full.textContent = 'SHA-256 ' + got;
      if (pub === got) say('ok', 'Matches our public record. Checked in your browser just now.', got);
      else say('bad', 'This copy differs from our public record.', got);
    } catch (e) { say('bad', 'Our public record could not be reached, so this page is unchecked.'); }
  })();
  // Today's reviewer question: the same for everyone on a given day (UTC), the next one tomorrow.
  const list = [...document.querySelectorAll('#q-list li')];
  if (list.length) {
    const day = Math.floor(Date.now() / 86400000), i = day % list.length, li = list[i], nx = list[(i + 1) % list.length];
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    set('q-text', li.firstElementChild.textContent); set('q-id', li.dataset.id); set('q-sev', li.dataset.sev);
    set('q-date', new Date(day * 86400000).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}));
    set('q-ev', li.dataset.ev); set('q-map', li.dataset.map);
    set('q-sample', li.dataset.sample); set('q-try', li.dataset.try);
    set('q-next', 'Tomorrow: ' + nx.firstElementChild.textContent);
    li.setAttribute('aria-current', 'date');
  }
  // Addresses are written out in words so address-harvesting bots skip them; this turns them into links.
  document.querySelectorAll('[data-mail]').forEach(el => {
    const addr = el.dataset.mail + '@invictra.dev';
    if (el.tagName === 'A') { el.href = 'mailto:' + addr; return; }
    const a = Object.assign(document.createElement('a'), {href: 'mailto:' + addr, textContent: addr});
    el.replaceChildren(a);
  });
  const drop = document.getElementById('drop'), input = document.getElementById('drop-in'), out = document.getElementById('drop-out');
  const SAMPLE = 'ee374d76d2dc34f90baf93c4c529100a4dbed60ed93c8a76ffc3d7e5edce5c7a';
  draw(document.getElementById('drop-ros'), SAMPLE, 70, 186, 8);
  async function take(f) {
    if (!f) return;
    const h = await sha(await f.arrayBuffer());
    draw(document.getElementById('drop-ros'), h, 70, 186, 8);
    out.textContent = (h === SAMPLE ? 'This is the sample report\u2019s evidence bundle, unchanged. ' : f.name + ': ') + h;
  }
  if (drop && input) {
    input.addEventListener('change', () => take(input.files[0]));
    ['dragenter', 'dragover'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', ev => take(ev.dataTransfer.files[0]));
  }
})();
