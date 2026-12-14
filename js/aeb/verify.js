// Agent Evidence Bundle (AEB v1) verifier for the browser and Node 22+.
// A port of the reference verifier (verifier/aeb_verify.py, Apache-2.0) at
// https://github.com/Keelhold/agent-evidence-bundle commit f9d5659. Same checks, same error codes.
// Uses only Web APIs: crypto.subtle (SHA-256, Ed25519, ECDSA P-256) and DecompressionStream.
// Nothing is sent anywhere: the caller passes bytes in and gets a report back.

const NS = 'https://aeb.invictra.dev/v1/';
const MIMETYPE = 'application/vnd.aeb+zip';
const KINDS = ['agent', 'grant', 'delegation', 'action', 'approval', 'checkpoint', 'custody'];
const TYPE_KIND = Object.fromEntries(KINDS.map(k => [NS + 'record/' + k, k]));
const ROLES = new Set(['records', 'disclosures', 'attachment', 'index'].map(r => NS + 'part/' + r));
const PROTECTED_KINDS = new Set(['approval', 'checkpoint', 'custody']);
const NO_TOMBSTONE_KINDS = new Set(['approval', 'checkpoint', 'custody', 'grant', 'delegation']);
const SEAL_NAME = /^seals\/(\d{4})\.sigstore\.json$/;
const RECEIPT_NAME = /^receipts\/(\d{4})\.[a-z0-9][a-z0-9.+-]*$/;
const MAX_TOTAL_BYTES = 2 ** 30;
export const TEST_KEYS = [
  '8a88e3dd7409f195fd52db2d3cba5d72ca6709bf1d94121bf3748801b40f6f5c', // producer
  '8139770ea87d175f56a35466c34c7ecccb8d8a91b4ee37a25df60f5b8fc9b394', // redactor
  'ed4928c628d1c2c6eae90338905995612959273a5c63f93636c14614ac8737d1', // timestamp authority
  'ca93ac1705187071d67b83c7ff0efe8108e8ec4530575d7726879333dbdabe7c', // attacker
  '6e7a1cdd29b0b78fd13af4c5598feff4ef2a97166e3ca6f2e4fbfccd80505bf1', // certificate signer
  '8a875fff1eb38451577acd5afee405456568dd7c89e090863a0557bc7af49f17', // eraser
];
export const TEST_KEY_BANNER = 'TEST KEY: signed or timestamped with a published test key. This is NOT evidence.';
const OID_SIGNED_DATA = '1.2.840.113549.1.7.2', OID_TSTINFO = '1.2.840.113549.1.9.16.1.4';
const OID_MESSAGE_DIGEST = '1.2.840.113549.1.9.4', OID_SHA256 = '2.16.840.1.101.3.4.2.1';

