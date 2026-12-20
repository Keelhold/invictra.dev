"""Checks every published page before it ships. Run from the site root: python .github/site_check.py

Fails when a page:
  - links to a local file that does not exist, or to a page on its own domain that it does not publish
    (the domain comes from CNAME, or from a <name>.github.io repo name);
  - has no Content-Security-Policy meta tag;
  - carries a long dash, an en dash outside a number or date range ("2–4" and "Jan–Mar" pass), or an arrow that phones draw as an emoji (add U+FE0E after it);
  - loads a script or stylesheet whose integrity hash no longer matches the file;
  - has an inline script whose hash is missing from the page's CSP;
  - no longer matches page-fingerprint.json, when the site publishes one;
  - has a schema.org (JSON-LD) block that does not parse, or that offers a price not on the list;
  - is listed in sitemap.xml but missing, or names a different canonical URL, or has a canonical URL the sitemap leaves out;
  - shows a price ($ amount within 80 characters of a price word, in text or in content/aria-label/title/alt) that is not
    on the owner's price list, prices.toml. Amounts with a scale word ("cost $4.99 million") are statistics, unless sold
    a year, month or seat, or named as the console, license or plan price;
  - shows a marked list price (data-promise, KEYED below) that is not its own figure, or leaves one out, or a worked
    total (data-total="<people>") that the bands do not make;
  - says the $4,000 counts toward a license without naming the founding customers (D-0101), unless it is the credit
    toward a pilot started within 45 days (D-0138).
"""
import base64, hashlib, html as htmllib, json, os, re, sys, tomllib, urllib.parse

ROOT = os.path.realpath(os.getcwd())
ARROWS = "\u2197\u2198\u2196\u2199\u2194\u2195\u25b6\u2713\u2714\u26a0"   # drawn as emoji tiles on phones
MONTH = r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*"


def stray_en_dash(line):
    """True when an en dash is not inside a number or date range, the only place the house style allows it."""
    line = re.sub(r"&ndash;|&#8211;|&#x2013;", "\u2013", line, flags=re.I)
    side = r"(?:\d|" + MONTH + r")"
    return any(not (re.search(side + r"$", line[:m.start()]) and re.match(side, line[m.end():]))
               for m in re.finditer("\u2013", line))


# owner decision D-0100: the one list lives in keelhold-drafts standards/PRICES.toml; ship.py copies it here, test_prices.py checks the copy
USD = tomllib.load(open(os.path.join(os.path.dirname(__file__), "prices.toml"), "rb"))["usd"]
PRICES = {f"{v:,}" for v in USD.values()}
# each figure on the price list shows in one marked place, so a band swapped for another (or a $90 report) is caught
KEYED = {"Readiness report price": "readiness_report", "Console floor": "console_floor", "Console, 101 to 300": "console_101_300",
         "Console, 301 to 2,000": "console_301_2000", "Console, 2,001 to 10,000": "console_2001_10k", "Console, above 10,000": "console_over_10k",
         "Console ceiling": "console_ceiling"}
SEEN = set()
TOTAL = re.compile(r'<span\b[^>]*\bdata-total="(\d+)"[^>]*>((?:[^<]|<span\b[^>]*>[^<]*</span>)*)</span>')   # any attribute order; a comma styled in its own span stays inside


def band_total(n):
    """A year's license for n people: each rate covers only the people inside its band, never above the ceiling."""
    y = USD["console_floor"] + sum(USD[k] * max(0, min(n, hi) - lo) for k, lo, hi in (
        ("console_101_300", 100, 300), ("console_301_2000", 300, 2000), ("console_2001_10k", 2000, 10000), ("console_over_10k", 10000, float("inf"))))
    return min(USD["console_ceiling"], y)
