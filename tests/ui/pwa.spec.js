import { createServer } from 'node:http';
import { Script } from 'node:vm';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, startServer, openApp } from './helpers.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = ROOT + 'dist/calc12c-v0.1.0.html';
let server, browser;
before(async () => {
  server = await startServer();
  browser = await chromium.launch();
  execFileSync('node', ['scripts/build.js'], { cwd: ROOT, stdio: 'pipe' });
});
after(async () => {
  await browser.close();
  await server.close();
});

async function tap(page, seq) {
  for (const tok of seq.split(/\s+/).filter(Boolean)) {
    const ids = /^\d+(\.\d+)?$/.test(tok) ? [...tok].map((c) => (c === '.' ? 'dot' : c)) : [tok];
    for (const id of ids) await page.locator(`button.key[data-id="${id}"]`).click({ force: true });
  }
}
const digits = (p) => p.locator('.display .digits').innerText();

test('área segura: viewport-fit=cover e env(safe-area-inset-*) nos quatro lados', async () => {
  const html = readFileSync(ROOT + 'src/ui/index.html', 'utf8');
  assert.match(html, /viewport-fit=cover/);
  const css = readFileSync(ROOT + 'src/ui/layout.css', 'utf8');
  for (const lado of ['top', 'right', 'bottom', 'left']) assert.match(css, new RegExp(`env\\(safe-area-inset-${lado}`));
});

test('manifest: nome Calc RPN, tela cheia, sem "HP", ícones existentes', async () => {
  const m = JSON.parse(readFileSync(ROOT + 'src/ui/manifest.webmanifest', 'utf8'));
  assert.equal(m.name, 'Calc RPN');
  assert.equal(m.display, 'standalone');
  assert.ok(!/\bHP\b/i.test(JSON.stringify(m)), 'o nome "HP" não pode aparecer');
  assert.ok(m.icons.length >= 2);
  for (const ic of m.icons) assert.ok(existsSync(ROOT + 'src/ui/' + ic.src), ic.src);
});

test('PWA: com a rede desligada o app abre e calcula (service worker)', async () => {
  const app = await openApp(browser, server.url);
  const p = app.page;
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); // agora controlada pelo service worker
  await p.waitForSelector('button.key');
  await app.context.setOffline(true);
  await p.reload();
  await p.waitForSelector('button.key');
  await tap(p, '2 enter 3 plus');
  assert.equal(await digits(p), '5,00');
  assert.deepEqual(app.errors.filter((e) => !/net::ERR|Failed to load/i.test(e)), []);
  await app.close();
});

test('build: gera dist/calc12c-v0.1.0.html único, sem módulos externos nem rede', async () => {
  assert.ok(existsSync(DIST));
  const html = readFileSync(DIST, 'utf8');
  assert.ok(!/<script[^>]+src=/i.test(html), 'script externo');
  assert.ok(!/<link[^>]+rel=["']stylesheet/i.test(html), 'css externo');
  assert.ok(!/^\s*import\s.+from/m.test(html), 'import residual');
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), 'URL de rede no HTML');
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /name="theme-color"/);
  assert.match(html, /rel="manifest"/);
  assert.ok(statSync(DIST).size < 700_000, 'arquivo grande demais');
});

test('build: o Chromium lê o manifest embutido sem erros, com os ícones de 192 e 512', async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(server.url + '/dist/calc12c-v0.1.0.html');
  const cdp = await ctx.newCDPSession(page);
  const { errors, data } = await cdp.send('Page.getAppManifest');
  assert.deepEqual(errors, []);
  const m = JSON.parse(data);
  const base = JSON.parse(readFileSync(ROOT + 'src/ui/manifest.webmanifest', 'utf8'));
  for (const k of ['name', 'short_name', 'description', 'lang', 'display', 'orientation', 'background_color', 'theme_color']) assert.equal(m[k], base[k], k);
  assert.deepEqual(m.icons.map((i) => i.sizes), ['192x192', '512x512']);
  for (const [i, f] of [[0, 'icon-192.png'], [1, 'icon-512.png']]) assert.equal(m.icons[i].src, 'data:image/png;base64,' + readFileSync(ROOT + 'src/ui/' + f).toString('base64'));
  await ctx.close();
});

