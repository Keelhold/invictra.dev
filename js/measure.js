// What this page counts, and nothing more: where people press (element + spot on it), how far they scroll,
// which steps they reach, device class and local hour. No cookies, no storage, no ids, never text, values or keys.
// It only listens and reads; it never changes the page, so the seal holds.
(() => {
  const URL_ = '/m';
  if (!URL_ || window.top !== window || navigator.webdriver && !window.__measureTest) return;
  const $ = s => document.querySelector(s);
  const W = () => document.documentElement.clientWidth;
  const device = W() < 700 ? 'phone' : W() < 1100 && matchMedia('(pointer:coarse)').matches ? 'tablet' : 'desktop';
  const hour = new Date().getHours();
  const steps = new Set(), sent = new Set(); let clicks = [], depth = 0, sentDepth = 0, figViews = {}, figAt = {}, first = true;
  const step = s => steps.add(s);

  // a stable name for where a press landed: nearest id, then tag:nth-of-type down to the element. Never its text.
  const SNAP = 'a,button,label,input,select,textarea,summary,svg,img,figure,h1,h2,h3,p,li,dt,dd,th,td,fieldset,legend';
  function name(el) {
    const parts = [];
    for (let e = el, i = 0; e && e !== document.body && i < 6; e = e.parentElement, i++) {
      if (e.id) { parts.unshift('#' + e.id); return parts.join('>'); }
      let n = 1; for (let s = e.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === e.tagName) n++;
      parts.unshift(e.tagName.toLowerCase() + ':nth-of-type(' + n + ')');
    }
    return parts.length ? 'body>' + parts.join('>') : '';   // shortcut: deep paths without an id start at body
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && (e.target.closest(SNAP) || e.target); if (!t || !t.getBoundingClientRect) return;
    const r = t.getBoundingClientRect(), sel = name(t);
    // the spot on the element, on a 20 x 20 grid: enough for a heatmap, too coarse to be a fingerprint
    const gx = Math.min(19, Math.max(0, Math.floor((e.clientX - r.left) / (r.width || 1) * 20)));
    const gy = Math.min(19, Math.max(0, Math.floor((e.clientY - r.top) / (r.height || 1) * 20)));
    if (sel && clicks.length < 60) clicks.push([sel, gx, gy]);
    if (t.closest('a[href="#start"].btn')) figAt.cta = cur();
    if (t.closest('#quiz-send')) step('answers_sent');
    if (t.closest('#quiz-send, a[data-mail], a[href^="mailto:"]')) step('wrote');
    if (t.closest('#report .more a')) step('sample_opened');
  }, true);

  // the check: started on the first answer, finished when every question has one. Reads which box is ticked, never more.
  const quiz = $('#quiz');
  quiz && quiz.addEventListener('change', () => {
    if (!steps.has('check_started')) { step('check_started'); figAt.start = cur(); }
    const sets = quiz.querySelectorAll('fieldset');
    if (sets.length && [...sets].every(f => f.querySelector('input:checked'))) step('check_finished');
  });

  const onScroll = () => {
    const d = Math.floor((scrollY + innerHeight) / document.documentElement.scrollHeight * 10) * 10;
    if (d > depth) depth = Math.min(100, d);
  };
  addEventListener('scroll', onScroll, {passive: true}); onScroll();

  // the headline test: which sourced figure was on screen, counted only while the figure is in view and the tab is open
  const lines = [...document.querySelectorAll('#impact .line')], cur = () => { const i = lines.findIndex(l => l.classList.contains('cur')); return i < 0 ? null : i; };
  let inView = false, last = null;
  const box = $('#impact');
  box && new IntersectionObserver(es => { inView = es[0].isIntersecting; }, {threshold: .5}).observe(box);
  setInterval(() => {
    const i = cur(); if (i === null || !inView || document.hidden) { last = null; return; }
    if (i !== last) { figViews[i] = (figViews[i] || 0) + 1; last = i; }
  }, 1000);

  function flush() {
    const f = [...steps].filter(s => !sent.has(s)); f.forEach(s => sent.add(s));
    const p = {v: 1, d: device, h: hour, f: first ? ['opened', ...f] : f, s: depth > sentDepth ? [sentDepth, depth] : null,
               c: clicks, fv: figViews, fa: figAt};
    if (!first && !f.length && !p.s && !clicks.length && !Object.keys(figViews).length) return;
    first = false; sentDepth = Math.max(sentDepth, depth); clicks = []; figViews = {}; figAt = {};
    navigator.sendBeacon(URL_, JSON.stringify(p));   // text/plain: no preflight, no cookies sent cross-site
  }
  addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
  addEventListener('pagehide', flush);
})();
