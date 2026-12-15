"""Builds preview/index.html: the proposed redesign of invictra.dev, for review before anything goes live.

Steel ground, the steel eagle large, headings in Invictra's own monoline capitals, body in Instrument Sans
(SIL Open Font License, served from this site), and three calm sections. Run: python3 tools/build_preview.py
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from letters import DEFS, heading  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent

CSS = """
@font-face{font-family:"Instrument Sans";src:url(/fonts/instrument-sans-latin-400-normal.woff2) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"Instrument Sans";src:url(/fonts/instrument-sans-latin-400-italic.woff2) format("woff2");font-weight:400;font-style:italic;font-display:swap}
@font-face{font-family:"Instrument Sans";src:url(/fonts/instrument-sans-latin-500-normal.woff2) format("woff2");font-weight:500;font-display:swap}
@font-face{font-family:"Instrument Sans";src:url(/fonts/instrument-sans-latin-600-normal.woff2) format("woff2");font-weight:600;font-display:swap}
:root{--steel:#c2c8ce;--steel-hi:#d3d8dd;--plate:#e7eaed;--deep:#22272d;--ink:#0e1115;--body:#252a30;--mute:#555d66;
  --line:#a9b0b8;--red:#9b2a1b;--pearl:#e9ecef;
  --sans:"Instrument Sans",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;--mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace;
  --pad:clamp(20px,5vw,72px)}
*{box-sizing:border-box;min-width:0}
html{-webkit-text-size-adjust:100%;scroll-padding-top:80px}
body{margin:0;background:var(--plate);color:var(--body);font:17px/1.6 var(--sans);overflow-x:clip;-webkit-font-smoothing:antialiased}
p{margin:0 0 1em;max-width:58ch}
a{color:var(--ink);text-decoration-color:rgba(155,42,27,.7);text-underline-offset:.24em;text-decoration-thickness:1px}
a:hover{color:var(--red)}
:focus-visible{outline:2px solid var(--red);outline-offset:4px}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.wrap{max-width:1280px;margin:0 auto;padding:0 var(--pad)}
.caps{display:block;line-height:0}
.cw{height:1em;margin:0 .42em .36em 0;fill:none;stroke:currentColor;stroke-width:6;stroke-linejoin:miter;stroke-miterlimit:12;overflow:visible;vertical-align:top}
h1,h2{margin:0;color:var(--ink);font-weight:400}
h1{font-size:clamp(24px,2.5vw,36px)}
h2{font-size:clamp(20px,1.9vw,26px)}
.num{font-variant-numeric:tabular-nums lining-nums}
.kicker{font:500 13px/1.4 var(--sans);color:var(--mute);margin:0 0 18px}

/* bar */
.bar{position:absolute;inset:0 0 auto;z-index:5}
.bar .draft-tag{font-size:12px;color:var(--mute);border:1px solid var(--line);padding:3px 8px;border-radius:2px}
.bar .wrap{display:flex;align-items:center;gap:28px;height:76px}
.brand{display:flex;align-items:center;gap:12px;color:var(--ink);text-decoration:none}
.brand svg{height:12px;width:auto}
.bar nav{margin-left:auto;display:flex;gap:26px}
.bar nav a{font-size:14px;color:var(--body);text-decoration:none}.bar nav a:hover{color:var(--ink)}
.bar .to{font-size:14px;font-weight:500}
.bar .draft-tag,.bar nav a{white-space:nowrap}

