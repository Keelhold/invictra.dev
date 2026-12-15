"""Builds the proposed redesign of invictra.dev into preview/, for review before anything goes live.

Ink on cotton paper, one eagle red, and engraving. The engraving is not decoration only: the rosette on the
first screen is drawn from this page's own SHA-256 fingerprint, twice. The ink line comes from the published
record (preview/page-fingerprint.json), the red line from the bytes your browser received. When they are the
same page, the two lines lie on each other; any changed byte draws a visibly different rosette.

Writes preview/rosette.js, preview/index.html and, last, preview/page-fingerprint.json.
Run: python3 tools/build_preview.py
"""
import base64
import os
import datetime
import hashlib
import json
import math
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "preview"
LIVE = (ROOT / "index.html").read_text(encoding="utf-8")


def _symbol(name: str) -> str:
    i = LIVE.find(f'<symbol id="{name}"')
    return LIVE[i:LIVE.find("</symbol>", i) + 9]


WORDMARK = _symbol("wordmark")
_E = (ROOT / "img" / "seal.svg").read_text(encoding="utf-8")
_D = re.findall(r' d="([^"]*)"', _E)
HEAD, BODY_P = _D[0], _D[1]        # the head outline, and the body that the seal clips at y=72


def mark(cls: str, uid: str, fill: str = "var(--red)") -> str:
    """The Invictra eagle as drawn in img/seal.svg: head outline in ink, body in one colour, the eye."""
    return (f'<svg class="{cls}" viewBox="67 32 56 56" aria-hidden="true"><clipPath id="{uid}"><rect x="67" y="32" width="56" height="40"/>'
            f'</clipPath><path d="{HEAD}" fill="var(--sheet)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"/>'
            f'<path d="{BODY_P}" fill="{fill}" clip-path="url(#{uid})"/><circle cx="97.4" cy="48.7" r="1.15" fill="var(--ink)"/></svg>')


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

MARK = mark("mark", "mk-a")
ARROW = ('<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1 7h11M8 3l4 4-4 4" fill="none" '
         'stroke="currentColor" stroke-width="1.4"/></svg>')
ROSETTE = f"""<svg class="ros" viewBox="0 0 400 400" role="img" aria-labelledby="ros-t">
<title id="ros-t">An engraved rosette drawn from this page's fingerprint, around the Invictra eagle</title>
<defs><pattern id="hatch" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
<rect width="2.4" height="2.4" fill="#f8f8f5"/><path d="M0 1.2H2.4" stroke="#9b2a1b" stroke-width="1.25"/></pattern></defs>
<g class="band">{BAND}</g><circle class="ring" cx="200" cy="200" r="198"/><circle class="ring" cx="200" cy="200" r="165"/>
<g class="inner">{INNER}</g><circle class="ring" cx="200" cy="200" r="147"/>
<g id="ros-pub" class="pub"></g><g id="ros-got" class="got"></g>
<circle cx="200" cy="200" r="54" fill="#f8f8f5"/><circle class="ring" cx="200" cy="200" r="54"/><circle class="ring" cx="200" cy="200" r="50" style="stroke-width:.35"/>
<g transform="translate(200 200) scale(1.55) translate(-95 -60)"><clipPath id="ros-c"><rect x="67" y="32" width="56" height="40"/></clipPath>
<path d="{HEAD}" fill="#f8f8f5" stroke="#131921" stroke-width="1.6" stroke-linejoin="round"/><path class="eagle" d="{BODY_P}" clip-path="url(#ros-c)"/>
<path class="eagle-edge" d="{BODY_P}" clip-path="url(#ros-c)"/><circle cx="97.4" cy="48.7" r="1.15" fill="#131921"/></g>
</svg>"""


# The record the page checks itself against, read from GitHub's raw host rather than this site. The branch is
# the one this draft lives on; the live page would point at gh-pages.
RECORD = ("https://raw.githubusercontent.com/Keelhold/invictra.dev/"
          + os.environ.get("RECORD_REF", "claude/project-thread-25t3dz") + "/preview/page-fingerprint.json")
RECORD_PAGE = ("https://github.com/Keelhold/invictra.dev/blob/"
               + os.environ.get("RECORD_REF", "claude/project-thread-25t3dz") + "/preview/page-fingerprint.json")
RECORD_API = ("https://api.github.com/repos/Keelhold/invictra.dev/contents/preview/page-fingerprint.json?ref="
              + os.environ.get("RECORD_REF", "claude/project-thread-25t3dz"))
