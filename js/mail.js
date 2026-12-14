// Email links are put together here, so the HTML holds no address for a CDN to rewrite. (Cloudflare's email
// obfuscation rewrites addresses in HTML, which changes the page's bytes and breaks its published fingerprint.)
// Markup: <a data-mail="contact" [data-subject="…"] [data-show]>fallback</a>. Without JS the fallback text stays.
for (const a of document.querySelectorAll('a[data-mail]')) {
  const addr = a.dataset.mail + '@' + ['invictra', 'dev'].join('.');
  a.href = 'mailto:' + addr + (a.dataset.subject ? '?subject=' + encodeURIComponent(a.dataset.subject) : '');
  if ('show' in a.dataset) a.textContent = addr;
}