// ---------- bytes ----------
const enc = new TextEncoder();
const utf8 = b => new TextDecoder('utf-8', {fatal: true}).decode(b);
const cat = (...xs) => { const o = new Uint8Array(xs.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of xs) { o.set(x, p); p += x.length; } return o; };
const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const fromHex = s => { if (!/^([0-9a-fA-F]{2})*$/.test(s)) throw new Error('bad hex'); return Uint8Array.from(s.match(/../g) || [], h => parseInt(h, 16)); };
const sha256 = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
const sha256hex = async b => hex(await sha256(b));
function b64decode(s, strict = false) {
  if (typeof s !== 'string') throw new TypeError('base64 value must be a string');
  if (strict && !/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('Invalid base64-encoded string');
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  if (strict && clean.length % 4 === 1) throw new Error('Invalid base64-encoded string');
  return Uint8Array.from(atob(clean + '='.repeat((4 - clean.length % 4) % 4)), c => c.charCodeAt(0));
}
const b64u = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uDecode = s => b64decode(s.replace(/-/g, '+').replace(/_/g, '/'), true);
const parseTime = s => { const m = /^(.*?)(?:\.(\d+))?Z$/.exec(s); if (!m) throw new Error('bad time'); return Date.parse(m[1] + 'Z') * 1000 + Number(((m[2] || '') + '000000').slice(0, 6)); };

// ---------- Merkle tree (RFC 9162 section 2.1) ----------
const leafHash = (typeUri, commitment) => sha256(cat(Uint8Array.of(0), enc.encode(typeUri + '\n'), commitment));
const lineLeaf = async (line, obj) => leafHash(obj && typeof obj === 'object' && !Array.isArray(obj) && typeof obj.type === 'string' ? obj.type : '', await sha256(line));
export async function merkleRoot(leaves) {
  async function mth(xs) {
    if (!xs.length) return sha256(new Uint8Array());
    if (xs.length === 1) return xs[0];
    let k = 1; while (k * 2 < xs.length) k *= 2;
    return sha256(cat(Uint8Array.of(1), await mth(xs.slice(0, k)), await mth(xs.slice(k))));
  }
  return hex(await mth(leaves));
}

// ---------- minimal DER ----------
function oidBytes(dotted) {
  const p = dotted.split('.').map(Number), out = [40 * p[0] + p[1]];
  for (let v of p.slice(2)) { const c = [v & 0x7f]; v = Math.floor(v / 128); while (v) { c.push(0x80 | (v & 0x7f)); v = Math.floor(v / 128); } out.push(...c.reverse()); }
  return Uint8Array.from(out);
}
function tlv(buf) {
  const out = []; let pos = 0;
  while (pos < buf.length) {
    const start = pos, tag = buf[pos];
    if ((tag & 0x1f) === 0x1f) throw new Error('high tag numbers not supported');
    let n = buf[pos + 1]; pos += 2;
    if (n & 0x80) { const k = n & 0x7f; if (k === 0 || k > 4) throw new Error('bad DER length'); n = 0; for (let i = 0; i < k; i++) n = n * 256 + buf[pos + i]; pos += k; }
    const end = pos + n;
    if (end > buf.length || Number.isNaN(n)) throw new Error('DER value runs past end');
    out.push([tag, buf.subarray(pos, end), buf.subarray(start, end)]); pos = end;
  }
  return out;
}
function one(buf, tag) { const it = tlv(buf); if (it.length !== 1 || it[0][0] !== tag) throw new Error('unexpected DER structure'); return it[0]; }
const need = x => { if (x === undefined) throw new Error('unexpected DER structure'); return x; };

// ---------- keys ----------
let ED25519 = null;
export async function ed25519Supported() {
  if (ED25519 === null) {
    try { await crypto.subtle.importKey('raw', fromHex(TEST_KEYS[0]), {name: 'Ed25519'}, false, ['verify']); ED25519 = true; } catch { ED25519 = false; }
  }
  return ED25519;
}
const OID_ED25519 = hex(oidBytes('1.3.101.112')), OID_EC = hex(oidBytes('1.2.840.10045.2.1'));
async function keyFromSpki(spki) { // returns {alg, key, raw?}
  const alg = tlv(one(spki, 0x30)[1])[0], oid = hex(tlv(alg[1])[0][1]);
  if (oid === OID_ED25519) {
    const raw = tlv(one(spki, 0x30)[1])[1][1].subarray(1);
    return {alg: 'Ed25519', raw: hex(raw), key: await crypto.subtle.importKey('spki', spki, {name: 'Ed25519'}, false, ['verify'])};
  }
  if (oid === OID_EC) return {alg: 'ECDSA', key: await crypto.subtle.importKey('spki', spki, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify'])};
  return {alg: 'unsupported', key: null};
}
const pemToDer = pem => b64decode(pem.replace(/-----[^-]+-----/g, ''));
function certSpki(der) { // Certificate -> tbsCertificate -> subjectPublicKeyInfo (raw DER)
  const tbs = tlv(one(der, 0x30)[1])[0][1], f = tlv(tbs), off = f[0][0] === 0xa0 ? 1 : 0;
  return need(f[off + 5])[2];
}
function ecdsaDerToRaw(sig) {
  const [r, s] = tlv(one(sig, 0x30)[1]).map(x => x[1]);
  const fix = v => { v = v[0] === 0 ? v.subarray(1) : v; const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; };
  return cat(fix(r), fix(s));
}
async function verifySig(k, sig, data) {
  try {
    if (k.alg === 'Ed25519') return await crypto.subtle.verify({name: 'Ed25519'}, k.key, sig, data);
    if (k.alg === 'ECDSA') return await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, k.key, ecdsaDerToRaw(sig), data);
  } catch { return false; }
  return false;
}

// ---------- tiny JSON Schema subset (same keywords as the reference verifier) ----------
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
const isType = (x, t) => ({object: x !== null && typeof x === 'object' && !Array.isArray(x), array: Array.isArray(x), string: typeof x === 'string', boolean: typeof x === 'boolean', null: x === null, integer: Number.isInteger(x), number: typeof x === 'number'})[t];
class Schemas {
  constructor(all) { this.all = all; }
  load(n) { const s = this.all[n]; if (!s) throw new Error('unknown schema ' + n); return s; }
  validate(inst, name) { const out = []; this.v(inst, this.load(name), name, '$', out); return out; }
  v(x, s, base, path, out) {
    if ('$ref' in s) { const [f0, frag = ''] = s.$ref.split('#'); const f = f0 || base; let t = this.load(f); for (const p of frag.replace(/^\/+|\/+$/g, '') ? frag.replace(/^\/+|\/+$/g, '').split('/') : []) t = t[p]; this.v(x, t, f, path, out); }
    for (const sub of s.allOf || []) this.v(x, sub, base, path, out);
    if ('const' in s && canon(x) !== canon(s.const)) out.push(`${path}: must be ${JSON.stringify(s.const)}`);
    if ('enum' in s && !s.enum.some(e => canon(e) === canon(x))) out.push(`${path}: must be one of ${JSON.stringify(s.enum)}`);
    if ('type' in s && !(Array.isArray(s.type) ? s.type : [s.type]).some(t => isType(x, t))) { out.push(`${path}: expected ${s.type}`); return; }
    if (typeof x === 'string') {
      if ('pattern' in s && !new RegExp(s.pattern, 'u').test(x)) out.push(`${path}: does not match ${s.pattern}`);
      if ([...x].length < (s.minLength || 0)) out.push(`${path}: too short`);
    }
    if (Array.isArray(x)) {
      if (x.length < (s.minItems || 0)) out.push(`${path}: needs at least ${s.minItems} items`);
      if (s.uniqueItems && new Set(x.map(canon)).size !== x.length) out.push(`${path}: items must be unique`);
      if ('items' in s) x.forEach((v, i) => this.v(v, s.items, base, `${path}[${i}]`, out));
    }
    if (isType(x, 'object')) {
      for (const k of s.required || []) if (!(k in x)) out.push(`${path}: missing member '${k}'`);
      const props = s.properties || {}, extra = 'additionalProperties' in s ? s.additionalProperties : true;
      for (const [k, v] of Object.entries(x)) {
        if (Object.hasOwn(props, k)) this.v(v, props[k], base, `${path}.${k}`, out);
        else if (extra === false) out.push(`${path}: unexpected member '${k}'`);
        else if (extra && typeof extra === 'object') this.v(v, extra, base, `${path}.${k}`, out);
      }
    }
    if (typeof x === 'number' && 'minimum' in s && x < s.minimum) out.push(`${path}: below minimum ${s.minimum}`);
  }
}

// ---------- container ----------
const badPath = n => n.startsWith('/') || n.includes('\\') || /[\x00-\x1f]/.test(n) || n.split('/').some(s => s === '' || s === '.' || s === '..');
async function inflateRaw(data) {
  const ds = new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer());
}
// shortcut: no ZIP64 support, so bundles over 4 GiB are reported as unreadable; the reference verifier's own limit is 1 GiB.
async function readZip(buf, rep) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) { rep.err('E_ZIP', 'not a readable ZIP file: no end of central directory'); return null; }
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const infos = [];
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) { rep.err('E_ZIP', 'not a readable ZIP file: bad central directory'); return null; }
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), commentLen = dv.getUint16(p + 32, true);
    const name = new TextDecoder(dv.getUint16(p + 8, true) & 0x800 ? 'utf-8' : 'latin1').decode(buf.subarray(p + 46, p + 46 + nlen));
    infos.push({name, flags: dv.getUint16(p + 8, true), method: dv.getUint16(p + 10, true), csize: dv.getUint32(p + 20, true),
      size: dv.getUint32(p + 24, true), ext: dv.getUint32(p + 38, true), off: dv.getUint32(p + 42, true)});
    p += 46 + nlen + xlen + commentLen;
  }
  if (infos.reduce((n, i) => n + i.size, 0) > MAX_TOTAL_BYTES) { rep.err('E_ZIP', 'uncompressed size exceeds verifier limit'); return null; }
  if (!infos.length || infos[0].name !== 'mimetype' || infos[0].method !== 0) rep.err('E_MIMETYPE', "first ZIP entry must be an uncompressed 'mimetype'");
  const files = new Map();
  for (const i of infos) {
    const n = i.name;
    if (i.flags & 1) { rep.err('E_ZIP', `encrypted entry not allowed: ${n}`); continue; }
    if (i.method !== 0 && i.method !== 8) { rep.err('E_ZIP', `compression method ${i.method} not allowed: ${n}`); continue; }
    if (((i.ext >>> 16) & 0o170000) === 0o120000) { rep.err('E_PATH', `symbolic link not allowed: ${n}`); continue; }
    if (n.endsWith('/') && !badPath(n.slice(0, -1))) continue;
    if (badPath(n)) { rep.err('E_PATH', `unsafe path: '${n}'`); continue; }
    if (files.has(n)) { rep.err('E_ZIP', `duplicate entry: ${n}`); continue; }
    try {
      if (dv.getUint32(i.off, true) !== 0x04034b50) throw new Error('bad local header');
      const start = i.off + 30 + dv.getUint16(i.off + 26, true) + dv.getUint16(i.off + 28, true);
      const raw = buf.subarray(start, start + i.csize);
      const data = i.method === 0 ? raw.slice() : await inflateRaw(raw);
      if (data.length !== i.size) throw new Error('size mismatch');
      files.set(n, data);
    } catch (e) { rep.err('E_ZIP', `cannot read ${n}: ${e.message}`); }
  }
  return files;
}

