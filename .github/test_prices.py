"""Fails when this site's price list drifts from the one list (keelhold-drafts standards/PRICES.toml, D-0100).
  python .github/test_prices.py [path to keelhold-drafts]   without the path (CI) it checks only the local copy."""
import pathlib, sys, tomllib
here = pathlib.Path(__file__).with_name("prices.toml")
assert tomllib.loads(here.read_text())["usd"], "prices.toml holds no prices"
import hashlib   # pinned: a price edit must change this line too, in the same reviewed commit
assert hashlib.sha256(here.read_bytes()).hexdigest() == "2565e20a694f9c7047d63e4636d099694534c174d26f993381157988d18beeca", "prices.toml changed without updating its pin"   # D-0139: the trial and pilot credit days
assert '"prices.toml"' in here.with_name("site_check.py").read_text(), "site_check.py must read prices.toml, not its own list"
if len(sys.argv) > 1:
    src = pathlib.Path(sys.argv[1], "standards", "PRICES.toml")
    assert src.read_bytes() == here.read_bytes(), f"{here} differs from {src}: run ship.py to sync"
# planted prices: the page check must catch each of these and pass the real ones (review of 526466d)
src = here.with_name("site_check.py").read_text(encoding="utf8"); g = {"__file__": str(here.with_name("site_check.py"))}
argv, sys.argv = sys.argv, [sys.argv[0], str(here.parent)]; exec(src[:src.index("DATA_SCRIPTS")], g); sys.argv = argv
for page, caught in [("$12K a year", 1), ("$2,500/mo", 1), ("$500 per seat", 1), ("Console from $35,000", 1),
                     ("$1.2M a year", 1), ("The Console costs $1.2M", 1), ("$3 million per seat", 1),
                     ("a breach cost $4.99 million on average", 0), ("under $1M revenue", 0), ("$6 million", 0)] + [(f"${v:,} a year", 0) for v in tomllib.loads(here.read_text())["usd"].values()]:
    assert bool(g["wrong_prices"](f"<p>{page}</p>")) == bool(caught), page
w = g["wrong_prices"]
assert w('<meta name="description" content="A $2,500 readiness report">'), "a price in the search snippet"
assert not w('<meta name="description" content="A $4,000 readiness report">')
assert w('<p>$54,500 a year</p>') and not w('<p>a year costs <span data-total="1000">$54,500</span></p>'), "a worked total is checked by wrong_keyed, not here"
g["SOURCES"].clear(); g["SOURCES"]["https://example.com/list"] = "Plan | Starting cost | $14,000.00"
assert not w('<p><span data-fact data-source="https://example.com/list">$14,000.00 a year</span></p>'), "a figure sourced to a registered URL holding it"
assert w('<p><span data-fact data-source="https://example.com/list">$9,000 a year</span></p>'), "a registered URL that does not hold this figure"
assert w('<p><span data-fact data-source="https://invictra.dev/">$9,000 a year</span></p>'), "an unregistered URL, our own domain included (review of cde1cbd)"
assert w('<h2 id="price">Price</h2><p><span data-fact data-source="#price">$9,000 a year</span></p>'), "an id that exists but does not hold the figure"
assert not w('<p id="c-sum">6 × 0.85 = 94,154</p><p><span data-fact data-source="#c-sum">$94,154 a year</span></p>'), "a figure sourced to a part of this page that holds it"
assert w('<p id="c-sum">Needs JavaScript</p><p><span data-fact data-source="#c-sum">$94,154 a year</span></p>'), "an id that does not hold the figure is no source"
assert w('<p><span data-fact>$14,000 a year</span></p>'), "a bare data-fact is still checked"
assert w('<p><span data-fact data-source="#nowhere">$94,154 a year</span></p>'), "a source id that is not on the page"
assert w('<p><span data-fact data-source="http://x.test">$14,000 a year</span></p>'), "only https counts as a source"
# review of 02ed075: one number per sourced span, matched whole, and never sourced to itself
assert w('<p><span id="me" data-fact data-source="#me">$9,000 a year</span></p>'), "a span that is its own source"
assert w('<p id="box"><span data-fact data-source="#box">$9,000 a year</span></p>'), "a source that only holds the figure because it wraps the span"
assert w('<p><span data-fact data-source="https://example.com/list">$14,000.00 or our $9,000 a year license</span></p>'), "a second figure inside a sourced span"
assert w('<p><span data-fact data-source="https://example.com/list">$14 a month</span></p>') and w('<p><span data-fact data-source="https://example.com/list">$1 per seat</span></p>'), "a prefix of a registered figure"
assert w('<p id="d">Filed 19 May</p><p><span data-fact data-source="#d">$9 a seat</span></p>') and w('<p id="d">19,000 rows</p><p><span data-fact data-source="#d">$9,000 a year</span></p>'), "digits inside a longer number"
t = g["wrong_terms"]
assert t("<p>For every customer, the whole $4,000 counts toward year one.</p>") and t("<p>The report is credited against the license.</p>")
assert not t("<p>For up to ten founding customers, the whole $4,000 counts toward the first year.</p>")
k = lambda name, shown: g["wrong_keyed"](f'<dd data-promise="{name}">{shown}</dd>')
assert not k("Console floor", "$12,000") and not g["wrong_keyed"]('<p data-promise="Readiness report price">$4<span class="cm">,</span>000</p>')
assert k("Console floor", "$6") and k("Readiness report price", "$90") and k("Console ceiling", "$4,000") and k("Console, 301 to 2,000", "$8"), "a band swapped for another"
tot = lambda n, said, shown: g["wrong_keyed"](f'<p>At {said} people, a year costs <span data-total="{n}">{shown}</span>.</p>')
assert not tot(1000, "1,000", "$54,500") and not tot(60000, "60,000", "$400,000") and not tot(50, "50", "$12,000")
assert tot(1000, "1,000", "$54,000"), "a worked total the bands do not make"
bill = lambda said, shown: g["wrong_keyed"](f'<p id="q-y"><span class="k">A year at {said} people</span> <span class="tot" data-total="1000">{shown}</span></p>')
assert not bill("1,000", '$54<span class="cm">,</span>500') and bill("1,000", '$54<span class="cm">,</span>000') and bill("5,000", "$54,500"), "the bill's total: class first, comma in its own span"
assert not w('<p><span class="tot" data-total="1000">$54<span class="cm">,</span>500</span> a year</p>'), "the bill's total is left to wrong_keyed"
assert tot(1000, "5,000", "$54,500") and g["wrong_keyed"]('<span data-total="1000">$54,500</span>'), "the sentence names another count, or none"
assert w("<p>$90K a year</p>") and w("<p>$6k per seat</p>") and w("<p>the license is $90 thousand</p>"), "a K amount sold by the year or seat"
assert not w("<p>A $4,000.00 readiness report</p>") and w("<p>A $4,000.50 readiness report</p>")
ld = lambda **kw: g["ld_wrong"]({"makesOffer": [kw]})
assert not ld(price="4000") and not ld(price="0") and not ld(priceSpecification={"minPrice": 12000, "maxPrice": 400000})
for bad in (dict(price="12000"), dict(price="4000.99"), dict(price="4,000"), dict(priceSpecification={"maxPrice": 4000}), dict(priceSpecification={"minPrice": 400000})):
    assert ld(**bad), bad
print("prices ok")
