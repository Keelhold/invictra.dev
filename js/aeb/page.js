// "Check a bundle in your browser" on /standard/. Files are read on this device; nothing is uploaded.
import {verify, ed25519Supported, TEST_KEY_BANNER} from './verify.js';
import {SCHEMAS, TEST_TRUST} from './data.js';

const $ = id => document.getElementById(id);
const box = $('aebv'), out = $('aeb-out'), test = $('aeb-test');
let trust = null, trustName = '';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const bytes = f => f.arrayBuffer().then(b => new Uint8Array(b));

async function run(bundle, name) {
  out.innerHTML = `<p>Checking ${esc(name)}…</p>`;
  const t = trust || (test.checked ? TEST_TRUST : {});
  const r = await verify(bundle, {trust: t, schemas: SCHEMAS, testVectors: test.checked, path: name});
  const codes = [...new Set(r.errors.map(e => e.code))];
  let h = `<p class="verdict ${r.valid ? 'ok' : 'bad'}" tabindex="-1"><b>${esc(name)}: ${r.valid ? 'VALID' : 'INVALID'}</b>`
    + (r.valid ? ` · integrity <code>${r.integrity}</code> · coverage <code>${r.coverage}</code>` : ` · ${codes.map(c => `<code>${c}</code>`).join(' ')}`) + '</p>';
  if (r.test_key) h += `<p class="banner">${esc(TEST_KEY_BANNER)}</p>`;
  if (!r.signatures_checked) h += '<p class="banner">This browser cannot check Ed25519 signatures, so no seal signature or timestamp was checked and the integrity level stops at I1. Use a current browser or the reference verifier for a full check.</p>';
  h += `<p class="mute">Trust: ${esc(trustName || (test.checked ? 'published test keys (test-vector mode)' : 'none, so seals are not counted'))}. Transparency receipt: ${esc(r.transparency)}.</p>`;
  if (r.errors.length) h += '<h3>Errors</h3><ul class="plain">' + r.errors.map(e => `<li><code>${esc(e.code)}</code> ${esc(e.detail)}</li>`).join('') + '</ul>';
  const gaps = Object.entries(r.coverage_gaps || {});
  if (gaps.length) h += '<h3>Coverage gaps</h3><ul class="plain">' + gaps.flatMap(([lvl, xs]) => xs.map(x => `<li>${esc(lvl)}: ${esc(x)}</li>`)).join('') + '</ul>';
  if (r.erasures.length) h += `<h3>Erasures</h3><ul class="plain">${r.erasures.map(e => `<li>${esc(e.legal_basis)}, request ${esc(e.request_id)}, ${esc(e.time)}</li>`).join('')}</ul>`;
  const warns = r.warnings.filter(w => w !== TEST_KEY_BANNER);
  if (warns.length) h += '<h3>Warnings</h3><ul class="plain">' + warns.map(w => `<li>${esc(w)}</li>`).join('') + '</ul>';
  out.innerHTML = h;
  out.querySelector('.verdict').focus();
}
const fail = e => { out.innerHTML = `<p class="verdict bad" tabindex="-1"><b>Could not read the file:</b> ${esc(e.message || e)}</p>`; };

$('aeb-file').addEventListener('change', e => { const f = e.target.files[0]; if (f) bytes(f).then(b => run(b, f.name)).catch(fail); });
const dir = $('aeb-dir'); dir.webkitdirectory = true;
dir.addEventListener('change', async e => {
  const fs = [...e.target.files]; if (!fs.length) return;
  const top = fs[0].webkitRelativePath.split('/')[0], files = new Map();
  for (const f of fs) files.set(f.webkitRelativePath.slice(top.length + 1), await bytes(f));
  run(files, top + '/').catch(fail);
});
$('aeb-trust').addEventListener('change', async e => {
  const f = e.target.files[0];
  try { trust = f ? JSON.parse(await f.text()) : null; trustName = f ? f.name : ''; } catch { trust = null; trustName = ''; out.innerHTML = '<p class="verdict bad" tabindex="-1">That trust file is not JSON.</p>'; }
});
for (const b of box.querySelectorAll('button[data-example]')) b.addEventListener('click', () => {
  test.checked = true;
  fetch('/tools/conformance/' + b.dataset.example).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status)))
    .then(a => run(new Uint8Array(a), b.dataset.example)).catch(fail);
});
const drop = $('aeb-drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) bytes(f).then(b => run(b, f.name)).catch(fail); });
ed25519Supported().then(ok => { if (!ok) $('aeb-support').hidden = false; });
box.hidden = false; $('aeb-nojs').hidden = true;