function splitLines(data, where, rep) {
  if (!data.length) return [];
  const lines = []; let s = 0;
  for (let i = 0; i < data.length; i++) if (data[i] === 10) { lines.push(data.subarray(s, i)); s = i + 1; }
  if (s < data.length) { lines.push(data.subarray(s)); rep.err('E_RECORD', `${where}: last line must end with LF`); }
  lines.forEach((l, n) => { if (!l.length || l.includes(13)) rep.err('E_RECORD', `${where}:${n + 1}: empty line or CR`); });
  return lines;
}
const parseJSON = b => { try { return {ok: true, v: JSON.parse(utf8(b))}; } catch { return {ok: false}; } };
const scopeCovers = (scopes, kind) => scopes.some(s => s === '*' || s === kind || (s.endsWith('.*') && kind.startsWith(s.slice(0, -1))));
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

// ---------- main ----------
/** bundle: Uint8Array (a .aeb ZIP) or Map<path, Uint8Array> (an unzipped directory).
 *  trust: {production:{keys,certificates,tsa_certificates}, test:{...}}; schemas: {name: schema}. */
export async function verify(bundle, {trust = {}, schemas, testVectors = false, path = ''} = {}) {
  const sections = [trust.production || {}].concat(testVectors ? [trust.test || {}] : []);
  const tr = {keys: {}, certificates: [], tsa_certificates: []};
  for (const s of sections) { Object.assign(tr.keys, s.keys || {}); tr.certificates.push(...(s.certificates || [])); tr.tsa_certificates.push(...(s.tsa_certificates || [])); }
  const rep = {path, errors: [], warnings: [], timestamps: [], gaps: {}, erasures: [], test_key: false, transparency: 'absent', signatures_checked: await ed25519Supported(),
    err(code, detail) { this.errors.push({code, detail}); }, warn(d) { this.warnings.push(d); }};
  const sch = new Schemas(schemas);
  let files;
  if (bundle instanceof Map) {
    files = bundle;
    if (!files.has('mimetype')) rep.err('E_MIMETYPE', "missing 'mimetype' file");
    for (const n of files.keys()) if (badPath(n)) rep.err('E_PATH', `unsafe path: '${n}'`);
  } else files = await readZip(bundle, rep);
  if (files === null) return finish(rep, null, null, {});
  if (files.has('mimetype') && !eq(files.get('mimetype'), enc.encode(MIMETYPE))) rep.err('E_MIMETYPE', 'mimetype content must be exactly application/vnd.aeb+zip');
  const mbytes = files.get('manifest.json');
  if (!mbytes) { rep.err('E_MANIFEST', 'missing manifest.json'); return finish(rep, null, null, {}); }
  const mj = parseJSON(mbytes);
  if (!mj.ok) { rep.err('E_MANIFEST', 'manifest.json is not JSON'); return finish(rep, null, null, {}); }
  const m = mj.v;
  if (!isObj(m) || !/^1\.\d+$/.test(String(m.aeb ?? ''))) { rep.err('E_VERSION', `unsupported AEB version ${JSON.stringify(isObj(m) ? m.aeb : null)}`); return finish(rep, null, null, {}); }
  let errs = sch.validate(m, 'manifest.schema.json');
  for (const e of errs) rep.err('E_MANIFEST', e);
  if (errs.length) return finish(rep, null, null, {});
  const claims = m.claims || {};

  const listed = new Set(), knownParts = [];
  for (const p of m.parts) {
    const pp = p.path;
    if (listed.has(pp)) { rep.err('E_MANIFEST', `part listed twice: ${pp}`); continue; }
    listed.add(pp);
    if (badPath(pp) || pp === 'mimetype' || pp === 'manifest.json' || pp.startsWith('seals/') || pp.startsWith('receipts/')) { rep.err('E_PATH', `part path not allowed: '${pp}'`); continue; }
    const data = files.get(pp);
    if (!ROLES.has(p.role)) { if (p.critical) rep.err('E_CRITICAL_PART', `unknown critical part role ${p.role} at ${pp}`); else rep.warn(`ignored unknown ancillary part ${pp} (${p.role})`); }
    if (!data) { if (p.critical) rep.err('E_PART_MISSING', `listed part missing: ${pp}`); else rep.warn(`listed ancillary part missing: ${pp}`); continue; }
    if (await sha256hex(data) !== p.digest.sha256 || data.length !== p.size) { rep.err('E_PART_DIGEST', `digest or size mismatch: ${pp}`); continue; }
    if (ROLES.has(p.role)) knownParts.push([p, data]);
  }
  for (const n of files.keys()) if (!listed.has(n) && n !== 'mimetype' && n !== 'manifest.json' && !SEAL_NAME.test(n) && !RECEIPT_NAME.test(n)) rep.err('E_UNLISTED', `file not listed in manifest: ${n}`);

  const leaves = [], records = [], tombstones = [];
  for (const [p, data] of knownParts) {
    if (p.role !== NS + 'part/records') continue;
    const lines = splitLines(data, p.path, rep);
    for (let n = 0; n < lines.length; n++) {
      const line = lines[n], where = `${p.path}:${n + 1}`, j = parseJSON(line), obj = j.ok ? j.v : null;
      if (isObj(obj) && 'tombstone' in obj) {
        const tsErrs = sch.validate(obj, 'tombstone.schema.json');
        for (const e of tsErrs) rep.err('E_TOMBSTONE', `${where}: ${e}`);
        if (tsErrs.length) { leaves.push(await lineLeaf(line, obj)); continue; }
        const ts = obj.tombstone;
        leaves.push(await leafHash(ts.type, fromHex(ts.commitment)));
        tombstones.push([leaves.length - 1, ts, where]); continue;
      }
      leaves.push(await lineLeaf(line, obj));
      if (!j.ok) rep.err('E_RECORD', `${where}: not a UTF-8 JSON value`);
      else if (!isObj(obj)) rep.err('E_RECORD', `${where}: record must be a JSON object`);
      else records.push([leaves.length - 1, obj, where]);
    }
  }
  if (m.merkle.leaf_count !== leaves.length || m.merkle.root !== await merkleRoot(leaves)) rep.err('E_MERKLE', `Merkle root or leaf count does not match the ${leaves.length} record lines`);

  const byId = new Map(), known = [];
  for (const [idx, r, where] of records) {
    if (r.crit && (!Array.isArray(r.crit) || r.crit.length)) rep.err('E_CRITICAL_RECORD', `${where}: unsupported critical extensions ${JSON.stringify(r.crit)}`);
    const kind = TYPE_KIND[r.type];
    if (!kind) { if (r.critical === true) rep.err('E_CRITICAL_RECORD', `${where}: unknown critical record type ${JSON.stringify(r.type)}`); else rep.warn(`${where}: ignored unknown record type ${JSON.stringify(r.type)}`); continue; }
    for (const e of sch.validate(r, `${kind}.schema.json`)) rep.err('E_RECORD', `${where}: ${e}`);
    if (byId.has(r.id)) rep.err('E_DUP_ID', `${where}: duplicate record id ${r.id}`);
    byId.set(r.id, [kind, r]); known.push([idx, kind, r]);
  }
  await checkDisclosures(knownParts, known, sch, rep);
  checkTombstones(tombstones, byId, rep);
  checkEvidenceRefs(known, knownParts, rep);
  for (const [idx, kind, r] of known) {
    if (kind !== 'checkpoint') continue;
    const n = r.leaf_count;
    if (!Number.isInteger(n) || n > idx || await merkleRoot(leaves.slice(0, n)) !== r.merkle_root) rep.err('E_CHECKPOINT', `checkpoint ${r.id} does not match the preceding records`);
  }
  if (!known.some(([, k, r]) => k === 'custody' && r.event === 'created')) rep.err('E_CUSTODY_MISSING', "no custody record with event 'created'");

  const integrity = await checkSeals(files, m, mbytes, leaves, tr, sch, rep);
  if (tombstones.length && ![...files.keys()].some(n => SEAL_NAME.test(n))) rep.err('E_TOMBSTONE', 'a bundle with erased records must be sealed after the erasure');
  if (rep.test_key && !testVectors) rep.err('E_TEST_KEY', TEST_KEY_BANNER + ' Turn on test-vector mode to check it as a test vector.');
  else if (rep.test_key) rep.warn(TEST_KEY_BANNER);
  const coverage = rep.errors.length ? null : computeCoverage(known, byId, rep);
  if (!rep.errors.length) for (const want of [claims.integrity, claims.coverage]) checkLevel(want, integrity, coverage, 'E_CLAIM', 'claimed', rep);
  return finish(rep, integrity, coverage, claims);
}

