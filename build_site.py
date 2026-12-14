"""Builds the invictra.dev site from the brand generators. Run from this folder: python build_site.py"""
import io, contextlib, os, sys
BRAND = os.environ.get('INVICTRA_BRAND', r'C:\Users\rolla\keelhold-drafts\brand')  # brand generators + round12 eagle sources live outside this repo
sys.path.insert(0, BRAND)
here = os.getcwd()
os.chdir(BRAND)
with contextlib.redirect_stdout(io.StringIO()):
    import build_alive as A, build_wordmark as W
os.chdir(here)

_, WORD = W.word_svg('#E9E4DA', h=40)
_, NAV = W.word_svg('#E9E4DA', h=14)
# the hero runs the same scene as the brand page; it pauses while scrolled away
JS = (A.JS.replace("document.getElementById('replay').addEventListener", "document.getElementById('replay')?.addEventListener")
      .replace("function loop(){frame(", "let vis=true;new IntersectionObserver(e=>vis=e[0].isIntersecting).observe(document.getElementById('c'));\nfunction loop(){if(vis)frame(")
      .replace("R.setSize(innerWidth,innerHeight)", "R.setSize(innerWidth,Math.max(innerHeight,560))")
      .replace("new THREE.PerspectiveCamera(32,innerWidth/innerHeight,", "new THREE.PerspectiveCamera(32,innerWidth/Math.max(innerHeight,560),"))
MAIL = 'contact@invictra.dev'
ICONS = ('<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">'
         '<link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">')

# --- eagle assets from the round12 brand kit (eagle not redrawn here; see round12/kit.py) ---
import base64
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
R12 = os.path.join(BRAND, 'round12')
FONT = os.environ.get('INVICTRA_FONT', 'C:/Windows/Fonts/bahnschrift.ttf')
def _crop(p): im = Image.open(p).convert('RGBA'); return im.crop(im.getbbox())
def _h(im, h): return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
FULL, PAPER = _crop(os.path.join(R12, 'full_raw.png')), _crop(os.path.join(R12, 'paper_raw.png'))
APP = Image.open(os.path.join(R12, 'kit', 'app_icon.png')).convert('RGBA')
TAB = Image.open(os.path.join(R12, 'kit', 'favicon_64.png')).convert('RGBA')  # head-only, the kit's browser-tab mark
os.makedirs('img', exist_ok=True)
for s in (1, 2): _h(FULL, 32 * s).save(f'img/eagle-{32 * s}.webp', quality=80, method=6)
EW = round(FULL.width * 32 / FULL.height)
EAGLE = f'<img src="/img/eagle-32.webp" srcset="/img/eagle-32.webp 1x, /img/eagle-64.webp 2x" width="{EW}" height="32" alt="">'
TAB.save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
TAB.resize((32, 32), Image.LANCZOS).save('favicon-32.png', optimize=True)
flat = Image.new('RGBA', APP.size, (10, 12, 18, 255)); flat.alpha_composite(APP)  # iOS shows transparent corners black
flat.convert('RGB').resize((180, 180), Image.LANCZOS).save('apple-touch-icon.png', optimize=True)
for n in (192, 512): APP.resize((n, n), Image.LANCZOS).quantize(256, method=Image.Quantize.FASTOCTREE).save(f'icon-{n}.png', optimize=True)
open('site.webmanifest', 'w').write('{"name":"Invictra","short_name":"Invictra","start_url":"/","display":"browser","background_color":"#070707","theme_color":"#070707",'
                                    '"icons":[{"src":"/icon-192.png","sizes":"192x192","type":"image/png"},{"src":"/icon-512.png","sizes":"512x512","type":"image/png"}]}\n')

def navy(w, h, cy=0.36):  # same background as round12/kit.py
    bg = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(bg); S = max(w, h)
    for r in range(S, 0, -4):
        t = r / S; d.ellipse([w/2-r, h*cy-r, w/2+r, h*cy+r], fill=(int(10+24*(1-t)), int(12+28*(1-t)), int(18+40*(1-t)), 255))
    return bg.filter(ImageFilter.GaussianBlur(20))
