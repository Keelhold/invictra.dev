"""Build /search-index.json: one entry per page section (page title, heading, anchor, text).
Run from the repo root: python3 tools/build_search.py  (tools/check.sh runs it)."""
import html, json, pathlib, re

def text(s):
    s = re.sub(r'<(script|style)\b.*?</\1>', ' ', s, flags=re.S)
    s = re.sub(r'<span class="tip"[^>]*>.*?</span>', ' ', s, flags=re.S)  # glossary popovers repeat the glossary
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()

out = []
for p in sorted(pathlib.Path('.').glob('**/index.html')):
    if p.parts[0] in ('tools', 'search'):
        continue
    src = p.read_text(encoding='utf-8')
    url = '/' + str(p.parent).strip('.') + ('/' if p.parent.name else '')
    title = text(re.search(r'<title>(.*?)</title>', src, re.S)[1]).replace(' | Invictra', '') or 'Invictra'
    main = re.search(r'<main[^>]*>(.*)</main>', src, re.S)[1]
    parts = re.split(r'(<h[12] id="[^"]+"[^>]*>.*?</h[12]>)', main, flags=re.S)
    heading, anchor = title, ''
    for chunk in parts:
        m = re.match(r'<h([12]) id="([^"]+)"[^>]*>(.*?)</h\1>', chunk, re.S)
        if m:
            heading, anchor = text(m[3]), '' if m[1] == '1' else '#' + m[2]
            continue
        t = text(chunk)
        if t:
            out.append({'url': url + anchor, 'title': title, 'heading': heading, 'text': t})
pathlib.Path('search-index.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'search-index.json: {len(out)} sections')
