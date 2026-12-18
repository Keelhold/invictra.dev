"""Fails when this site's price list drifts from the one list (keelhold-drafts standards/PRICES.toml, D-0066).
  python .github/test_prices.py [path to keelhold-drafts]   without the path (CI) it checks only the local copy."""
import pathlib, sys, tomllib
here = pathlib.Path(__file__).with_name("prices.toml")
assert tomllib.loads(here.read_text())["usd"], "prices.toml holds no prices"
assert '"prices.toml"' in here.with_name("site_check.py").read_text(), "site_check.py must read prices.toml, not its own list"
if len(sys.argv) > 1:
    src = pathlib.Path(sys.argv[1], "standards", "PRICES.toml")
    assert src.read_bytes() == here.read_bytes(), f"{here} differs from {src}: run ship.py to sync"
print("prices ok")
