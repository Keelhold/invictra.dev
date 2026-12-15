// Draws a rosette from a SHA-256 fingerprint. The same bytes always draw the same rosette; one changed byte
// draws a different one. Nothing is sent anywhere: the page and any file you pick are hashed in this browser.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const sha = async buf => hex(await crypto.subtle.digest('SHA-256', buf));
  function curves(h, r0, r1) {
    const b = h.match(/../g).map(x => parseInt(x, 16));
    const k1 = 5 + b[0] % 9, k2 = 11 + b[1] % 13, k3 = 2 + b[2] % 5, n = 10 + b[3] % 9;
    const a1 = .35 + b[4] / 640, a2 = .18 + b[5] / 1280, a3 = .12 + b[6] / 1800;
    const p1 = b[7] / 40.7, p2 = b[8] / 40.7, p3 = b[9] / 40.7;
    const mid = (r0 + r1) / 2, amp = (r1 - r0) / 2, out = [];
    for (let c = 0; c < n; c++) {
      const ph = 2 * Math.PI * c / n;
      let d = '';
      for (let s = 0; s < 900; s++) {
        const t = 2 * Math.PI * s / 900;
        const w = a1 * Math.sin(k1 * t + p1 + ph) + a2 * Math.sin(k2 * t + p2) + a3 * Math.cos(k3 * t + p3 + ph);
        const r = mid + amp * w / (a1 + a2 + a3);
        d += (s ? 'L' : 'M') + (200 + r * Math.cos(t + ph / k3)).toFixed(1) + ',' + (200 + r * Math.sin(t + ph / k3)).toFixed(1);
      }
      out.push(d + 'Z');
    }
    return out;
  }
  function draw(g, h, r0, r1) {
    if (!g) return;
    g.replaceChildren(...curves(h, r0, r1).map(d => {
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
    try {
      const [page, rec] = await Promise.all([
        fetch(location.pathname, {cache: 'no-store'}).then(r => r.arrayBuffer()),
        fetch('page-fingerprint.json', {cache: 'no-store'}).then(r => r.json())]);
      const got = await sha(page), pub = (rec.pages || {})[location.pathname] || '';
      draw(document.getElementById('ros-pub'), pub || got, 50, 144);
      draw(document.getElementById('ros-got'), got, 50, 144);
      if (pub === got) say('ok', 'Unchanged. Checked in your browser just now.', got);
      else say('bad', 'This copy differs from the published record.', got);
    } catch (e) { say('bad', 'This browser could not check the page.'); }
  })();
  const drop = document.getElementById('drop'), input = document.getElementById('drop-in'), out = document.getElementById('drop-out');
  async function take(f) {
    if (!f) return;
    const h = await sha(await f.arrayBuffer());
    draw(document.getElementById('drop-ros'), h, 60, 190);
    out.textContent = f.name + ': ' + h;
  }
  if (drop && input) {
    input.addEventListener('change', () => take(input.files[0]));
    ['dragenter', 'dragover'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', ev => take(ev.dataTransfer.files[0]));
  }
})();
