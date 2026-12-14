// Theme: System, Light or Dark, remembered in localStorage. Loaded in <head> before the stylesheet paints, so there is no flash.
(() => {
  const root = document.documentElement, KEY = 'theme';
  const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const apply = t => { if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme; };
  apply(get());
  document.addEventListener('DOMContentLoaded', () => {
    const box = document.getElementById('theme');
    if (!box) return;
    const cur = get() || 'system';
    for (const b of box.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.value === cur));
      b.addEventListener('click', () => {
        try { b.value === 'system' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, b.value); } catch { /* storage blocked: applies to this page only */ }
        apply(b.value);
        for (const o of box.querySelectorAll('button')) o.setAttribute('aria-pressed', String(o === b));
      });
    }
    box.hidden = false;
  });
})();