/* first screen: the steel field and the eagle */
.first{background:linear-gradient(180deg,var(--steel-hi),var(--steel) 70%);border-bottom:1px solid var(--line);position:relative;overflow:hidden}
.first>.wrap{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,6fr);align-items:end;column-gap:clamp(20px,4vw,64px);min-height:min(92svh,860px);padding-top:120px}
.first .copy{align-self:center;padding-bottom:clamp(40px,8vh,96px)}
.lead{font-size:clamp(18px,1.4vw,20px);line-height:1.55;color:var(--body);max-width:40ch;margin:28px 0 30px}
.acts{display:flex;flex-wrap:wrap;gap:12px 28px;align-items:center;margin:0}
.btn{display:inline-block;background:var(--ink);color:var(--pearl);text-decoration:none;padding:14px 22px;font-weight:500;font-size:15px;border-radius:2px}
.btn:hover{background:#2b3138;color:#fff}
.eagle{position:relative;margin:0;align-self:end;display:flex;justify-content:center}
.eagle img{display:block;width:min(100%,640px);height:auto;margin-bottom:-2%;filter:drop-shadow(0 24px 30px rgba(14,17,21,.28))}
.eagle figcaption{position:absolute;right:0;bottom:24px;font-size:12px;color:var(--mute);max-width:16em;text-align:right}

/* the three sections */
.sec{padding:clamp(64px,9vw,128px) 0;border-bottom:1px solid #cfd4d9}
.sec .wrap{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,8fr);column-gap:clamp(24px,5vw,80px);row-gap:28px}
.sec h2{grid-column:1}
.sec .body{grid-column:2}
.terms{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-top:1px solid var(--ink);margin:36px 0 0}
.terms div{padding:14px 16px 0 0}
.terms dt{font-size:13px;color:var(--mute)}.terms dd{margin:4px 0 0;color:var(--ink);font-size:19px}
.doc{margin:40px 0 0;background:#fbfbfa;border:1px solid #c9ced3;box-shadow:0 1px 2px rgba(14,17,21,.08),0 18px 40px -22px rgba(14,17,21,.35);padding:clamp(20px,2.6vw,34px);font-size:14px;line-height:1.55}
.doc p{max-width:none}
.doc-cap{font-size:13px;color:var(--mute);margin:40px 0 -28px}
.doc-h{font-weight:600;font-size:17px;color:var(--ink);margin:0 0 4px}
.doc-meta{font-size:12.5px;color:var(--mute)}
.doc-sum{border-left:2px solid var(--ink);padding:8px 0 8px 14px;color:var(--ink)}
.doc table{width:100%;border-collapse:collapse;font-size:13px;margin:0 0 14px}
.doc th{text-align:left;font-weight:500;color:var(--mute);border-bottom:1px solid var(--ink);padding:4px 10px 4px 0}
.doc td{border-bottom:1px solid #d9dde1;padding:6px 10px 6px 0;vertical-align:top}.doc td:first-child{font:12px var(--mono);white-space:nowrap}
.crit{color:var(--red);font-weight:600}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:clamp(24px,4vw,56px);border-top:1px solid var(--ink)}
.two article{padding-top:18px}
.two h3{margin:0 0 4px;font:600 19px/1.3 var(--sans);color:var(--ink)}
.state{font-size:13px;color:var(--mute);margin:0 0 14px}
.inst{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px}.cmd{font:14px var(--mono);color:var(--ink);background:var(--steel-hi);padding:6px 10px}
.note-open{font-size:clamp(20px,1.6vw,23px);line-height:1.45;color:var(--ink);max-width:30ch}
.sign{display:inline-block;margin-top:2em;padding:14px 90px 0 0;border-top:1px solid var(--ink);position:relative}
.sign p{margin:0}.sig-name{font-size:24px;letter-spacing:.06em;color:var(--ink)}
.sig-role{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--mute)}
.wax{position:absolute;right:0;top:-37px;width:78px;height:74px;border-radius:52% 48% 50% 47%/49% 53% 46% 51%;
  background:radial-gradient(circle at 38% 32%,#c4473a,#8f2a1d 55%,#5e170f);box-shadow:0 2px 3px rgba(60,10,5,.45),inset 0 -3px 6px rgba(0,0,0,.25);
  display:grid;place-items:center;font:600 30px/1 Georgia,serif;color:#7a2015;text-shadow:1px 1px 0 rgba(255,190,170,.35),-1px -1px 0 rgba(40,0,0,.45)}
.wax::before{content:"";position:absolute;inset:9px;border-radius:50%;border:1px solid rgba(60,8,4,.45);box-shadow:1px 1px 0 rgba(255,190,170,.25)}
.addr{margin:36px 0 0;border-top:1px solid var(--ink)}.addr div{display:grid;grid-template-columns:minmax(0,14em) 1fr;padding:10px 0;border-bottom:1px solid #cfd4d9}
.addr dt{color:var(--mute)}.addr dd{margin:0}
footer{background:var(--deep);color:#b9c0c7;font-size:14px;padding:40px 0}
footer .wrap{display:flex;flex-wrap:wrap;gap:12px 28px;align-items:center}footer a{color:var(--pearl)}

@media (max-width:900px){
  .bar nav a:not(.to){display:none}
  .bar .wrap{gap:14px;height:64px}.bar .draft-tag{font-size:11px;padding:2px 6px}
  .first>.wrap{grid-template-columns:1fr;min-height:0;padding-top:84px}
  .eagle{order:-1}.eagle img{width:min(72vw,340px);margin-bottom:0}.eagle figcaption{display:none}
  .first .copy{padding:8px 0 56px}
  .sec .wrap{grid-template-columns:1fr}.sec h2,.sec .body{grid-column:1}
  .terms{grid-template-columns:repeat(2,minmax(0,1fr))}.terms div{padding-bottom:14px}
  .two{grid-template-columns:1fr}.two article+article{border-top:1px solid #cfd4d9;margin-top:24px}
  .addr div{grid-template-columns:1fr}
  .doc td:nth-child(4),.doc th:nth-child(4){display:none}
}
"""

WORDMARK = (ROOT / "index.html").read_text(encoding="utf-8").split('<symbol id="wordmark"', 1)[1].split("</symbol>", 1)[0]


def page() -> str:
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Invictra: proposed redesign (draft, not live)</title>
<meta name="robots" content="noindex,nofollow">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="preload" href="/fonts/instrument-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>{CSS}</style></head><body>
{DEFS}
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="wordmark"{WORDMARK}</symbol></svg>

<main id="top">
<section class="first"><header class="bar"><div class="wrap"><a class="brand" href="#top" aria-label="Invictra"><img src="/img/seal.svg" width="30" height="30" alt=""><svg viewBox="0 0 432 60" width="94" height="13" aria-hidden="true"><use href="#wordmark"/></svg></a><span class="draft-tag">Draft, not live</span><nav aria-label="Main"><a href="#report">The report</a><a href="#build">What we build</a><a class="to" href="#write">Write to S.V.</a></nav></div></header><div class="wrap">
<div class="copy">
{heading("h1", "Get your AI through your customer’s security review.")}
<p class="lead">Banks, insurers and health providers now ask AI vendors what their AI can reach and how they know. We prepare an answer the reviewer can check without taking your word for it.</p>
<p class="acts"><a class="btn" href="#write">Ask for twenty minutes</a><a href="#report">See what the report holds</a></p>
</div>
<figure class="eagle"><img src="/img/seal-eagle.webp" width="1000" height="1000" alt="The Invictra eagle, in brushed steel, holding a key"><figcaption>The seal on every page checks that the page reached you unchanged.</figcaption></figure>
</div></section>

<section class="sec" id="report"><div class="wrap">
{heading("h2", "The readiness report")}
<div class="body">
<p class="note-open">A slide deck and a filled-in questionnaire rarely settle a reviewer’s questions. Each round of follow-up adds weeks, and the deal waits.</p>
<p>In about a week we map every AI system you run and what it can reach, list the questions a bank or insurer will ask that you cannot answer yet with what closes each one, and hand over evidence your customer’s reviewer can verify on their own.</p>
<dl class="terms"><div><dt>Price</dt><dd class="num">$12,500</dd></div><div><dt>Time</dt><dd>About a week</dd></div><div><dt>Subscription</dt><dd>None</dd></div><div><dt>Ownership</dt><dd>Yours</dd></div></dl>
<p class="doc-cap">From our sample report, for a demo company. Every line below is quoted from it.</p>
<div class="doc">
<p class="doc-h">AI agent governance readiness: acme-demo</p>
<p class="doc-meta">Data as of 2026-12-10. Generated by tallyward 0.2.0 from an offline scan of exported platform configuration (no live cloud access).</p>
<p class="doc-sum">40 AI assets on 6 platform(s): 15 agents, 3 ghost-agent candidate(s), 6 agent(s) without an active owner. 9 of 11 controls fail (6 high or critical); 16 risk(s) in the register.</p>
<table><thead><tr><th scope="col">Id</th><th scope="col">Severity</th><th scope="col">Risk</th><th scope="col">Asset</th></tr></thead><tbody>
<tr><td>R-001</td><td><span class="crit">critical</span></td><td>Ghost agent candidate</td><td>Finance reconciliation agent</td></tr>
<tr><td>R-005</td><td>high</td><td>Unverified MCP server on an agent that can write</td><td>release-notes</td></tr>
<tr><td>R-007</td><td>high</td><td>Code execution without human approval</td><td>claims-triage</td></tr></tbody></table>
<p style="margin:0"><a href="https://github.com/Keelhold/tallyward/blob/main/examples/readiness-report/readiness-report.md">Read the whole sample report</a></p>
</div>
<p style="margin-top:22px;font-size:14px;color:var(--mute)">This is preparation, not an audit or a certification. We do not promise a result: we prepare the answer reviewers ask for.</p>
</div></div></section>

<section class="sec" id="build"><div class="wrap">
{heading("h2", "What we build")}
<div class="body"><div class="two">
<article><h3>Tallyward</h3><p class="state">Available, version 0.3.0. Free for organizations under 100 people and under $1M revenue.</p>
<p>Proves what AI a company runs and whether its guardrails hold, as evidence an auditor can verify.</p>
<p class="inst"><code class="cmd">pip install tallyward</code><a href="https://github.com/Keelhold/tallyward">Source and license</a></p></article>
<article><h3>Antidote</h3><p class="state">In development. Tested in our own attack lab, not yet generally available.</p>
<p>Contains attacks that move at machine speed: it acts on stolen sign-ins and compromised machines in the minutes before a person can.</p>
<p><a href="#write">Ask about early access</a></p></article>
</div></div></div></section>

<section class="sec" id="write"><div class="wrap">
{heading("h2", "From the founder")}
<div class="body">
<p class="note-open">You will work with me from the first call to the last page.</p>
<p>I am a cloud and security engineer. I started Invictra because AI companies lose months in security reviews that turn on questions they could have answered in the first week. A report from us should answer those questions before they are asked, and hold up without us in the room.</p>
<div class="sign"><p class="sig-name">S.V.</p><p class="sig-role">Founder, Invictra</p><span class="wax" role="img" aria-label="The Invictra seal">I</span></div>
<dl class="addr"><div><dt>To work with us</dt><dd>contact at invictra dot dev</dd></div><div><dt>To report a security issue</dt><dd>security at invictra dot dev</dd></div><div><dt>For the press</dt><dd>press at invictra dot dev</dd></div></dl>
</div></div></section>
</main>
<footer><div class="wrap"><span>© 2026 Invictra</span><a href="/.well-known/security.txt">security.txt</a><a href="/badge/">Evidence badge</a></div></footer>
</body></html>
"""


if __name__ == "__main__":
    out = ROOT / "preview" / "index.html"
    out.write_text(page(), encoding="utf-8")
    print(out, out.stat().st_size, "bytes")