PAGE_URL = os.environ.get("PAGE_URL", "https://invictra.dev/preview/")
NOW = datetime.datetime.now(datetime.timezone.utc)


SITE = "https://invictra.dev"
ROLE_SLUG = "security-accountability-architect"
ROLE = "Security Accountability Architect"
ROLE_DESC = ("A design role that shows, at any time, four things about every identity that can act in an "
             "organization's systems, whether a person or an AI agent: what it is, who answers for it, what it can "
             "reach, and how each answer is proven to someone outside the team.")
LIVE_SEO = os.environ.get("SEO") == "live"   # set only for the go-live build; the preview stays noindex


def jsonld(obj) -> str:
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>"


ROLE_URL = f"{SITE}/{ROLE_SLUG}/"
GRAPH = {"@context": "https://schema.org", "@graph": [
    {"@type": "Organization", "@id": f"{SITE}/#org", "name": "Invictra", "alternateName": "Keelhold", "url": f"{SITE}/",
     "logo": f"{SITE}/icon-512.png", "description": "Security evidence for companies that build with AI."},
    {"@type": "Person", "@id": f"{SITE}/#founder", "name": "S.V.", "jobTitle": ROLE,
     "worksFor": {"@id": f"{SITE}/#org"}, "hasOccupation": {"@id": f"{ROLE_URL}#occupation"}},
    {"@type": "Occupation", "@id": f"{ROLE_URL}#occupation", "name": ROLE, "description": ROLE_DESC,
     "mainEntityOfPage": ROLE_URL,
     "skills": ["AI agent inventory", "identity ownership", "access review", "security evidence",
                "EU AI Act", "NIST AI Risk Management Framework", "MITRE ATLAS", "OWASP risks for AI agents"]},
    {"@type": "DefinedTerm", "@id": f"{ROLE_URL}#term", "name": ROLE, "description": ROLE_DESC, "url": ROLE_URL,
     "inDefinedTermSet": {"@type": "DefinedTermSet", "name": "Invictra role standards", "url": ROLE_URL}},
]}


# Real releases only, newest first, each summarised from Tallyward's CHANGELOG.md.
CHANGES = [
    ("2026-12-13", "Tallyward 0.3.0", "Flight recorder, browser gateway, live read-only connectors, a KEL profile for "
     "ISO/IEC 24970 AI logging, and a shell checkpoint that allows, asks or denies each agent shell command.",
     "https://github.com/Keelhold/tallyward/blob/main/CHANGELOG.md"),
    ("2026-12-11", "Tallyward 0.2.0", "KEL 0.2, with a receipt for every agent action carrying the audit fields an "
     "AI-agent reviewer asks for.", "https://github.com/Keelhold/tallyward/blob/main/CHANGELOG.md"),
    ("2026-12-09", "Tallyward 0.1.0", "First working release: discovery, diff, consented probes, tool pinning and "
     "reports in Markdown, OSCAL, SARIF and CycloneDX.", "https://github.com/Keelhold/tallyward/blob/main/CHANGELOG.md"),
]


def _feed() -> str:
    from xml.sax.saxutils import escape
    items = "".join(
        f"<entry><title>{escape(t)}</title><id>tag:invictra.dev,{d}:{escape(t.replace(' ', '-'))}</id>"
        f"<updated>{d}T00:00:00Z</updated><link href=\"{u}\"/><summary>{escape(s)}</summary></entry>\n"
        for d, t, s, u in CHANGES)
    return ('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n'
            "<title>Invictra: new checks and releases</title><id>tag:invictra.dev,2026:changes</id>\n"
            f"<updated>{CHANGES[0][0]}T00:00:00Z</updated><link href=\"https://invictra.dev/\"/>"
            "<author><name>Invictra</name></author>\n" + items + "</feed>\n")


FEED = _feed()


# The founder's monogram: letterforms drawn for us (tools/monogram.py), no font, inside a fine engraved band.
from monogram import band as _band, edge as _edge, letters as _letters
_MS, _ML, _MV = _letters()
_MB = "".join(f'<path d="{d}"/>' for d in _band())
MONOGRAM = (f'<svg class="mono-seal" viewBox="0 0 200 200" role="img" aria-label="Signed S.V.">'
            f'<circle cx="100" cy="100" r="98" class="r1"/><g class="mb">{_MB}</g>'
            f'<circle cx="100" cy="100" r="77" class="r1"/><circle cx="100" cy="100" r="72.5" class="r2"/>'
            f'<path class="lt" d="{_MS}{_MV}"/><path class="lz" d="{_ML}"/></svg>')