test('build: nada é codificado em base64 duas vezes e o arquivo não leva quebras de linha do Windows', () => {
  const html = readFileSync(DIST, 'utf8');
  assert.ok(!html.includes('data:application/manifest+json;base64,'), 'manifest em base64 por cima dos ícones em base64');
  assert.ok(!html.includes('\r'), 'sobrou CR no arquivo gerado');
});

test('arquivo gerado abre por file:// e passa o cenário do financiamento, sem usar a rede', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  const rede = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => !/^(file|data|blob):/.test(r.url()) && rede.push(r.url()));
  await page.goto(pathToFileURL(DIST).href);
  await page.waitForSelector('button.key');
  await tap(page, 'f xy g 8 30 g n 6 g i 200000 pv pmt');
  assert.equal(await digits(page), '-1.199,10');
  await tap(page, 'g 7 pmt');
  assert.equal(await digits(page), '-1.193,14'); // BEGIN não interrompe o 'acabou de guardar': recalcula com pagamento antecipado
  assert.deepEqual(errors, []);
  assert.deepEqual(rede, []);
  await ctx.close();
});

test('arquivo gerado funciona com a rede desligada e em horizontal', async () => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, offline: true });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(DIST).href);
  await page.waitForSelector('button.key');
  const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.keys')).gridTemplateColumns.split(' ').length);
  assert.equal(cols, 10);
  await tap(page, '3 enter 4 plus');
  assert.equal(await digits(page), '7,00');
  assert.equal(await page.locator('.mem').isVisible(), true);
  await ctx.close();
});

test('arquivo gerado abre por file:// e calcula na 16C (inteiros de 64 bits, sem erro de módulo)', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(DIST).href);
  await page.waitForFunction(() => window.calc12c);
  await page.evaluate(() => window.calc12c.setProfile('16c'));
  await tap(page, 'dec 2 5 5 hex');
  assert.equal(await digits(page), 'FF h');
  await tap(page, 'dec 3 2 7 6 7 enter 2 times');
  assert.equal(await digits(page), '32766 d');
  assert.deepEqual(errors, []);
  await ctx.close();
});

// O que vai para o GitHub Pages (dist/ com o index.html que o workflow cria), servido como lá.
const PUBLICADO = 'calc12c-v0.1.0.html';
const NO_AR = { 'index.html': PUBLICADO, [PUBLICADO]: PUBLICADO, 'sw.js': 'sw.js', 'manifest.webmanifest': 'manifest.webmanifest', 'icon-192.png': 'icon-192.png', 'icon-512.png': 'icon-512.png', 'icon-maskable-512.png': 'icon-maskable-512.png' };
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png' };
async function servirPublicado() {
  const s = createServer((req, res) => {
    const name = new URL(req.url, 'http://x').pathname.replace(/^\/calc12c\//, '') || 'index.html';
    if (!Object.hasOwn(NO_AR, name)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TIPOS[name.split('.').pop()] });
    res.end(readFileSync(ROOT + 'dist/' + NO_AR[name]));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${s.address().port}/calc12c/`, close: () => new Promise((ok) => s.close(ok)) };
}

test('publicado: dist/sw.js é JavaScript válido', () => {
  assert.doesNotThrow(() => new Script(readFileSync(ROOT + 'dist/sw.js', 'utf8')));
});

test('publicado: o service worker instala e o app abre e calcula com a rede desligada', async () => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const site = await servirPublicado();
  try { // mesmo falhando, o servidor fecha: senão o teste fica pendurado
    const page = await context.newPage();
    await page.goto(site.url);
    const pronto = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((ok) => setTimeout(() => ok(false), 10000))]));
    assert.equal(pronto, true, 'o service worker não instalou');
    await page.reload(); // agora controlada por ele
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('button.key', { timeout: 10000 });
    for (const id of ['2', 'enter', '3', 'plus']) await page.locator(`button.key[data-id="${id}"]`).click();
    assert.equal(await page.locator('.digits').innerText(), '5,00');
  } finally {
    await context.close();
    await site.close();
  }
});