function checkTombstones(tombstones, byId, rep) {
  for (const [, ts, where] of tombstones) {
    const kind = TYPE_KIND[ts.type];
    if (NO_TOMBSTONE_KINDS.has(kind)) { rep.err('E_PROTECTED', `${where}: ${kind} records can never be erased`); continue; }
    const [k, c] = byId.get(ts.erasure) || [];
    if (k !== 'custody' || c.event !== 'erased' || !(c.erased || []).includes(ts.commitment)) { rep.err('E_TOMBSTONE', `${where}: no custody record ${ts.erasure} with event 'erased' lists this commitment`); continue; }
    if (!c.legal_basis || !c.request_id) { rep.err('E_TOMBSTONE', `${where}: erasure custody record must give legal_basis and request_id`); continue; }
    rep.erasures.push({type: ts.type, commitment: ts.commitment, by: c.actor.id, time: c.time, legal_basis: c.legal_basis, request_id: c.request_id});
  }
}

function checkEvidenceRefs(known, knownParts, rep) {
  const att = new Map(knownParts.filter(([p]) => p.role === NS + 'part/attachment').map(([p, d]) => [p.digest.sha256, d]));
  for (const [, kind, r] of known) for (const ref of kind === 'action' ? r.evidence || [] : []) {
    const data = att.get(ref.digest.sha256);
    if (!data) { rep.err('E_EVIDENCE_REF', `action ${r.id}: evidence ${ref.digest.sha256.slice(0, 12)}... is not an attachment`); continue; }
    if ('predicate_type' in ref) {
      let ok;
      try { const env = JSON.parse(utf8(data)); ok = JSON.parse(utf8(b64decode(env.payload))).predicateType === ref.predicate_type; } catch { ok = false; }
      if (!ok) rep.err('E_EVIDENCE_REF', `action ${r.id}: evidence is not a DSSE in-toto envelope with predicate ${ref.predicate_type}`);
    }
  }
}

