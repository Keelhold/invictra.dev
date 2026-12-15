"""Invictra heading letters: the wordmark's monoline capitals, extended to a full alphabet.

Each glyph is drawn on a band 60 units tall with a 6-unit stroke. Strokes run past the band and are cut
flat by it, as in the wordmark. Words become inline SVG, so headings wrap like text; the heading's real
words sit beside them for screen readers and search engines.
"""
from html import escape

G = {  # letter: (advance width, path)
    "A": (48, "M-1,70 L24,-2 L49,70 M10,45 H38"),
    "B": (46, "M3,-5 V65 M3,3 H25 A13.5,13.5 0 0 1 25,30 H3 M3,30 H27 A13.5,13.5 0 0 1 27,57 H3"),
    "C": (50, "M47.5,13.8 A27,27 0 1 0 47.5,46.2"),
    "D": (50, "M3,-5 V65 M3,3 H20 A27,27 0 0 1 20,57 H3"),
    "E": (42, "M3,-5 V65 M3,3 H42 M3,30 H35 M3,57 H42"),
    "F": (40, "M3,-5 V65 M3,3 H40 M3,30 H34"),
    "G": (54, "M47.5,13.8 A27,27 0 1 0 52.9,30 H31"),
    "H": (48, "M3,-5 V65 M45,-5 V65 M3,30 H45"),
    "I": (6, "M3,-5 V65"),
    "J": (40, "M37,-5 V40 A17,17 0 0 1 3,40"),
    "K": (46, "M3,-5 V65 M45,-6 L3,38 M17,24 L47,66"),
    "L": (40, "M3,-5 V57 H40"),
    "M": (56, "M3,65 V-5 M3,-7 L28,52 L53,-7 M53,-5 V65"),
    "N": (44, "M3,65 V-5 M3,-8 L41,68 M41,65 V-5"),
    "O": (58, "M56,30 A27,27 0 1 0 2,30 A27,27 0 1 0 56,30"),
    "P": (42, "M3,65 V3 H24 A14,14 0 0 1 24,31 H3"),
    "Q": (58, "M56,30 A27,27 0 1 0 2,30 A27,27 0 1 0 56,30 M36,40 L58,66"),
    "R": (46, "M3,65 V3 H24 A14,14 0 0 1 24,31 H3 M19,31 L43,65"),
    "S": (46, "M42,11 C38,5 31,3 24,3 C12,3 6,9 6,16 C6,26 16,28 24,30 C33,32 42,34 42,44 C42,52 35,57 23,57 C15,57 7,54 3,47"),
    "T": (44, "M-5,3 H49 M22,0 V65"),
    "U": (48, "M3,-5 V36 A21,21 0 0 0 45,36 V-5"),
    "V": (48, "M-1,-10 L24,62 L49,-10"),
    "W": (62, "M-1,-10 L16,62 L31,8 L46,62 L63,-10"),
    "X": (44, "M-2,-8 L46,68 M46,-8 L-2,68"),
    "Y": (44, "M-2,-8 L22,30 L46,-8 M22,30 V65"),
    "Z": (44, "M1,3 H42 L2,57 H44"),
    "'": (6, "M3,-5 V15"),
    "’": (6, "M3,-5 V15"),
    ",": (6, "M4,50 L1,68"),
    ".": (6, "M3,50 V57"),
    "-": (24, "M0,32 H24"),
}
TRACK, SPACE, H = 13, 24, 60


def word(w: str) -> str:
    x, parts = 0, []
    for ch in w.upper():
        if ch not in G:
            raise ValueError(f"no glyph for {ch!r}")
        adv, d = G[ch]
        parts.append(f'<path transform="translate({x} 0)" d="{d}"/>' if x else f'<path d="{d}"/>')
        x += adv + TRACK
    width = x - TRACK
    return (f'<svg class="cw" viewBox="-3 0 {width + 6} {H}" style="width:{(width + 6) / H:.3f}em" aria-hidden="true">'
            f'<g clip-path="url(#band)">{"".join(parts)}</g></svg>')


def heading(tag: str, text: str, cls: str = "") -> str:
    """<h1>-style element: real text for readers, monoline capitals for the eye."""
    words = " ".join(word(w) for w in text.split())
    c = f' class="{cls}"' if cls else ""
    return f'<{tag}{c}><span class="vh">{escape(text)}</span><span class="caps" aria-hidden="true">{words}</span></{tag}>'


DEFS = ('<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'
        '<clipPath id="band" clipPathUnits="userSpaceOnUse"><rect x="-20" y="0" width="4000" height="60"/></clipPath>'
        '</defs></svg>')
