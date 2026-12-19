"""Loads every page in a real browser engine, on phones, a tablet and a desktop, with the page's own CSP enforced.

Run from the site root:  python .github/browser_check.py chromium|firefox|webkit [--shots DIR --name SITE]

Fails when, on any page and any device:
  - the page logs an error, throws, or the CSP refuses something it loads;
  - a request fails or answers 4xx/5xx, or a same-site link on the page answers 4xx/5xx;
  - the page scrolls sideways;
  - axe-core (pinned by checksum) finds an accessibility violation, touch-target size included;
  - a tap target is under 44x44 (links inside a sentence excepted), or on a phone something straddles the screen edge;
  - a figure outside code shows a slashed or dotted zero; a page has two disclosure styles;
  - at 1440 px a column stands empty beside its neighbor for more than DEAD px.
The last five are the faults the court kept finding by eye (company/builders/site-builder.md); test_browser_check.py plants each one.
With --shots it also saves the top screen and the full page at 390 and 1280 px as SITE-ENGINE-WIDTH-hero/full.png.
"""
import base64, functools, hashlib, http.server, io, os, sys, tarfile, threading, urllib.request
from playwright.sync_api import sync_playwright

AXE_URL = "https://registry.npmjs.org/axe-core/-/axe-core-4.14.1.tgz"
AXE_SHA512 = "FHfa+lmNjQZfJz1q8wKqIDwC6DExcHt/pkjNQb09a3NPjCKg2rhu5qb2S4r76ASyFNNtuFooJpZe37OgudVGtQ=="
ROOT = os.getcwd()
# Firefox has no phone emulation in Playwright, so it gets a phone-sized window; Chromium plays a Pixel, WebKit an iPhone.
DEVICES = {
    "chromium": [("pixel-390", "Pixel 7"), ("iphone-390", "iPhone 13"), ("tablet-820", None), ("desktop-1280", None)],
    "webkit": [("iphone-390", "iPhone 13"), ("pixel-390", "Pixel 7"), ("tablet-820", None), ("desktop-1280", None)],
    "firefox": [("phone-390", None), ("tablet-820", None), ("desktop-1280", None)],
}
SIZE = {"390": (390, 844), "820": (820, 1180), "1280": (1280, 900)}
WATCH = """addEventListener('securitypolicyviolation', e => (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI));"""
# a reader-paced scroll: at 50 ms a step WebKit skipped scroll reveals and left half the page at opacity 0
SETTLE = "async()=>{for(let y=0;y<document.body.scrollHeight;y+=300){scrollTo(0,y);await new Promise(r=>setTimeout(r,110))}scrollTo(0,0);await new Promise(r=>setTimeout(r,1500))}"
LINKS = "()=>[...new Set([...document.querySelectorAll('a[href]')].map(a=>new URL(a.href,location.href)).filter(u=>u.origin===location.origin).map(u=>u.pathname))]"
# The faults the court kept re-finding by eye (company/builders/site-builder.md), measured instead.
COMMON = r"""
const vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect();
  return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 1 && r.height > 1 && !e.closest('details:not([open]) > :not(summary)'); };
const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '')
  + ' "' + (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30) + '"';
const few = (what, xs) => xs.length ? [`${what} x${xs.length}: ${xs.slice(0, 3).join('; ')}`] : [];
"""
MECH = "async () => {" + COMMON + r"""
const out = [], W = document.documentElement.clientWidth;   // the layout width: on an emulated phone innerWidth grows to fit whatever overflows
// 1. every target at least 44 x 44; a link or button inside a real sentence is exempt (WCAG 2.5.8), a radio or checkbox is measured by its label
const prose = e => { const b = /^(A|BUTTON)$/.test(e.tagName) && e.parentElement.closest('p,li,td,dd,figcaption,blockquote');
  return !!b && b.textContent.replace(e.textContent, '').trim().length >= 40; };
const small = [];
for (const e of document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,label,[role=button],[tabindex]:not([tabindex="-1"])')) {
  const box = e.matches('input[type=radio],input[type=checkbox]') && e.labels && e.labels.length;
  if (box || (e.tagName === 'LABEL' && !(e.control && e.control.matches('[type=radio],[type=checkbox]'))) || !vis(e) || prose(e)) continue;
  const r = e.getBoundingClientRect();
  if (r.right <= 0 || r.bottom <= -scrollY) continue;   // parked off screen until focused, like a skip link
  if (r.width < 43.5 || r.height < 43.5) small.push(`${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
}
out.push(...few('tap target under 44x44', small));
// 2. on a phone, nothing straddles the screen edge unless a scroller holds it (the body hiding overflow hides the fault, not fixes it)
if (W < 600) {
  const edge = [];
  for (const e of document.body.querySelectorAll('*')) {
    if (!vis(e) || edge.some(x => x.contains(e))) continue;
    const r = e.getBoundingClientRect();
    if (!((r.left < W && r.right > W + 1) || (r.left < -1 && r.right > 0))) continue;
    let p = e.parentElement, held = false;
    for (; p && p !== document.body; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) { held = true; break; }
    if (!held) edge.push(e);
  }
  out.push(...few(`sticks out past the ${W}px screen`, edge.map(e => { const r = e.getBoundingClientRect(); return `${name(e)} ${Math.round(r.left)}..${Math.round(r.right)}`; })));
}
// a self-hosted face that failed (404, CSP) would let the zero check draw the fallback; only the local() Georgia stand-in may fail
await document.fonts.ready;
out.push(...few('font failed to load', [...document.fonts].filter(f => f.status === 'error' && !/fallback/i.test(f.family)).map(f => `${f.family} ${f.style} ${f.weight}`)));
// 3. no slashed or dotted zero outside code, kbd, samp and .mono (D-0082: the mono face keeps its slashed zero for code, fingerprints and ids; nothing else is exempt): the zero is drawn and its strokes and counters counted (a plain 0 is 1 and 1)
const shape = {};
const zero = async f => { if (f in shape) return shape[f];
  await document.fonts.load(f, '0').catch(() => {});   // a local() face the runner lacks (Georgia on Linux) rejects; draw with what loaded
  const c = document.createElement('canvas'), N = 320; c.width = c.height = N;   // big, and outlined, so a Bodoni hairline stays one stroke
  const x = c.getContext('2d', {willReadFrequently: true});
  x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.fillStyle = x.strokeStyle = '#000'; x.lineWidth = 3; x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('0', N / 2, N / 2); x.strokeText('0', N / 2, N / 2);
  const d = x.getImageData(0, 0, N, N).data, ink = new Uint8Array(N * N), seen = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) ink[i] = d[i * 4] < 224 ? 1 : 0;
  let strokes = 0, counters = 0;
  for (let i = 0; i < N * N; i++) if (!seen[i]) {
    const v = ink[i], st = [i]; let open = false; seen[i] = 1;
    while (st.length) { const j = st.pop(), jx = j % N, jy = (j / N) | 0;
      if (!jx || !jy || jx === N - 1 || jy === N - 1) open = true;
      for (const k of [jx ? j - 1 : -1, jx < N - 1 ? j + 1 : -1, j - N, j + N]) if (k >= 0 && k < N * N && !seen[k] && ink[k] === v) { seen[k] = 1; st.push(k); } }
    if (v) strokes++; else if (!open) counters++;
  }
  return shape[f] = strokes === 1 && counters === 1 ? '' : `${strokes} stroke(s), ${counters} counter(s)`; };
const runs = {}, walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walk.nextNode()) { const t = walk.currentNode, e = t.parentElement;
  if (!/0/.test(t.data) || !e || e.closest('code,kbd,samp,.mono,script,style,template') || !vis(e)) continue;
  const s = getComputedStyle(e), on = /"zero"(?! 0| off)/.test(s.fontFeatureSettings) || s.fontVariantNumeric.includes('slashed-zero');
  const f = `${s.fontStyle} ${s.fontWeight} 200px ${s.fontFamily}` + (on ? ' (zero feature on)' : '');
  (runs[f] = runs[f] || []).push(t.data.trim().replace(/\s+/g, ' ').slice(0, 24)); }
for (const [f, xs] of Object.entries(runs)) { const k = f.endsWith('(zero feature on)') ? 'zero feature on' : await zero(f);
  if (k) out.push(`slashed or dotted zero (${k}) in ${f.replace(' 200px', '').replace(' (zero feature on)', '')} x${xs.length}: "${xs[0]}"`); }
// 4. one disclosure style per page, read with every disclosure closed so an open one does not count as a second style
const looks = {};
for (const d of document.querySelectorAll('details')) { const s = d.querySelector(':scope > summary'); if (!s) continue;
  const was = d.open; d.open = false;
  const c = getComputedStyle(s), b = getComputedStyle(s, '::before'), a = getComputedStyle(s, '::after');
  const k = [c.display === 'list-item' ? 'native marker ' + c.listStyleType : 'no native marker', 'before ' + b.content + ' ' + b.backgroundImage.slice(0, 40), 'after ' + a.content + ' ' + a.backgroundImage.slice(0, 40)].join(', ');
  d.open = was; (looks[k] = looks[k] || []).push(name(s)); }
if (Object.keys(looks).length > 1) out.push(`${Object.keys(looks).length} disclosure styles: ` + Object.entries(looks).map(([k, xs]) => `${xs[0]} (${k})`).join(' vs '));
return out; }"""
# Published byte for byte with its SHA-256 in claims.json, so it cannot be restyled here; its faults go to Tallyward's report template.
NOT_OURS = {"/tallyward-sample-report.html"}
# 5. at 1440, no column of a side-by-side layout stands empty beside its neighbor for more than DEAD px (a sticky rail is exempt)
DEAD = 200
DEADSPACE = "() => {" + COMMON + r"""
const leaves = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walk.nextNode()) { const t = walk.currentNode; if (!t.data.trim() || !t.parentElement || !vis(t.parentElement)) continue;
  const g = document.createRange(); g.selectNodeContents(t);
  for (const q of g.getClientRects()) if (q.width > 0 && q.height > 0) leaves.push([t.parentElement, q.top + scrollY, q.bottom + scrollY]); }
for (const e of document.querySelectorAll('img,svg,canvas,video,iframe,input,select,textarea,button,hr')) if (vis(e)) { const q = e.getBoundingClientRect(); leaves.push([e, q.top + scrollY, q.bottom + scrollY]); }
const out = [];
for (const g of document.body.querySelectorAll('*')) {
  const s = getComputedStyle(g);
  if (!(s.display.includes('grid') || (s.display.includes('flex') && !s.flexDirection.startsWith('column'))) || g.getBoundingClientRect().height < 300) continue;
  const cols = [...g.children].filter(vis).map(k => { let t = Infinity, b = -Infinity;
    for (const [n, a, z] of leaves) if (k.contains(n)) { t = Math.min(t, a); b = Math.max(b, z); }
    return {k, r: k.getBoundingClientRect(), t, b, sticky: [k, ...k.querySelectorAll('*')].some(x => getComputedStyle(x).position === 'sticky')}; })
    .filter(c => c.t < Infinity && c.r.width >= 120);
  for (const a of cols) { if (a.sticky) continue;
    const peers = cols.filter(b => b !== a && (b.r.left >= a.r.right - 1 || b.r.right <= a.r.left + 1) && b.r.top < a.r.bottom && b.r.bottom > a.r.top);
    if (!peers.length) continue;
    const below = Math.max(...peers.map(b => b.b)) - a.b, above = a.t - Math.min(...peers.map(b => b.t));
    if (below > DEAD) out.push(`dead space at 1440: ${name(a.k)} is empty for ${Math.round(below)}px below its content, beside ${name(peers[0].k)}`);
    if (above > DEAD) out.push(`dead space at 1440: ${name(a.k)} is empty for ${Math.round(above)}px above its content, beside ${name(peers[0].k)}`); } }
return out; }""".replace("DEAD)", f"{DEAD})")