async function checkDisclosures(knownParts, known, sch, rep) {
  const owner = new Map();
  for (const [, kind, r] of known) {
    const sd = r._sd || [];
    if (sd.length && PROTECTED_KINDS.has(kind)) rep.err('E_PROTECTED', `${kind} record ${r.id} must not hide fields (_sd)`);
    for (const d of sd) { if (owner.has(d)) rep.err('E_DISCLOSURE', `_sd digest used twice: ${d}`); owner.set(d, [kind, r]); }
  }
  const disclosed = new Set();
  for (const [p, data] of knownParts) {
    if (p.role !== NS + 'part/disclosures') continue;
    const lines = splitLines(data, p.path, rep);
    for (let n = 0; n < lines.length; n++) {
      const where = `${p.path}:${n + 1}`, j = parseJSON(lines[n]);
      if (!j.ok) { rep.err('E_DISCLOSURE', `${where}: not JSON`); continue; }
      const obj = j.v, errs = sch.validate(obj, 'disclosure.schema.json');
      for (const e of errs) rep.err('E_DISCLOSURE', `${where}: ${e}`);
      if (errs.length) continue;
      const dg = b64u(await sha256(enc.encode(obj.disclosure)));
      const [kind, r] = owner.get(dg) || [];
      if (!r || r.id !== obj.record) { rep.err('E_DISCLOSURE', `${where}: disclosure does not match any _sd digest of record ${obj.record}`); continue; }
      if (disclosed.has(dg)) { rep.err('E_DISCLOSURE', `${where}: disclosure repeated`); continue; }
      let name, ok;
      try { const a = JSON.parse(utf8(b64uDecode(obj.disclosure))); ok = Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length >= 22 && typeof a[1] === 'string'; name = a[1]; } catch { ok = false; }
      if (!ok) { rep.err('E_DISCLOSURE', `${where}: disclosure must be [salt (>= 128 bits), name, value]`); continue; }
      const fixed = new Set([...(sch.load(`${kind}.schema.json`).required || []), ...sch.load('common.schema.json').$defs.record.required]);
      if (fixed.has(name) || name in r || ['_sd', 'crit', 'ext'].includes(name)) rep.err('E_PROTECTED', `${where}: field '${name}' of ${kind} records cannot be selectively disclosed`);
      disclosed.add(dg);
    }
  }
  const logged = new Set();
  for (const [, kind, r] of known) if (kind === 'custody' && r.event === 'redacted') for (const x of r.redacted || []) logged.add(x);
  for (const [dg, [kind, r]] of owner) if (!disclosed.has(dg) && !logged.has(dg)) rep.err('E_REDACTION_UNLOGGED', `field of ${kind} record ${r.id} is withheld but no custody record logs it`);
}

