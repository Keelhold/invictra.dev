"""Build /notes/feed.xml (Atom) from the dated sections of /notes/. Run from the repo root."""
import html, pathlib, re, datetime

src = pathlib.Path('notes/index.html').read_text(encoding='utf-8')
main = re.search(r'<main[^>]*>(.*)</main>', src, re.S)[1]
entries = []
for m in re.finditer(r'<h2 id="([^"]+)">(.*?)</h2>(.*?)</section>', main, re.S):
    head = html.unescape(re.sub(r'<[^>]+>', '', m[2]))
    date_s, title = head.split(':', 1)
    day = datetime.datetime.strptime(date_s.strip(), '%B %d, %Y').date().isoformat()
    body = re.sub(r'<p class="note">.*?</p>', '', m[3], flags=re.S).strip()
    body = re.sub(r'href="/', 'href="https://invictra.dev/', body)
    entries.append((day, m[1], title.strip(), body))
assert entries, 'no dated notes found'
updated = max(e[0] for e in entries) + 'T00:00:00Z'
esc = lambda s: html.escape(s, quote=True)
xml = ['<?xml version="1.0" encoding="utf-8"?>', '<feed xmlns="http://www.w3.org/2005/Atom">',
       '<title>Invictra notes</title>', '<id>https://invictra.dev/notes/</id>',
       '<link rel="alternate" type="text/html" href="https://invictra.dev/notes/"/>',
       '<link rel="self" type="application/atom+xml" href="https://invictra.dev/notes/feed.xml"/>',
       f'<updated>{updated}</updated>', '<author><name>Invictra</name></author>']
for day, anchor, title, body in entries:
    xml += ['<entry>', f'<title>{esc(title)}</title>', f'<id>tag:invictra.dev,{day}:notes/{anchor}</id>',
            f'<link rel="alternate" type="text/html" href="https://invictra.dev/notes/#{anchor}"/>',
            f'<published>{day}T00:00:00Z</published>', f'<updated>{day}T00:00:00Z</updated>',
            f'<content type="html">{esc(body)}</content>', '</entry>']
xml.append('</feed>')
pathlib.Path('notes/feed.xml').write_text('\n'.join(xml) + '\n', encoding='utf-8')
print(f'notes/feed.xml: {len(entries)} entries')