def track(d, xy, size, fill, text, tr):
    f = ImageFont.truetype(FONT, size); x, y = xy
    for ch in text: d.text((x, y), ch, font=f, fill=fill); x += f.getlength(ch) + size * tr
    return x - size * tr
og = navy(1200, 630, 0.5); e = _h(FULL, 440); og.alpha_composite(e, (1200 - e.width - 40, 95)); d = ImageDraw.Draw(og)
x = track(d, (80, 222), 72, (232, 230, 225), 'INVICTRA', 0.32); d.rectangle([82, 322, x, 324], fill=(201, 154, 59))
track(d, (82, 342), 21, (154, 151, 143), 'EVIDENCE YOU CAN VERIFY', 0.28)
og.convert('RGB').save('og.png', optimize=True)

# badge: eagle + "EVIDENCE VERIFIABLE WITH" (outlined, so it renders the same everywhere) + the site wordmark
def outline(text, size, tr):
    f = TTFont(FONT); gs = f.getGlyphSet(); cmap = f.getBestCmap(); k = size / f['head'].unitsPerEm; x, out = 0, []
    for ch in text:
        g = cmap[ord(ch)]; pen = SVGPathPen(gs); gs[g].draw(pen)
        out.append(f'<path transform="translate({x:.2f} 0) scale({k:.5f} {-k:.5f})" d="{pen.getCommands()}"/>'); x += gs[g].width * k + size * tr
    return x - size * tr, ''.join(out)
def badge(dark):
    bg, line, ink, mute = ('#0b0c0f', '#34322d', '#E9E4DA', '#9a958c') if dark else ('#f7f6f3', '#d6d1c6', '#14161a', '#5a5852')
    buf = io.BytesIO(); _h(FULL if dark else PAPER, 88).quantize(256, method=Image.Quantize.FASTOCTREE).save(buf, 'PNG', optimize=True)  # 2x of 44px
    ew = round((FULL.width / FULL.height) * 44)
    tw, tp = outline('EVIDENCE VERIFIABLE WITH', 8, 0.16); ww, wg = W.wordmark(ink)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="224" height="60" viewBox="0 0 224 60" role="img" aria-label="Evidence verifiable with Invictra">'
            f'<rect x=".5" y=".5" width="223" height="59" rx="6" fill="{bg}" stroke="{line}"/>'
            f'<image x="10" y="8" width="{ew}" height="44" href="data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}"/>'
            f'<g fill="{mute}" transform="translate({ew + 22} 25)">{tp}</g>'
            f'<rect x="{ew + 22}" y="29.5" width="{tw:.1f}" height=".8" fill="#C9A04A"/>'
            f'<g transform="translate({ew + 22} 34) scale({tw / ww:.4f})">{wg}</g></svg>')
os.makedirs('badge', exist_ok=True)
for v in ('dark', 'light'): open(f'badge/invictra-badge-{v}.svg', 'w', encoding='utf-8').write(badge(v == 'dark'))
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(device_scale_factor=2)
    for v in ('dark', 'light'):
        pg.set_content(f'<body style="margin:0;background:transparent">{open(f"badge/invictra-badge-{v}.svg", encoding="utf-8").read()}</body>')
        pg.locator('svg').screenshot(path=f'badge/invictra-badge-{v}.png', omit_background=True)
    b.close()

STEPS = [('Day 1', 'A 45-minute call: your product, your buyers, the review in front of you.'),
         ('Days 2–5', 'We map your AI systems and their access with read-only help from your team.'),
         ('Day 6', 'You receive the report, the gaps and the evidence pack.'),
         ('Day 7', 'A walkthrough, and a short note you can send to your customer’s reviewer.')]
GETS = [('A clear picture of your AI', 'Every AI system you run and what it can reach, written for a reviewer, not for engineers.'),
        ('The gaps, before they find them', 'The questions a bank or insurer will ask, the ones you cannot answer yet, and what closes each one.'),
        ('Evidence they can check', 'A pack your customer’s reviewer can verify on their own, so the review moves on facts instead of trust.')]

html = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Invictra — security evidence for companies that build with AI</title>
<meta name="description" content="Invictra prepares AI companies for their customers’ security reviews and builds Tallyward, which proves what AI a company runs and whether its guardrails hold.">
<meta property="og:title" content="Invictra"><meta property="og:description" content="Security evidence for companies that build with AI.">
<meta property="og:image" content="https://invictra.dev/og.png"><meta property="og:url" content="https://invictra.dev/"><meta name="twitter:card" content="summary_large_image">
<meta property="og:type" content="website"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Invictra eagle with the words Evidence you can verify">
<meta name="twitter:image" content="https://invictra.dev/og.png"><meta name="theme-color" content="#070707">
{ICONS}
<style>
:root{{--bg:#070707;--ink:#E9E4DA;--mute:#9a958c;--line:#1f1e1c;--gold:#C9A04A}}
*{{box-sizing:border-box;min-width:0}}html{{scroll-behavior:smooth;scroll-padding-top:70px}}
body{{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 "Helvetica Neue",Inter,Arial,sans-serif;overflow-x:clip}}
a{{color:inherit}}nav>a:first-child{{display:flex;align-items:center;gap:12px}}.seal{{display:inline-flex;align-items:center;gap:10px}}.seal img{{height:22px;width:auto;opacity:.45}}nav{{position:fixed;inset:0 0 auto;z-index:5;display:flex;align-items:center;gap:26px;padding:16px 5vw;background:linear-gradient(#070707ee,#07070700)}}
nav .links{{margin-left:auto;display:flex;gap:22px;flex-wrap:wrap}}nav .links a{{text-decoration:none;color:var(--mute);font-size:14px}}nav .links a:hover{{color:var(--ink)}}
.hero{{position:relative;height:100svh;min-height:560px;overflow:hidden}}
#c{{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,#15151a 0%,#070707 62%)}}
#ui{{position:absolute;left:0;right:0;bottom:6vh;display:flex;flex-direction:column;align-items:center;gap:18px;padding:0 16px;text-align:center}}
#wm{{width:min(64vw,440px)}}#wm svg{{width:100%;height:auto;display:block}}
.ltr{{opacity:0;transition:opacity .9s ease calc(var(--i) * .09s)}}#wm.on .ltr{{opacity:1}}
.tag{{margin:0;color:var(--mute);font-size:16px}}
.btns{{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}}
.b{{display:inline-block;padding:12px 20px;border:1px solid #3a3630;border-radius:2px;text-decoration:none;font-size:15px}}.b.p{{background:var(--gold);color:#0b0b0b;border-color:var(--gold)}}
.b:focus-visible,a:focus-visible{{outline:2px solid var(--ink);outline-offset:3px}}
section{{padding:110px 5vw;border-top:1px solid var(--line)}}.w{{max-width:1120px;margin:auto}}
h2{{font:300 clamp(32px,4.6vw,50px)/1.08 Georgia,"Times New Roman",serif;margin:0 0 22px;max-width:22ch}}
h3{{font-size:19px;font-weight:500;margin:0 0 8px}}p{{max-width:64ch}}.mute{{color:var(--mute)}}
.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:2px;margin-top:44px}}
.card{{background:#0d0d0e;padding:30px}}.card p{{margin:0;color:var(--mute)}}
.steps{{margin-top:40px;display:grid;gap:0}}.steps div{{display:grid;grid-template-columns:120px 1fr;gap:20px;padding:18px 0;border-bottom:1px solid var(--line)}}
.steps b{{color:var(--gold);font-weight:500}}
.price{{display:flex;flex-wrap:wrap;gap:40px;align-items:flex-end;margin-top:50px}}.price .n{{font:300 72px/1 Georgia,serif;color:var(--gold)}}
.prod{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:2px;margin-top:44px}}
.prod .card{{padding:38px}}.state{{font-size:13px;color:var(--gold);margin-bottom:14px}}
code{{background:#151514;padding:3px 8px;border-radius:2px;font-size:15px}}
footer{{padding:50px 5vw;border-top:1px solid var(--line);color:var(--mute);font-size:14px;display:flex;flex-wrap:wrap;gap:24px;justify-content:space-between}}
@media(max-width:640px){{nav .links{{display:none}}.steps div{{grid-template-columns:1fr;gap:4px}}section{{padding:80px 6vw}}}}
@media (prefers-reduced-motion:reduce){{html{{scroll-behavior:auto}}.ltr{{transition:none}}}}
</style></head><body>
<nav><a href="#top" aria-label="Invictra, top">{EAGLE}{NAV}</a><div class="links"><a href="#review">Readiness report</a><a href="#products">Products</a><a href="#founder">Founder</a><a href="#contact">Contact</a></div></nav>
<header class="hero" id="top"><div id="c"></div>
<div id="ui"><div id="wm">{WORD}</div><p class="tag">Security evidence for companies that build with AI.</p>
<div class="btns"><a class="b p" href="mailto:{MAIL}?subject=20%20minutes">Book 20 minutes</a><a class="b" href="#review">Readiness report · $4,000</a></div></div></header>

<section id="review"><div class="w">
<h2>Get your AI through your customer’s security review.</h2>
<p class="mute">Banks, insurers and health providers now ask AI vendors what their AI can reach and how they know. A slide deck and a filled-in questionnaire often lead to another round of questions, and each round adds weeks. We prepare an answer the reviewer can check without taking your word for it.</p>
<div class="grid">{''.join(f'<div class="card"><h3>{a}</h3><p>{b}</p></div>' for a, b in GETS)}</div>
<div class="steps">{''.join(f'<div><b>{a}</b><span>{b}</span></div>' for a, b in STEPS)}</div>
<div class="price"><div><div class="n">$4,000</div><div class="mute">One fixed price. About a week. No subscription. You keep everything we produce.</div></div>
<div class="btns"><a class="b p" href="mailto:{MAIL}?subject=Readiness%20report">Start a report</a>
<a class="b" href="https://github.com/Keelhold/tallyward/blob/main/examples/readiness-report/readiness-report.md">Read a sample report</a></div></div>
<p class="mute" style="margin-top:30px">This is preparation, not an audit or a certification. We do not promise a result: we prepare the answer reviewers ask for.</p>
</div></section>

<section id="products"><div class="w"><h2>What we build.</h2>
<div class="prod">
<div class="card"><div class="state">Available · version 0.3.0</div><h3>Tallyward</h3>
<p>Proves what AI a company runs and whether its guardrails hold, as evidence an auditor can verify.</p>
<p style="margin-top:18px"><code>pip install tallyward</code></p>
<p class="mute" style="margin-top:18px">Free for organisations under 100 people and under $1M revenue. <a href="https://github.com/Keelhold/tallyward">Source and licence</a> · <a href="https://pypi.org/project/tallyward/">PyPI</a></p></div>
<div class="card"><div class="state">In development</div><h3>Antidote</h3>
<p>Containment for attacks that move at machine speed: it acts on stolen sign-ins and compromised machines in the minutes before a person can.</p>
<p class="mute" style="margin-top:18px">Not yet generally available. Tested in our own attack lab. <a href="mailto:{MAIL}?subject=Antidote">Ask about early access</a></p></div>
</div></div></section>

<section id="founder"><div class="w"><h2>You work with the founder.</h2>
<p><b>Sai Vignesh</b>, Founder &amp; CEO. A cloud and security engineer. Invictra exists because AI companies keep losing months in reviews they could have passed on day one. From the first call to the last page, you work with the founder directly.</p></div></section>

<section id="contact"><div class="w"><h2>Contact.</h2>
<div class="grid">
<div class="card"><h3>Work with us</h3><p><a href="mailto:{MAIL}">{MAIL}</a></p></div>
<div class="card"><h3>Report a security issue</h3><p><a href="mailto:security@invictra.dev">security@invictra.dev</a> · <a href="/.well-known/security.txt">security.txt</a></p></div>
<div class="card"><h3>Press</h3><p><a href="mailto:press@invictra.dev">press@invictra.dev</a></p></div>
</div></div></section>
<footer><span class="seal">{EAGLE}© 2026 Invictra™</span><span>invictra.dev</span></footer>
<script src="{A.CDN}/build/three.min.js"></script>
<script src="{A.CDN}/examples/js/environments/RoomEnvironment.js"></script>
<script>{JS}</script></body></html>'''
open('index.html', 'w', encoding='utf-8').write(html)

CSS = html.split('<style>')[1].split('</style>')[0]
def embed(v): return (f'<a href="https://invictra.dev/v/?id=YOUR-EVIDENCE-ID" title="Check this evidence with Invictra">'
                      f'<img src="https://invictra.dev/badge/invictra-badge-{v}.svg" width="224" height="60" alt="Evidence verifiable with Invictra"></a>')
def variant(v, label, bg):
    return (f'<div class="card"><h3>{label}</h3><div class="bx" style="background:{bg}"><img src="invictra-badge-{v}.svg" width="224" height="60" alt="Evidence verifiable with Invictra, {v} version"></div>'
            f'<p><a href="invictra-badge-{v}.svg" download>SVG</a> · <a href="invictra-badge-{v}.png" download>PNG (448×120, use at 224×60)</a></p>'
            f'<pre><code>{embed(v).replace("&", "&amp;").replace("<", "&lt;")}</code></pre></div>')
page = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Evidence badge — Invictra</title>
<meta name="description" content="A badge for your trust page that links reviewers to evidence they can verify with Invictra.">
<meta property="og:title" content="Invictra evidence badge"><meta property="og:description" content="Show reviewers where to verify your evidence.">
<meta property="og:image" content="https://invictra.dev/og.png"><meta property="og:url" content="https://invictra.dev/badge/"><meta name="twitter:card" content="summary_large_image">
<meta property="og:type" content="website"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:image" content="https://invictra.dev/og.png">
<meta name="theme-color" content="#070707">{ICONS}
<style>{CSS}
main section:first-child{{padding-top:150px;border-top:0}}.bx{{padding:28px;border-radius:2px;margin:6px 0 16px}}.bx img{{display:block;max-width:100%;height:auto}}
pre{{white-space:pre-wrap;word-break:break-all;margin:16px 0 0}}pre code{{display:block;padding:14px;font-size:13px;user-select:all}}
</style></head><body>
<nav><a href="/" aria-label="Invictra, home">{EAGLE}{NAV}</a><div class="links"><a href="/#review">Readiness report</a><a href="/#contact">Contact</a></div></nav>
<main><section><div class="w">
<h2>Evidence badge.</h2>
<p class="mute">If Invictra prepared your evidence pack, you can place this badge on your trust or security page. It links to your verify page on invictra.dev, where a reviewer can check the evidence for themselves instead of taking your word for it.</p>
<p class="mute">The badge says your evidence can be verified with Invictra. It is not a certification or an audit result, and it does not say you are secure. Please do not present it as one.</p>
<div class="prod">{variant('dark', 'For dark pages', '#0d0d0e')}{variant('light', 'For light pages', '#f2efe9')}</div>
<p class="mute" style="margin-top:30px">Replace <code>YOUR-EVIDENCE-ID</code> with the ID in your evidence pack. You can also download the file and host it yourself, so the badge makes no request to invictra.dev. Questions: <a href="mailto:{MAIL}">{MAIL}</a></p>
</div></section></main>
<footer><span class="seal">{EAGLE}© 2026 Invictra™</span><span>invictra.dev</span></footer>
</body></html>'''
open('badge/index.html', 'w', encoding='utf-8').write(page)
os.makedirs('.well-known', exist_ok=True)
open('.well-known/security.txt', 'w', encoding='utf-8').write(
    'Contact: mailto:security@invictra.dev\nExpires: 2027-12-31T23:59:59Z\nPreferred-Languages: en\nCanonical: https://invictra.dev/.well-known/security.txt\n')
open('CNAME', 'w').write('invictra.dev\n')
open('.nojekyll', 'w').write('')  # serve .well-known as-is
print('ok')