# a scale word marks a statistic ("cost $4.99 million"), unless the amount is sold by a period or a seat, or named as the product's price
SCALE_SOLD = re.compile(r"^\s*(?:a|an|per|/|each)\s*(?:year|yr|month|mo|seat|person|user)", re.I)
SCALE_NAMED = re.compile(r"(?:console|licen[cs]e|subscription|plan|pric(?:e|ed|ing))\W+(?:\w+\W+){0,3}$", re.I)
PRICE_WORD = re.compile(r"report|licen[cs]e|month|\bmo\b|year|\byr\b|annual|seat|price|tier|console|person|people", re.I)


# a sourced statistic, not our price: <span data-fact data-source="https://..."> or data-source="#id" naming a part of the same page.
# A bare data-fact stays checked, so an author cannot exempt a figure without pointing at where it comes from.
FACT = re.compile(r'<span\b(?=[^>]*\bdata-fact\b)[^>]*\bdata-source="(https://[^"\s]+|#[\w-]+)"[^>]*>[^<]*</span>')

_SRC = os.path.join(os.path.dirname(__file__), "sources.toml")   # ship.py copies drafts rivals.toml here
SOURCES = {x["url"]: x["text"] for x in tomllib.load(open(_SRC, "rb")).get("rival", [])} if os.path.exists(_SRC) else {}


NUM = re.compile(r"\d[\d,.]*\d|\d")


def _whole(num, words):
    """The number stands alone in the words: "$14" is not found in "$14,000.00", nor "9" in "19"."""
    return re.search(rf"(?<![\d,.]){re.escape(num)}(?![\d,]|\.\d)", words) is not None


def _url_holds(url, fig):
    """A URL is a source only when registered with this figure in the words recorded from it; our own pages never are."""
    d = re.findall(r"\$[\d,.]*\d", fig)
    return len(NUM.findall(fig)) == 1 and len(d) == 1 and url in SOURCES and _whole(d[0], SOURCES[url])


def _id_holds(text, ident, span, fig):
    """The element with this id exists, is not the span itself nor wraps it, and its own text carries the figure's number whole
    (hub5 2026-12-19: a #id that only exists is no source)."""
    m = re.search(rf'<(\w+)\b[^>]*\bid="{re.escape(ident)}"[^>]*>(.*?)</\1>', text, flags=re.S)
    d = NUM.findall(fig)
    return bool(m and len(d) == 1 and span not in m.group(0) and _whole(d[0], re.sub(r"<[^>]+>", "", m.group(2))))


def sourced(live):
    """Blank each sourced figure whose source holds: a URL, or an id that exists on this page. One number per sourced span."""
    def held(m):
        span = m.group(0); fig, src = span[span.index(">") + 1:-len("</span>")], m.group(1)
        return _url_holds(src, fig) if src.startswith("https://") else _id_holds(live, src[1:], span, fig)
    return FACT.sub(lambda m: " " if held(m) else m.group(0), live)


def wrong_prices(live):
    """Every $ amount near a price word that is not on the list, as written on the page."""
    text = TOTAL.sub(" ", re.sub(r"<(script|style)\b.*?</\1>", " ", sourced(live), flags=re.S | re.I))   # worked totals: wrong_keyed checks them
    attrs = " . ".join(re.findall(r'(?<![\w-])(?:content|aria-label|title|alt)="([^"]*)"', text))   # search and share snippets
    text = htmllib.unescape(re.sub(r"<[^>]+>", "", text) + " . " + attrs)   # "" not " ": the figure is split by a <span> for the comma
    out = []
    for m in re.finditer(r"\$\s?(\d[\d,]*(?:\.\d+)?)(?!\d|\.\d)(\s*(?:thousand|million|billion|trillion|[KMB]\b))?", text, flags=re.I):
        if m.group(2):
            if SCALE_SOLD.search(text[m.end():m.end() + 25]) or SCALE_NAMED.search(text[max(0, m.start() - 60):m.start()]):
                out.append(m.group(0))
        elif re.sub(r"\.0+$", "", m.group(1).rstrip(",.")) not in PRICES and PRICE_WORD.search(text[max(0, m.start() - 80):m.end() + 80]):
            out.append(m.group(0))
    return out