function computeCoverage(known, byId, rep) {
  const get = (id, kind) => { const v = byId.get(id); return v && v[0] === kind ? v[1] : null; };
  const actions = known.filter(x => x[1] === 'action').map(x => x[2]), delegations = known.filter(x => x[1] === 'delegation').map(x => x[2]);
  const approvals = new Set(known.filter(x => x[1] === 'approval').map(x => x[2].action));
  const gaps = {1: [], 2: [], 3: []};
  if (!actions.length) gaps[1].push('no action records');
  for (const a of actions) {
    if (!get(a.agent, 'agent')) gaps[1].push(`action ${a.id}: agent record missing`);
    const g = get(a.grant, 'grant');
    if (!g) gaps[2].push(`action ${a.id}: no grant record`);
    else if (!authorized(a, g, delegations)) gaps[2].push(`action ${a.id}: not within grant ${g.id} (scope, time or agent)`);
    if (a.approval_required && !approvals.has(a.id)) gaps[2].push(`action ${a.id}: requires approval but none is recorded`);
    if (!('input_digest' in a) || !('output_digest' in a)) gaps[3].push(`action ${a.id}: input or output digest missing`);
  }
  if (!known.some(x => x[1] === 'checkpoint')) gaps[3].push('no checkpoint record');
  for (const d of delegations) { const g = get(d.grant, 'grant'); if (!g || !d.scope.every(s => scopeCovers(g.scope, s))) gaps[3].push(`delegation ${d.id}: scope not within its grant`); }
  rep.gaps = Object.fromEntries(Object.entries(gaps).filter(([, v]) => v.length).map(([k, v]) => ['C' + k, v]));
  let level = 0;
  for (const c of [1, 2, 3]) { if (gaps[c].length) break; level = c; }
  return 'C' + level;
}
function authorized(a, g, delegations) {
  if (!scopeCovers(g.scope, a.kind)) return false;
  const t = parseTime(a.time);
  if (('not_before' in g && t < parseTime(g.not_before)) || ('expires' in g && t >= parseTime(g.expires))) return false;
  const agents = new Set([g.agent]); let grew = true;
  while (grew) { grew = false; for (const d of delegations) if (d.grant === g.id && agents.has(d.from) && !agents.has(d.to) && scopeCovers(d.scope, a.kind)) { agents.add(d.to); grew = true; } }
  return agents.has(a.agent);
}

