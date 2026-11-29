import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, openApp } from './helpers.js';

let server, browser;
before(async () => {
  server = await startServer();
  browser = await chromium.launch();
});
after(async () => {
  await browser.close();
  await server.close();
});

test('Configurações > Manual abre o manual dentro do app; ✕ e ON fecham', async () => {
  const app = await openApp(browser, server.url, { width: 360, height: 740 });
  const p = app.page;
  await p.locator('button.key[data-id="on"]').click();
  await p.locator('.open-manual').click();
  const manual = p.locator('.manual');
  assert.equal(await manual.isVisible(), true);
  assert.match(await manual.innerText(), /manual curto/i);
  assert.ok((await manual.locator('table').count()) >= 5);
  assert.match(await manual.innerText(), /docs\/MANUAL\.md/);
  // nada passa da largura da tela
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await manual.locator('.m-close').click();
  assert.equal(await manual.isVisible(), false);
  await p.evaluate(() => window.calc12c.manual.open());
  await p.evaluate(() => window.calc12c.onTap());
  assert.equal(await manual.isVisible(), false);
  assert.deepEqual(app.errors, []);
  await app.close();
});
