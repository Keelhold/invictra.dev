#!/bin/sh
# Tell IndexNow (Bing, Yandex, Seznam, Naver and others) which pages changed. Run by hand AFTER publishing.
# usage: tools/indexnow.sh [path ...]     e.g. tools/indexnow.sh / /report/      (no arguments: every page in sitemap.xml)
# The key below is public by design; https://invictra.dev/40e38c8a652870348afbb9edc462b95b.txt must serve the same key.
set -eu
KEY=40e38c8a652870348afbb9edc462b95b
cd "$(dirname "$0")/.."
if [ $# -eq 0 ]; then set -- $(sed -n 's#.*<loc>https://invictra.dev\([^<]*\)</loc>.*#\1#p' sitemap.xml); fi
urls=$(for p in "$@"; do printf '"https://invictra.dev%s",' "$p"; done | sed 's/,$//')
curl -sS -o /dev/null -w "IndexNow HTTP %{http_code}\n" -X POST https://api.indexnow.org/indexnow \
  -H 'Content-Type: application/json; charset=utf-8' \
  --data "{\"host\":\"invictra.dev\",\"key\":\"$KEY\",\"keyLocation\":\"https://invictra.dev/$KEY.txt\",\"urlList\":[$urls]}"
