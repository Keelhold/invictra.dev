"""Fails when this site's price list drifts from the one list (keelhold-drafts standards/PRICES.toml, D-0100).
  python .github/test_prices.py [path to keelhold-drafts]   without the path (CI) it checks only the local copy."""
import pathlib, sys, tomllib
here = pathlib.Path(__file__).with_name("prices.toml")
assert tomllib.loads(here.read_text())["usd"], "prices.toml holds no prices"
import hashlib   # pinned: a price edit must change this line too, in the same reviewed commit
assert hashlib.sha256(here.read_bytes()).hexdigest() == "1dc338ef374b4ae5b3e6d92f1ab02746af4f9ffdc44b443882e6660a147a0eb9", "prices.toml changed without updating its pin"
assert '"prices.toml"' in here.with_name("site_check.py").read_text(), "site_check.py must read prices.toml, not its own list"
if len(sys.argv) > 1:
    src = pathlib.Path(sys.argv[1], "standards", "PRICES.toml")
    assert src.read_bytes() == here.read_bytes(), f"{here} differs from {src}: run ship.py to sync"
# planted prices: the page check must catch each of these and pass the real ones (review of 526466d)
src = here.with_name("site_check.py").read_text(encoding="utf8"); g = {"__file__": str(here.with_name("site_check.py"))}
argv, sys.argv = sys.argv, [sys.argv[0], str(here.parent)]; exec(src[:src.index("DATA_SCRIPTS")], g); sys.argv = argv
for page, caught in [("$12K a year", 1), ("$2,500/mo", 1), ("$500 per seat", 1), ("Console from $35,000", 1),
                     ("$4.99 million a year", 0), ("$4.99M breach a year", 0)] + [(f"${v:,} a year", 0) for v in tomllib.loads(here.read_text())["usd"].values()]:
    assert bool(g["wrong_prices"](f"<p>{page}</p>")) == bool(caught), page
print("prices ok")
