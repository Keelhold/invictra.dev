# Search setup at go-live

Nothing here runs until the owner writes "yes go live".

1. Build with `SEO=live RECORD_REF=gh-pages python3 tools/build_preview.py`. That drops `noindex`, sets the live
   title, description and canonical links, and keeps the structured data (Organization, Person "S.V." with the job
   title Security Accountability Architect, Occupation and DefinedTerm for the role).
2. Move the built pages to the site root, including `/security-accountability-architect/`, and replace `sitemap.xml`
   with `tools/golive/sitemap.xml`.
3. The owner adds the Google Search Console and Bing Webmaster Tools DNS TXT records in Cloudflare and signs in.
   Then submit the sitemap in both, and ask each to index `/` and `/security-accountability-architect/`.
4. Check both pages in Google's Rich Results Test and the Schema.org validator.
5. The title stays quiet on the home page: once, under the founder's signature, linking to the standard.
