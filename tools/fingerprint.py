"""Run after any edit, from the repo root: python3 tools/fingerprint.py
1. sets each integrity="..." in the pages to the SHA-384 of the file it points at;
2. writes page-fingerprint.json with the SHA-256 of each page's final HTML (what js/proof.js compares against)."""
import base64, hashlib, json, pathlib, re, datetime

PAGES = {"/" + str(p.parent).strip(".") + ("/" if p.parent.name else ""): str(p) for p in sorted(pathlib.Path(".").glob("**/index.html"))}
ref = re.compile(r'((?:href|src)="/([^"]+)" integrity=")[^"]*(")')
out = {}
for url, path in PAGES.items():
    p = pathlib.Path(path)
    html = ref.sub(lambda m: m[1] + "sha384-" + base64.b64encode(hashlib.sha384(pathlib.Path(m[2]).read_bytes()).digest()).decode() + m[3],
                   p.read_text(encoding="utf-8"))
    assert "SRI:" not in html, path
    p.write_text(html, encoding="utf-8")
    out[url] = hashlib.sha256(p.read_bytes()).hexdigest()
built = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
pathlib.Path("page-fingerprint.json").write_text(json.dumps({
    "about": "SHA-256 of each page's HTML exactly as published (this file is not included). See https://invictra.dev/limits/#page-fingerprint.",
    "built": built, "pages": out, "registry": None}, indent=1) + "\n")
print(json.dumps(out, indent=1))