def axe_source():
    raw = urllib.request.urlopen(AXE_URL, timeout=60).read()
    if base64.b64encode(hashlib.sha512(raw).digest()).decode() != AXE_SHA512:
        sys.exit("axe-core does not match its pinned checksum; refusing to run it")
    with tarfile.open(fileobj=io.BytesIO(raw)) as tar:
        return tar.extractfile("package/axe.min.js").read().decode("utf-8")


def pages():
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = sorted(x for x in dirs if not x.startswith(".") and x not in ("node_modules", "vendor"))
        for f in sorted(files):
            if f.endswith(".html"):
                rel = os.path.relpath(os.path.join(d, f), ROOT).replace("\\", "/")
                yield "/" + (rel[:-10] if rel.endswith("index.html") else rel)


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    srv.request_queue_size = 64
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_port}"


def context(p, browser, engine, label, device):
    w, h = SIZE[label.split("-")[1]]
    opts = dict(p.devices[device]) if device else {}
    opts.pop("default_browser_type", None)
    if engine == "firefox":
        opts.pop("is_mobile", None)
    opts["viewport"] = {"width": w, "height": h}
    return browser.new_context(**opts)


def main():
    engine = sys.argv[1]
    shots = sys.argv[sys.argv.index("--shots") + 1] if "--shots" in sys.argv else None
    name = sys.argv[sys.argv.index("--name") + 1] if "--name" in sys.argv else "site"
    axe, base, problems = axe_source(), serve(), []
    with sync_playwright() as p:
        browser = getattr(p, engine).launch()
        for label, device in DEVICES[engine]:
            ctx = context(p, browser, engine, label, device)
            ctx.add_init_script(WATCH)
            for path in pages():
                pg = ctx.new_page(); errs = []
                pg.on("console", lambda m: m.type == "error" and errs.append("console: " + m.text[:160]))
                pg.on("pageerror", lambda e: errs.append("script error: " + str(e)[:160]))
                pg.on("requestfailed", lambda r: not r.url.startswith(("blob:", "data:")) and errs.append(f"request failed: {r.url}"))
                pg.on("response", lambda r: r.status > 399 and errs.append(f"{r.status}: {r.url}"))
                pg.goto(base + path, wait_until="load")
                pg.evaluate(SETTLE)
                errs += ["CSP refused: " + c for c in pg.evaluate("window.__csp || []")]
                if pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"):
                    errs.append(f"scrolls sideways: {pg.evaluate('document.documentElement.scrollWidth')} px in a {pg.viewport_size['width']} px screen")
                if path not in NOT_OURS:
                    errs += pg.evaluate(MECH)
                if label.startswith("desktop") and path not in NOT_OURS:
                    size = pg.viewport_size
                    pg.set_viewport_size({"width": 1440, "height": 900}); pg.wait_for_timeout(400)
                    errs += pg.evaluate(DEADSPACE)
                    pg.set_viewport_size(size); pg.wait_for_timeout(400)
                if label.startswith("desktop"):
                    for link in pg.evaluate(LINKS):   # asked outside the page, so the page's own connect-src cannot hide a dead link
                        status = ctx.request.head(base + link).status
                        if status > 399:
                            errs.append(f"dead link {status} {link}")
                pg.evaluate("document.getAnimations().forEach(a => { try { a.finish() } catch (e) {} })")   # axe reads end states, not a fade caught halfway
                pg.evaluate("addEventListener('transitionrun', e => e.target.getAnimations().forEach(a => { try { a.finish() } catch (x) {} }), true)")   # a timer that starts a new fade mid-run does not leave axe a halfway state either
                pg.evaluate(axe)   # through the driver, so the page's CSP does not apply to it
                for v in pg.evaluate("()=>axe.run(document,{rules:{'target-size':{enabled:true}}})")["violations"]:
                    errs.append(f"axe {v['id']} x{len(v['nodes'])}: {v['nodes'][0]['target']}")
                problems += [f"{engine} {label} {path}: {e}" for e in errs]
                if shots and path == "/" and label in (DEVICES[engine][0][0], "desktop-1280"):   # each engine's own phone, and desktop
                    os.makedirs(shots, exist_ok=True)
                    stem = os.path.join(shots, f"{name}-{engine}-{label.split('-')[1]}")
                    pg.screenshot(path=stem + "-hero.png")
                    # a viewport as tall as the page: WebKit's full_page capture under phone emulation repeats tiles and drops the rest
                    size = pg.viewport_size
                    pg.set_viewport_size({"width": size["width"], "height": pg.evaluate("document.documentElement.scrollHeight")})
                    pg.wait_for_timeout(1200)
                    pg.screenshot(path=stem + "-full.png")
                    pg.set_viewport_size(size)
                pg.close()
            ctx.close()
        browser.close()
    n = sum(1 for _ in pages()) * len(DEVICES[engine])
    print("\n".join(problems) or f"browser check, {engine}: {n} page loads, no problems")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
