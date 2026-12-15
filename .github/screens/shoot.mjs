// Serves the live and draft copies of the site on localhost and photographs the sections named below
// at phone and desktop width, in WebKit (the engine of Safari on iPhone and Mac).
import { webkit, devices } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const [live, draft, out] = process.argv.slice(2);
setTimeout(() => { console.log('gave up after 4 minutes'); process.exit(1); }, 240000).unref();
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.json':'application/json','.wav':'audio/wav','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const serve = (root, port) => new Promise(ok => createServer(async (q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(root, p)); r.writeHead(200, {'content-type': types[extname(p)] || 'application/octet-stream'}); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(port, ok));
await serve(live, 8101); await serve(draft, 8102);
await mkdir(out, {recursive: true});

// [page, sections, take the live copy too]
const shots = [['/preview/', ['.first', '#report', '#week', '#today', '#tools', '#founder'], false], ['/preview/security-accountability-architect/', [], false]];
const sizes = {phone: devices['iPhone 15'], desktop: {viewport: {width: 1440, height: 900}, deviceScaleFactor: 2}};
const browser = await webkit.launch();
console.log('browser up');
for (const [size, opts] of Object.entries(sizes)) {
  const ctx = await browser.newContext({...opts, reducedMotion: 'reduce'});
  for (const [path, sections, both] of shots) for (const [name, port] of both ? [['before', 8101], ['after', 8102]] : [['draft', 8102]]) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    await page.route(/eagle3d|\/vendor\//, r => r.abort());   // the live 3D eagle is not part of these shots
    console.log('open', path, size, name);
    await page.goto(`http://localhost:${port}${path}`, {waitUntil: 'load', timeout: 45000});
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => document.querySelectorAll('.rv').forEach(e => e.classList.add('in')));
    await page.addStyleTag({content: '.nav{position:absolute!important}'});   // keep the fixed bar out of section shots
    await page.waitForSelector('#ros-state:not([data-s="wait"])', {timeout: 10000}).catch(() => console.log('rosette state not set'));
    const tagp = path === '/' ? 'home' : path.replace(/\W+/g, '');
    await page.screenshot({path: join(out, `${tagp}-full-${size}-${name}.png`), fullPage: true});
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({path: join(out, `${tagp}-top-${size}-${name}.png`)});
    console.log('state:', await page.locator('#ros-state').innerText().catch(() => 'none'));
    for (const s of sections) {
      const el = page.locator(s).first();
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      const tag = (path === '/' ? '' : path.replace(/\W+/g, '') + '-') + s.replace(/\W+/g, '');
      await el.screenshot({path: join(out, `${tag}-${size}-${name}.png`)});
    }
    await page.close(); console.log('shot', path, size, name);
  }
  await ctx.close();
}
await browser.close();
console.log('done');
process.exit(0);   // the two little servers would otherwise keep running