def wrong_terms(live):
    """D-0101: the $4,000 counts toward a Console year only for up to ten founding customers, so every such line names them."""
    text = htmllib.unescape(re.sub(r"<[^>]+>", "", re.sub(r"<(script|style)\b.*?</\1>", " ", live, flags=re.S | re.I)))
    return [m.group(0) for m in re.finditer(r"counts? (?:in full )?toward|credit(?:ed)? (?:toward|against)|credited to", text, flags=re.I)
            if "founding" not in (w := text[max(0, m.start() - 200):m.end() + 80].lower())
            and not ("pilot" in w and "45 days" in w)]   # D-0138: the report counts in full toward a pilot started within 45 days


assert wrong_terms("<p>Start a pilot within 45 days and all of it counts toward the pilot.</p>") == []
assert wrong_terms("<p>The $4,000 counts toward the first year of a license.</p>") == ["counts toward"]


def wrong_keyed(live):
    """Each marked price shows exactly its own figure from the list."""
    out = []
    for _, name, inner in re.findall(r'<(\w+)\b[^>]*\bdata-promise="([^"]+)"[^>]*>(.*?)</\1>', live, flags=re.S):
        if name in KEYED:
            SEEN.add(name)
            want, got = f"${USD[KEYED[name]]:,}", re.sub(r"<[^>]+>|\s", "", htmllib.unescape(inner))
            if got != want:
                out.append(f"{name} shows {got}, the list says {want}")
    for t in TOTAL.finditer(live):
        n, got = t.groups()
        said = re.search(r"([\d,]+) people\D{0,40}$", htmllib.unescape(re.sub(r"<[^>]+>", "", live[max(0, t.start() - 200):t.start()])))
        if not said or said.group(1).replace(",", "") != n:
            out.append(f"the worked total for {int(n):,} people sits in a sentence that names {said.group(1) if said else 'no count'}")
        want = f"${band_total(int(n)):,}"
        if htmllib.unescape(re.sub(r"<[^>]+>|\s", "", got)) != want:
            out.append(f"the worked total for {int(n):,} people shows {got}, the bands make {want}")
    return out


def ld_prices(x):
    if isinstance(x, dict):
        yield from ((k, str(x[k])) for k in ("price", "minPrice", "maxPrice") if k in x)
        for v in x.values():
            yield from ld_prices(v)
    elif isinstance(x, list):
        for v in x:
            yield from ld_prices(v)


def ld_wrong(data):
    """schema.org prices: the report or a free item, and the Console's floor and ceiling, each its exact figure."""
    want = {"price": (0, USD["readiness_report"]), "minPrice": (USD["console_floor"],), "maxPrice": (USD["console_ceiling"],)}
    return [f"{k} {fig}" for k, fig in ld_prices(data) if not re.fullmatch(r"\d+(?:\.\d+)?", fig) or float(fig) not in want[k]]


DATA_SCRIPTS = ("application/ld+json", "application/json", "importmap", "text/plain")
problems = []


def own_host():
    if os.path.exists("CNAME"):
        return open("CNAME").read().strip()
    name = (os.environ.get("GITHUB_REPOSITORY", "") or os.path.basename(ROOT)).split("/")[-1].lower()
    name = name.split("_", 1)[-1]   # local audit clones are named Owner_repo
    return name if name.endswith(".github.io") else ""


HOST = own_host()


def b64(data, alg):
    return base64.b64encode(hashlib.new(alg, data).digest()).decode()


def pages():
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if not x.startswith(".") and x not in ("node_modules", "vendor")]
        for f in files:
            if f.endswith(".html"):
                yield os.path.join(d, f)