// ---------- seals: DSSE + in-toto in a Sigstore bundle v0.3, RFC 3161 ----------
async function checkSeals(files, m, mbytes, leaves, trust, sch, rep) {
  const names = [...files.keys()].filter(n => SEAL_NAME.test(n)).sort();
  if (!names.length) return 'I1';
  if (names.some((n, i) => n !== `seals/${String(i).padStart(4, '0')}.sigstore.json`)) { rep.err('E_SEAL', 'seal files must be numbered 0000, 0001, ... without gaps'); return null; }
  let allSigned = true, timestamped = false, prev = null;
  for (let i = 0; i < names.length; i++) {
    const n = names[i], raw = files.get(n);
    let b, payload, st, errs;
    try {
      b = JSON.parse(utf8(raw)); errs = sch.validate(b, 'sigstore-bundle.schema.json');
      payload = errs.length ? new Uint8Array() : b64decode(b.dsseEnvelope.payload, true);
      st = errs.length ? null : JSON.parse(utf8(payload));
      if (st !== null) errs = errs.concat(sch.validate(st, 'seal-statement.schema.json'));
    } catch (e) { errs = [e.message]; }
    if (errs.length) { for (const e of errs) rep.err('E_SEAL', `${n}: ${e}`); return null; }
    const pr = st.predicate;
    if (pr.bundle_id !== m.bundle_id || pr.sequence !== i || pr.previous !== prev) rep.err('E_SEAL', `${n}: bundle id, sequence or previous-seal link is wrong`);
    if (pr.leaf_count > leaves.length || await merkleRoot(leaves.slice(0, pr.leaf_count)) !== pr.merkle_root) rep.err('E_SEAL', `${n}: sealed Merkle root does not match the first ${pr.leaf_count} records`);
    if (i === names.length - 1) {
      const subj = Object.fromEntries(st.subject.map(s => [s.name, s.digest.sha256]));
      if (pr.leaf_count !== leaves.length) rep.err('E_SEAL', `${n}: last seal does not cover all records`);
      if (subj['manifest.json'] !== await sha256hex(mbytes)) rep.err('E_SEAL', `${n}: last seal does not cover this manifest.json`);
    }
    const sig = await verifyDsse(b, payload, trust, rep, n);
    allSigned = allSigned && sig !== null;
    if (i === names.length - 1 && sig !== null) timestamped = await checkTimestamps(b, sig, trust, rep, n);
    prev = await sha256hex(raw);
  }
  for (const r of [...files.keys()].filter(n => RECEIPT_NAME.test(n)).sort()) {
    const num = Number(RECEIPT_NAME.exec(r)[1]);
    if (num >= names.length) rep.err('E_RECEIPT', `${r}: no seal ${String(num).padStart(4, '0')} for this receipt`);
    else if (num === names.length - 1) { rep.transparency = 'unverified'; rep.warn(`${r}: transparency receipt present but its format is provisional; I3 unverified`); }
  }
  if (rep.errors.length) return null;
  return allSigned && timestamped ? 'I2' : 'I1';
}

async function verifyDsse(b, payload, trust, rep, n) {
  const vm = b.verificationMaterial, env = b.dsseEnvelope, pt = enc.encode(env.payloadType);
  const pae = cat(enc.encode(`DSSEv1 ${pt.length} `), pt, enc.encode(` ${payload.length} `), payload);
  if (!rep.signatures_checked) { rep.warn(`${n}: this browser cannot check Ed25519 signatures, so the seal was not checked`); return null; }
  for (const s of env.signatures) for (const k of TEST_KEYS) {
    const key = await crypto.subtle.importKey('raw', fromHex(k), {name: 'Ed25519'}, false, ['verify']);
    if (await verifySig({alg: 'Ed25519', key}, b64decode(s.sig), pae)) rep.test_key = true;
  }
  let key;
  if ('publicKey' in vm) {
    const pem = (trust.keys || {})[vm.publicKey.hint];
    if (!pem) { rep.warn(`${n}: key '${vm.publicKey.hint}' is not in the trust file; signature not checked`); return null; }
    key = await keyFromSpki(pemToDer(pem));
  } else if ('certificate' in vm) {
    const der = b64decode(vm.certificate.rawBytes);
    if (!(trust.certificates || []).includes(await sha256hex(der))) { rep.warn(`${n}: signing certificate is not pinned in the trust file; signature not checked`); return null; }
    key = await keyFromSpki(certSpki(der));
  } else { rep.err('E_SEAL', `${n}: no publicKey or certificate in verificationMaterial`); return null; }
  for (const s of env.signatures) { const sig = b64decode(s.sig); if (await verifySig(key, sig, pae)) return sig; }
  rep.err('E_SIGNATURE', `${n}: no DSSE signature verifies with the trusted key`);
  return null;
}

