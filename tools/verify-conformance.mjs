// Runs js/aeb/verify.js against every case in the AEB conformance suite (tools/conformance, a copy of
// conformance/ from https://github.com/Keelhold/agent-evidence-bundle at f9d5659) and checks the expected
// validity, levels and error code. Also checks that test-key bundles are refused outside test-vector mode.
// usage: node tools/verify-conformance.mjs      exit 1 on any mismatch
import {readFile, readdir, stat} from 'node:fs/promises';
import {join, relative, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {verify, ed25519Supported} from '../js/aeb/verify.js';

const root = dirname(fileURLToPath(import.meta.url)), conf = join(root, 'conformance');
const {SCHEMAS: schemas} = await import('../js/aeb/data.js');
const trust = JSON.parse(await readFile(join(conf, 'trust.json'), 'utf8'));
const cases = JSON.parse(await readFile(join(conf, 'cases.json'), 'utf8'));
if (!await ed25519Supported()) { console.error('This Node has no Ed25519 in WebCrypto'); process.exit(1); }

async function load(p) {
  if (!(await stat(p)).isDirectory()) return new Uint8Array(await readFile(p));
  const files = new Map();
  async function walk(d) { for (const e of await readdir(d, {withFileTypes: true})) {
    const f = join(d, e.name);
    if (e.isDirectory()) await walk(f); else files.set(relative(p, f).split('\\').join('/'), new Uint8Array(await readFile(f)));
  } }
  await walk(p);
  return files;
}

let bad = 0;
for (const c of cases) {
  const b = await load(join(conf, c.bundle));
  const r = await verify(b, {trust, schemas, testVectors: true, path: c.bundle});
  const codes = r.errors.map(e => e.code);
  const ok = r.valid === c.valid && r.integrity === c.integrity && r.coverage === c.coverage && (!c.error || codes.includes(c.error));
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.bundle}: ${r.valid ? `valid ${r.integrity} ${r.coverage}` : 'invalid ' + [...new Set(codes)].join(',')}` +
    (r.test_key ? ' [test key]' : '') + (ok ? '' : `  expected ${c.valid ? `valid ${c.integrity} ${c.coverage}` : 'invalid ' + c.error}`));
}
// Outside test-vector mode, a bundle signed with a published test key must be refused.
const strict = await verify(await load(join(conf, 'valid/02-signed-i2-c2.aeb')), {trust, schemas});
const refused = !strict.valid && strict.errors.some(e => e.code === 'E_TEST_KEY');
if (!refused) bad++;
console.log(`${refused ? 'ok  ' : 'FAIL'} valid/02 without test-vector mode is refused with E_TEST_KEY`);
console.log(bad ? `${bad} mismatch(es)` : `all ${cases.length + 1} checks match the reference verifier's expected results`);
process.exit(bad ? 1 : 0);
