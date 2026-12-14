// Page proof: the SHA-256 of the exact HTML this address serves, compared with the record published at build time.
// Runs in this browser only. Without JS the footer line stays hidden; nothing else on the page depends on it.
const el = document.getElementById('proof');
if (el && window.crypto && crypto.subtle) {
  const path = location.pathname.replace(/index\.html$/, '');
  Promise.all([
    fetch(location.href.split('#')[0], {cache: 'no-store'}).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)),
    fetch('/page-fingerprint.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null),
  ]).then(async ([buf, rec]) => {
    const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), b => b.toString(16).padStart(2, '0')).join('');
    const want = rec && rec.pages && rec.pages[path];
    const code = el.querySelector('code'), say = el.querySelector('span');
    code.textContent = h.slice(0, 16); code.title = 'SHA-256 ' + h;
    if (!want) say.textContent = 'There is no published record for this page.';
    else if (want === h) say.textContent = 'It matches the published record.';
    else say.innerHTML = '<b>It does not match</b> the published record.';
    el.hidden = false;
  }).catch(() => {});
}