def resolve(p, page):
    """The file a site path points to, or None when it is missing or outside the site."""
    target = os.path.join(ROOT, p.lstrip("/")) if p.startswith("/") else os.path.join(os.path.dirname(page), p)
    target = os.path.realpath(target)
    if not (target == ROOT or target.startswith(ROOT + os.sep)):
        return None
    for t in (os.path.join(target, "index.html"), target, target + ".html"):   # Pages serves /help as help.html
        if os.path.isfile(t):
            return t
    return None


def directive(csp, *names):
    """The first named CSP directive that is set; browsers fall back script-src-elem, script-src, default-src."""
    for name in names:
        m = re.search(r"(?:^|;)\s*" + name + r"(\s[^;]*|)(?:;|$)", csp)
        if m:
            return m.group(1)
    return None


def check(path):
    rel = os.path.relpath(path, ROOT).replace("\\", "/")
    bad = lambda msg: problems.append(f"{rel}: {msg}")
    try:
        text = open(path, "rb").read().decode("utf-8")
    except UnicodeDecodeError as e:
        return bad(f"is not valid UTF-8 ({e})")
    live = re.sub(r"<!--.*?-->", "", text, flags=re.S)   # a commented-out tag does nothing
    csp_m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', live)
    if not csp_m:
        bad("no Content-Security-Policy meta tag")
    csp = htmllib.unescape(csp_m.group(1)) if csp_m else ""
    for n, line in enumerate(text.splitlines(), 1):
        if "\u2014" in line or re.search(r"&mdash;|&#8212;|&#x2014;", line, flags=re.I):
            bad(f"long dash on line {n}")
        for ch in ARROWS:
            if re.search(re.escape(ch) + "(?!\ufe0e)", line):
                bad(f"emoji-prone symbol U+{ord(ch):04X} on line {n}")
        if stray_en_dash(line):
            bad(f"en dash outside a number or date range on line {n}")
    code_free = re.sub(r"<pre\b.*?</pre>", "", live, flags=re.S)   # samples in <pre> are for the reader to copy
    urls = [u for _, u in re.findall(r'(?<![\w-])(?:href|src)=(["\'])([^"\'#][^"\']*)\1', code_free)]
    urls += [part.split()[0] for _, s in re.findall(r'(?<![\w-])srcset=(["\'])([^"\']+)\1', code_free)
             for part in s.split(",") if part.strip()]
    for url in urls:
        url = htmllib.unescape(url)
        if re.match(r"^(?:[a-z][a-z0-9+.-]*:|//)", url, flags=re.I):
            continue
        p = urllib.parse.unquote(urllib.parse.urlparse(url).path)
        if p and not resolve(p, path):
            bad(f"links to missing file {url}")
    for _, u in re.findall(r'(?<![\w-])href=(["\'])([^"\']*#[^"\']+)\1', code_free):   # a link to a section must find it
        u = htmllib.unescape(u); base, frag = u.split("#", 1)
        if re.match(r"^(?:[a-z][a-z0-9+.-]*:|//)", base, flags=re.I):
            continue
        f = resolve(urllib.parse.unquote(urllib.parse.urlparse(base).path), path) if base else path
        if f and f.endswith(".html") and not re.search(r'\bid=["\']' + re.escape(urllib.parse.unquote(frag)) + r'["\']', open(f, encoding="utf-8").read()):
            bad(f"links to {u}, but that page has no id {frag}")
    if HOST:   # links to our own domain, also inside code samples, must name a file this site publishes
        for p in re.findall(r"https?://(?:www\.)?" + re.escape(HOST) + r"(/[^\"'\s<>?#]*)", live, flags=re.I):
            if not resolve(urllib.parse.unquote(p), os.path.join(ROOT, "index.html")):
                bad(f"links to https://{HOST}{p}, which this site does not publish")
    for tag in re.findall(r"<(?:script|link)\b[^>]*\bintegrity=[\"'][^\"']+[\"'][^>]*>", live):
        url = re.search(r'(?<![\w-])(?:src|href)=["\']([^"\']+)', tag)
        f = url and resolve(urllib.parse.unquote(urllib.parse.urlparse(htmllib.unescape(url.group(1))).path), path)
        if not f:
            continue   # a missing file is already reported above
        data = open(f, "rb").read()
        want = re.search(r'integrity=["\']([^"\']+)', tag).group(1).split()
        try:   # valid SRI may list several hashes; one match is enough
            ok = any(w == f"{w.split('-', 1)[0]}-{b64(data, w.split('-', 1)[0])}" for w in want)
        except ValueError:
            ok = False
        if not ok:
            bad(f"integrity hash for {url.group(1)} does not match the file")
    src = directive(csp, "script-src-elem", "script-src", "default-src")
    for attrs, body in re.findall(r"<script\b([^>]*)>(.*?)</script>", live, flags=re.S):
        if re.search(r"(?<![\w-])src=", attrs) or not body.strip():
            continue
        kind = re.search(r'type=["\']?([^"\'\s>]+)', attrs)
        if kind and kind.group(1).lower() in DATA_SCRIPTS:
            continue
        h = "'sha256-" + b64(body.replace("\r\n", "\n").encode(), "sha256") + "'"   # browsers hash after CRLF becomes LF
        if src is not None and "'unsafe-inline'" not in src and h not in src:
            bad(f"inline script {h} is not allowed by the CSP, so it will not run")
    for fig in wrong_prices(live):
        bad(f"price {fig} is not on the owner's price list (D-0100)")
    for t in wrong_terms(live):
        bad(f'"{t}": the $4,000 counts toward a license only for up to ten founding customers (D-0101); say so within the sentence')
    for k in wrong_keyed(live):
        bad(f"{k} (D-0100)")
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', live, flags=re.S):
        try:
            data = json.loads(block)
        except ValueError as e:
            bad(f"schema.org block does not parse: {e}")
            continue
        for fig in ld_wrong(data):
            bad(f"schema.org {fig} is not its figure on the owner's price list (D-0100)")
    if m := re.search(r'<link rel="canonical" href="([^"]+)"', live):
        CANON[m.group(1)] = path


