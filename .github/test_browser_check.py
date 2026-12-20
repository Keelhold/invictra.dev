"""Plants one fault per mechanical check in a throwaway site and proves browser_check.py catches each, and passes a clean page.
Run from the site root:  python .github/test_browser_check.py [chromium|firefox|webkit]"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{name}</title><style>@font-face{{font-family:M;src:url(/m.woff2)}}@font-face{{font-family:B;src:url(/b.woff2)}}body{{margin:0;font:18px/1.5 Georgia,serif}}summary{{min-height:44px}}{css}</style></head>
<body><main><h1>{name}</h1>{body}</main></body></html>"""
WORDS = "<p>" + "A plain sentence that fills the column so the page has something to read. " * 12 + "</p>"
PLANTS = {   # page: (css, body, text the check must print)
    "taps": ("", '<p><a href="/">Home</a></p>', "tap target under 44x44"),
    "edge": (".w{width:600px;height:50px;background:#ccc}", '<div class="w"></div>', ("sticks out past the", "scrolls sideways")),
    "zero": ("", '<p style="font-family:M">Due 2027</p>', "slashed or dotted zero"),   # body text in the mono face still fails (D-0082)
    "zeropre": ("", '<pre style="font-family:M">Due 2027</pre>', "slashed or dotted zero"),   # pre is not exempt: only code, kbd, samp, .mono
    "disclose": ("summary.b{list-style:none;display:block}summary.b::after{content:'+'}",
                 "<details><summary>One</summary><p>Text</p></details><details><summary class=b>Two</summary><p>Text</p></details>",
                 "2 disclosure styles"),
    "dead": (".g{display:grid;grid-template-columns:1fr 1fr;gap:2rem}", f'<div class="g"><div>{WORDS * 3}</div><div><p>Short.</p></div></div>',
             "dead space at 1440"),
    "font404": ("@font-face{font-family:Gone;src:url(/gone.woff2) format('woff2')}", '<p style="font-family:Gone">Text</p>', ("font failed to load", "404")),
    "clean": ('@font-face{font-family:"Lost fallback";src:local("No Such Face 9")}.g{display:grid;grid-template-columns:1fr 1fr;gap:2rem}', f'<div class="g"><div>{WORDS}</div><div>{WORDS}</div></div>'
              '<details><summary>Only style</summary><p>Due 2027 in Georgia, whose zero is plain.</p></details>'
              '<p style="font-family:B;font-size:96px">$40,000</p><p style="font-family:\'Lost fallback\',Georgia">A missing local() stand-in is allowed.</p>'
              '<p><code style="font-family:M">0x10</code> <kbd style="font-family:M">F10</kbd> <samp style="font-family:M">200 OK</samp> '
              '<span class="mono" style="font-family:M">sha256 0f0e</span></p>', None),   # the mono face may keep its slashed zero where D-0082 allows it   # Bodoni hairlines must still read as one plain zero
}


def main():
    engine = sys.argv[1] if len(sys.argv) > 1 else "chromium"
    site = tempfile.mkdtemp(prefix="plant-")
    try:
        shutil.copy(os.path.join(os.getcwd(), "fonts", "atkinson-mono.woff2"), os.path.join(site, "m.woff2"))   # slashed zero, 3 contours
        shutil.copy(os.path.join(os.getcwd(), "fonts", "bodoni.woff2"), os.path.join(site, "b.woff2"))         # plain zero with hairlines
        for name, (css, body, _) in PLANTS.items():
            os.makedirs(os.path.join(site, name))
            with open(os.path.join(site, name, "index.html"), "w", encoding="utf-8") as f:
                f.write(PAGE.format(name=name, css=css, body=body))
        r = subprocess.run([sys.executable, os.path.join(HERE, "browser_check.py"), engine], cwd=site, capture_output=True, text=True, encoding="utf-8")
        lines = [l for l in r.stdout.splitlines() if " axe " not in l]   # axe judges the fixtures too; only the mechanical checks are under test
        bad = []
        for name, (_, _, want) in PLANTS.items():
            want = (want,) if isinstance(want, str) else want or ()
            hit = [l for l in lines if f" /{name}/:" in l]
            bad += [f"/{name}/ planted '{w}' but the check did not catch it" for w in want if not any(w in l for l in hit)]
            if not want and hit:
                bad.append(f"/{name}/ is clean but the check flagged: {hit[0]}")
            stray = [l for l in hit if want and not any(w in l for w in want)]
            if stray:
                bad.append(f"/{name}/ flagged a fault it was not planted with: {stray[0]}")
        print("\n".join(bad) or f"browser_check {engine}: every planted fault caught, the clean page passes")
        sys.exit(1 if bad else 0)
    finally:
        shutil.rmtree(site, ignore_errors=True)


if __name__ == "__main__":
    main()
