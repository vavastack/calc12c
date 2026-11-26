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

const bs = (p) => p.evaluate(() => window.calc12c.setProfile('bs'));
const out = (p, id) => p.locator(`.bs [data-out="${id}"]`).innerText();
async function fill(p, values = { s: '42', k: '40', t: '0,5', r: '10', v: '20' }) {
  for (const [k, v] of Object.entries(values)) await p.locator(`.bs input[name="${k}"]`).fill(v);
}
const open = async (viewport) => {
  const app = await openApp(browser, server.url, viewport);
  await bs(app.page);
  return app;
};

test('BS: o formulário substitui o teclado e o visor; campos vazios pedem dados', async () => {
  const app = await open();
  const p = app.page;
  assert.equal(await p.locator('.bs').isVisible(), true);
  for (const sel of ['.keys', '.display', '.drawer-handle']) assert.equal(await p.locator(sel).isVisible(), false, sel);
  assert.equal((await p.locator('.brand .badge .model').innerText()).trim(), 'BS');
  assert.equal(await out(p, 'call-price'), '—');
  assert.match(await p.locator('.bs .bs-error').innerText(), /preço do ativo/i);
  assert.deepEqual(app.errors, []);
  await app.close();
});

test('BS: digitar calcula na hora, com situação, valores, setas, passo a passo e gregas', async () => {
  const app = await open();
  const p = app.page;
  await fill(p); // digitação com o teclado do PC: o app não pode engolir os números
  assert.equal(await p.locator('.bs input[name="s"]').inputValue(), '42');
  assert.equal(await out(p, 'call-price'), '4,76');
  assert.equal(await out(p, 'put-price'), '0,81');
  assert.equal(await out(p, 'call-money'), 'dentro do dinheiro');
  assert.equal(await out(p, 'put-money'), 'fora do dinheiro');
  assert.equal(await out(p, 'call-intrinsic'), '2,00');
  assert.equal(await out(p, 'call-time'), '2,76');
  assert.equal(await out(p, 'f-k-call'), '↓');
  assert.equal(await out(p, 'f-k-put'), '↑');
  assert.equal(await p.locator('.bs [data-out="d1"]').isVisible(), false); // recolhido
  await p.locator('.bs .bs-steps summary').click();
  assert.equal(await out(p, 'd1'), '0,7693');
  assert.equal(await out(p, 'nd2'), '0,7349');
  await p.locator('.bs .bs-greeks summary').click();
  assert.equal(await out(p, 'call-delta'), '0,7791');
  assert.equal(await p.locator('.bs .bs-error').isVisible(), false);
  assert.deepEqual(app.errors, []);
  await app.close();
});

test('BS: digitar tecla por tecla funciona e o prazo em dias úteis dá o mesmo resultado', async () => {
  const app = await open();
  const p = app.page;
  await fill(p, { s: '42', k: '40', r: '10', v: '20' });
  await p.locator('.bs input[name="t"]').pressSequentially('126');
  await p.locator('.bs select[name="unit"]').selectOption('bus');
  assert.equal(await out(p, 'call-price'), '4,76');
  await app.close();
});

test('BS: recarregar mantém os dados; trocar de modelo guarda as duas memórias; US muda o separador', async () => {
  const app = await open();
  const p = app.page;
  await fill(p);
  await p.reload();
  await p.waitForSelector('.bs input[name="s"]');
  assert.equal(await out(p, 'call-price'), '4,76');
  await p.evaluate(() => window.calc12c.setProfile('12c'));
  assert.equal(await p.locator('.bs').count(), 0);
  assert.equal(await p.locator('.keys').isVisible(), true);
  await p.locator('button.key[data-id="7"]').click();
  assert.equal(await p.locator('.display .digits').innerText(), '7');
  await bs(p);
  assert.equal(await p.locator('.bs input[name="t"]').inputValue(), '0,5');
  await p.locator('.bs .fmt-toggle').click();
  assert.equal(await p.locator('.bs input[name="t"]').inputValue(), '0.5');
  assert.equal(await out(p, 'call-price'), '4.76');
  assert.deepEqual(app.errors, []);
  await app.close();
});

test('BS: os botões abrem as configurações e o verso, que cita o programa e não tem Executar', async () => {
  const app = await open();
  const p = app.page;
  await p.locator('.bs .bs-menu').click();
  assert.equal(await p.locator('.settings').isVisible(), true);
  await p.locator('.settings-close').click();
  await p.locator('.bs .bs-guide').click();
  assert.equal(await p.locator('.verso').isVisible(), true);
  assert.match(await p.locator('.verso').innerText(), /1\.9\.4/);
  assert.equal(await p.locator('.verso [data-run]').count(), 0);
  assert.ok(!/pilha RPN/.test(await p.locator('.verso-hint').innerText()));
  assert.deepEqual(app.errors, []);
  await app.close();
});

for (const [nome, viewport] of [['320 px', { width: 320, height: 640 }], ['deitado', { width: 844, height: 390 }]]) {
  test(`BS: cabe em ${nome} sem rolagem lateral e o formulário rola até o fim`, async () => {
    const app = await open(viewport);
    const p = app.page;
    await fill(p);
    const m = await p.evaluate(() => {
      const el = document.querySelector('.bs');
      el.scrollTop = el.scrollHeight;
      const last = el.lastElementChild.getBoundingClientRect();
      return { lado: el.scrollWidth - el.clientWidth, doc: document.documentElement.scrollWidth - window.innerWidth, fim: last.bottom - window.innerHeight };
    });
    assert.ok(m.lado <= 0 && m.doc <= 0, JSON.stringify(m));
    assert.ok(m.fim <= 1, JSON.stringify(m));
    const titulo = await p.locator('.brand .title .l1').boundingBox();
    assert.ok(titulo.x >= 0 && titulo.x + titulo.width <= viewport.width, JSON.stringify(titulo)); // o nome do modelo aparece
    await app.close();
  });
}