def sitemap():
    f = os.path.join(ROOT, "sitemap.xml")
    if not os.path.exists(f):
        return
    locs = re.findall(r"<loc>([^<]+)</loc>", open(f, encoding="utf-8").read())
    for loc in locs:
        p = os.path.join(ROOT, urllib.parse.urlsplit(loc).path.lstrip("/"), "index.html")
        if not os.path.isfile(p):
            problems.append(f"sitemap.xml: {loc} is listed but the page is gone")
        elif os.path.realpath(CANON.get(loc, "")) != os.path.realpath(p):
            problems.append(f"sitemap.xml: {loc} does not name itself as canonical")
    for loc, path in CANON.items():
        if loc not in locs:
            problems.append(f"{os.path.relpath(path, ROOT).replace(chr(92), '/')}: canonical {loc} is missing from sitemap.xml")


def fingerprint():
    f = os.path.join(ROOT, "page-fingerprint.json")
    if not os.path.exists(f):
        return
    for page, want in json.load(open(f, encoding="utf-8"))["pages"].items():
        p = os.path.join(ROOT, page.lstrip("/"), "index.html") if page.endswith("/") else os.path.join(ROOT, page.lstrip("/"))
        if not os.path.isfile(p):
            problems.append(f"page-fingerprint.json: {page} is listed but the page is gone")
        elif hashlib.sha256(open(p, "rb").read()).hexdigest() != want:
            problems.append(f"page-fingerprint.json: {page} no longer matches the page; rebuild the record")


CANON = {}
for p in pages():
    check(p)
fingerprint()
sitemap()
problems += [f"no page shows the {k} price (D-0100)" for k in KEYED if k not in SEEN]
print("\n".join(problems) or f"site check: every page passed (own domain: {HOST or 'none'})")
sys.exit(1 if problems else 0)