async function checkTimestamps(b, sig, trust, rep, n) {
  const tss = ((b.verificationMaterial.timestampVerificationData || {}).rfc3161Timestamps) || [];
  if (!tss.length) { rep.warn(`${n}: no RFC 3161 timestamp, so I2 is not reached`); return false; }
  let good = false;
  for (const t of tss) {
    let r;
    try { r = await checkRfc3161(b64decode(t.signedTimestamp), sig, trust); } catch (e) { rep.err('E_TIMESTAMP', `${n}: ${e.message}`); continue; }
    rep.test_key = rep.test_key || r.isTest;
    rep.timestamps.push(r.gen);
    if (r.trusted) good = true; else rep.warn(`${n}: timestamp authority certificate is not in the trust file`);
  }
  return good;
}

async function checkRfc3161(tok, sig, trust) {
  const ci = tlv(one(tok, 0x30)[1]);
  if (ci[0][0] !== 0x06 || !eq(ci[0][1], oidBytes(OID_SIGNED_DATA)) || need(ci[1])[0] !== 0xa0) throw new Error('timestamp is not CMS SignedData');
  const sd = tlv(one(ci[1][1], 0x30)[1]);
  const encap = tlv(need(sd[2])[1]);
  if (!eq(encap[0][1], oidBytes(OID_TSTINFO))) throw new Error('timestamp content is not TSTInfo');
  const tstDer = one(need(encap[1])[1], 0x04)[1];
  const certs = sd.slice(3, -1).find(x => x[0] === 0xa0); if (!certs) throw new Error('timestamp has no certificate');
  const certDer = tlv(certs[1])[0][2];
  const si = tlv(one(sd[sd.length - 1][1], 0x30)[1]);
  const attrs = si.find(x => x[0] === 0xa0); if (!attrs) throw new Error('timestamp has no signed attributes');
  const signature = si.filter(x => x[0] === 0x04).pop()[1];
  let md = null;
  for (const attr of tlv(attrs[1])) { const a = tlv(attr[1]); if (eq(a[0][1], oidBytes(OID_MESSAGE_DIGEST))) md = one(a[1][1], 0x04)[1]; }
  if (!md || !eq(md, await sha256(tstDer))) throw new Error('timestamp messageDigest does not match TSTInfo');
  const tst = tlv(one(tstDer, 0x30)[1]), mi = tlv(need(tst[2])[1]);
  if (!eq(tlv(mi[0][1])[0][1], oidBytes(OID_SHA256)) || !eq(mi[1][1], await sha256(sig))) throw new Error('timestamp does not cover the seal signature');
  const key = await keyFromSpki(certSpki(certDer));
  if (!await verifySig(key, signature, cat(Uint8Array.of(0x31), attrs[2].subarray(1)))) throw new Error('timestamp authority signature does not verify');
  return {trusted: (trust.tsa_certificates || []).includes(await sha256hex(certDer)), gen: new TextDecoder('ascii').decode(need(tst[4])[1]),
    isTest: key.alg === 'Ed25519' && TEST_KEYS.includes(key.raw)};
}

function checkLevel(want, integrity, coverage, code, verb, rep) {
  if (!want) return;
  const have = want[0] === 'I' ? integrity : coverage;
  if (have == null || Number(have[1]) >= Number(want[1])) return;
  if (want === 'I3' && have === 'I2' && rep.transparency === 'unverified' && code === 'E_CLAIM') { rep.warn('I3 claimed: receipt present but unverified, so I2 is reported'); return; }
  rep.err(code, `${want} ${verb} but only ${have} reached` + (want === 'I3' && rep.transparency === 'unverified' ? ' (transparency receipt unverified)' : ''));
}

function finish(rep, integrity, coverage, claims) {
  const valid = !rep.errors.length;
  return {bundle: rep.path, valid, integrity: valid ? integrity : null, coverage: valid ? coverage : null, claims,
    coverage_gaps: valid ? rep.gaps : {}, transparency: rep.transparency, erasures: valid ? rep.erasures : [], test_key: rep.test_key,
    signatures_checked: rep.signatures_checked, timestamps: rep.timestamps, errors: rep.errors, warnings: rep.warnings};
}