EDGE = ('<svg class="edge" viewBox="0 0 1200 10" preserveAspectRatio="xMinYMid slice" aria-hidden="true" focusable="false">'
        + "".join(f'<path d="{d}"/>' for d in _edge()) + '</svg>')


def build() -> None:
    OUT.mkdir(exist_ok=True)
    (OUT / "rosette.js").write_text(JS, encoding="utf-8", newline="\n")
    js_hash = base64.b64encode(hashlib.sha384(JS.encode()).digest()).decode()
    body = (BODY_TPL.replace("{{WORDMARK}}", WORDMARK).replace("{{MARK}}", MARK).replace("{{ARROW}}", ARROW)
            .replace("{{ROSETTE}}", ROSETTE).replace("{{SIGN}}", MONOGRAM).replace("{{EDGE}}", EDGE)
            .replace("{{JS_SRI}}", f"sha384-{js_hash}").replace("{{RECORD}}", RECORD).replace("{{RECORD_PAGE}}", RECORD_PAGE).replace("{{RECORD_API}}", RECORD_API).replace("{{PAGE_URL}}", PAGE_URL)
            .replace("{{BUILT}}", NOW.strftime("%Y-%m-%d")).replace("{{BUILT_H}}", NOW.strftime("%b %-d, %Y")))
    assert "{{" not in body
    if LIVE_SEO:
        HEAD_SEO = ('<title>Invictra: security evidence for companies that build with AI</title>\n'
                    '<meta name="description" content="Invictra prepares AI companies for their customers’ security reviews and builds Tallyward, which proves what AI a company runs and whether its guardrails hold.">\n'
                    f'<link rel="canonical" href="{SITE}/">')
    else:
        HEAD_SEO = ('<title>Invictra | Draft redesign, not live</title>\n<meta name="robots" content="noindex,nofollow">\n'
                    '<meta name="description" content="Draft of the invictra.dev redesign. Not live.">')
    html = f"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; connect-src 'self' https://raw.githubusercontent.com https://api.github.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'">
{HEAD_SEO}
{jsonld(GRAPH)}
<meta name="theme-color" content="#f2f3ef">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="alternate" type="application/atom+xml" title="Invictra: new checks and releases" href="changes.xml">
<link rel="preload" href="/fonts/instrument-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/instrument-sans-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>{CSS}</style>
</head><body>
{body}</body></html>
"""
    (OUT / "index.html").write_text(html, encoding="utf-8", newline="\n")
    (OUT / "changes.xml").write_text(FEED, encoding="utf-8", newline="\n")
    role_html = build_role()
    rec = {"about": "SHA-256 of each preview page's HTML exactly as built (this file is not included).",
           "built": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"),
           "pages": {"/preview/": hashlib.sha256(html.encode()).hexdigest(),
                     f"/preview/{ROLE_SLUG}/": hashlib.sha256(role_html.encode()).hexdigest()}}
    (OUT / "page-fingerprint.json").write_text(json.dumps(rec, indent=2) + "\n", encoding="utf-8", newline="\n")
    print("preview/index.html", len(html), "bytes;", rec["pages"]["/preview/"])


def build_role() -> str:
    """The role standard page: one quiet page that search engines can find the title on."""
    tpl = (pathlib.Path(__file__).parent / "role.body.html").read_text(encoding="utf-8")
    body = tpl.replace("{{WORDMARK}}", WORDMARK).replace("{{MARK}}", MARK)
    assert "{{" not in body
    desc = ("Security Accountability Architect: a role standard. " + ROLE_DESC)
    head = (f'<title>{ROLE}: a role standard | Invictra</title>\n<meta name="description" content="{desc}">\n'
            + (f'<link rel="canonical" href="{ROLE_URL}">' if LIVE_SEO else '<meta name="robots" content="noindex,nofollow">'))
    page = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": ROLE_URL, "url": ROLE_URL, "name": f"{ROLE}: a role standard",
         "inLanguage": "en", "datePublished": "2026-12-15", "version": "0.1",
         "publisher": {"@id": f"{SITE}/#org"}, "about": {"@id": f"{ROLE_URL}#occupation"}},
        *GRAPH["@graph"]]}
    html = f"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'">
{head}
{jsonld(page)}
<meta name="theme-color" content="#f2f3ef">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="preload" href="/fonts/instrument-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>{CSS}</style>
</head><body>
{body}</body></html>
"""
    d = OUT / ROLE_SLUG
    d.mkdir(exist_ok=True)
    (d / "index.html").write_text(html, encoding="utf-8", newline="\n")
    return html


if __name__ == "__main__":
    build()
