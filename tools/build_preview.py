"""Builds the proposed redesign of invictra.dev into preview/, for review before anything goes live.

Ink on cotton paper, one eagle red, and engraving. The engraving is not decoration only: the rosette on the
first screen is drawn from this page's own SHA-256 fingerprint, twice. The ink line comes from the published
record (preview/page-fingerprint.json), the red line from the bytes your browser received. When they are the
same page, the two lines lie on each other; any changed byte draws a visibly different rosette.

Writes preview/rosette.js, preview/index.html and, last, preview/page-fingerprint.json.
Run: python3 tools/build_preview.py
"""
import base64
import datetime
import hashlib
import json
import math
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "preview"
LIVE = (ROOT / "index.html").read_text(encoding="utf-8")


def _symbol(name: str) -> str:
    i = LIVE.find(f'<symbol id="{name}"')
    return LIVE[i:LIVE.find("</symbol>", i) + 9]


WORDMARK = _symbol("wordmark")
_E = (ROOT / "img" / "seal.svg").read_text(encoding="utf-8")
EAGLE_PATH = _E[_E.find(' d="') + 4:_E.find('"', _E.find(' d="') + 4)]


def guilloche(cx, cy, r_in, r_out, waves, copies, steps=420, twist=0.0):
    """Closed curves between two radii: a sine band of `waves` crests, repeated `copies` times with a phase step.
    This is the constant engraving, the same on every page."""
    mid, amp = (r_in + r_out) / 2, (r_out - r_in) / 2
    out = []
    for c in range(copies):
        ph = 2 * math.pi * c / copies
        pts = []
        for s in range(steps):
            t = 2 * math.pi * s / steps
            r = mid + amp * math.sin(waves * t + ph) * math.cos(3 * t + ph * twist)
            pts.append(f"{cx + r * math.cos(t):.1f},{cy + r * math.sin(t):.1f}")
        out.append("M" + "L".join(pts) + "Z")
    return out


BAND = "".join(f'<path d="{d}"/>' for d in guilloche(200, 200, 168, 194, 46, 9, twist=1.0))
INNER = "".join(f'<path d="{d}"/>' for d in guilloche(200, 200, 150, 162, 60, 5))

CSS = (pathlib.Path(__file__).parent / "preview.css").read_text(encoding="utf-8")
BODY_TPL = (pathlib.Path(__file__).parent / "preview.body.html").read_text(encoding="utf-8")
JS = (pathlib.Path(__file__).parent / "rosette.js").read_text(encoding="utf-8")

MARK = f'<svg class="mark" viewBox="67 32 56 56" aria-hidden="true"><path fill="currentColor" d="{EAGLE_PATH}"/></svg>'
ARROW = ('<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1 7h11M8 3l4 4-4 4" fill="none" '
         'stroke="currentColor" stroke-width="1.4"/></svg>')
ROSETTE = f"""<svg class="ros" viewBox="0 0 400 400" role="img" aria-labelledby="ros-t">
<title id="ros-t">An engraved rosette drawn from this page's fingerprint, around the Invictra eagle</title>
<defs><pattern id="hatch" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
<rect width="2.4" height="2.4" fill="#f8f8f5"/><path d="M0 1.2H2.4" stroke="#9b2a1b" stroke-width="1.25"/></pattern></defs>
<g class="band">{BAND}</g><circle class="ring" cx="200" cy="200" r="198"/><circle class="ring" cx="200" cy="200" r="165"/>
<g class="inner">{INNER}</g><circle class="ring" cx="200" cy="200" r="147"/>
<g id="ros-pub" class="pub"></g><g id="ros-got" class="got"></g>
<circle cx="200" cy="200" r="46" fill="#f8f8f5"/><circle class="ring" cx="200" cy="200" r="46"/>
<g transform="translate(200 200) scale(1.25) translate(-95 -60)"><path class="eagle" d="{EAGLE_PATH}"/><path class="eagle-edge" d="{EAGLE_PATH}"/></g>
</svg>"""


def build() -> None:
    OUT.mkdir(exist_ok=True)
    (OUT / "rosette.js").write_text(JS, encoding="utf-8", newline="\n")
    js_hash = base64.b64encode(hashlib.sha384(JS.encode()).digest()).decode()
    body = (BODY_TPL.replace("{{WORDMARK}}", WORDMARK).replace("{{MARK}}", MARK).replace("{{ARROW}}", ARROW)
            .replace("{{ROSETTE}}", ROSETTE).replace("{{SIGN}}", MARK.replace(' class="mark"', ""))
            .replace("{{JS_SRI}}", f"sha384-{js_hash}"))
    assert "{{" not in body
    html = f"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'">
<title>Invictra | Draft redesign, not live</title>
<meta name="robots" content="noindex,nofollow">
<meta name="description" content="Draft of the invictra.dev redesign. Not live.">
<meta name="theme-color" content="#f2f3ef">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="preload" href="/fonts/instrument-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/instrument-sans-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>{CSS}</style>
</head><body>
{body}</body></html>
"""
    (OUT / "index.html").write_text(html, encoding="utf-8", newline="\n")
    rec = {"about": "SHA-256 of the preview page's HTML exactly as built (this file is not included).",
           "built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
           "pages": {"/preview/": hashlib.sha256(html.encode()).hexdigest()}}
    (OUT / "page-fingerprint.json").write_text(json.dumps(rec, indent=2) + "\n", encoding="utf-8", newline="\n")
    print("preview/index.html", len(html), "bytes;", rec["pages"]["/preview/"])


if __name__ == "__main__":
    build()
