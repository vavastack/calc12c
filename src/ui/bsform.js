// Tela do perfil Black-Scholes: formulário e resultados. Entra no lugar do visor e do teclado.
// Os campos são montados uma vez (para não perder o foco ao digitar); a cada mudança só os resultados são reescritos.
import { formatNumber } from '../engine/number.js';

const FIELDS = [
  ['s', 'Preço do ativo (S)'], ['k', 'Preço de exercício (K)'], ['t', 'Prazo (T)'],
  ['r', 'Taxa livre de risco, % a.a. (contínua)'], ['v', 'Volatilidade, % a.a.'], ['q', 'Dividendos, % a.a. (opcional)'],
];
const MONEY = { itm: 'dentro do dinheiro', atm: 'no dinheiro', otm: 'fora do dinheiro' };
const ARROW = { 1: '↑', 0: '=', '-1': '↓' };
const FACTORS = [['s', 'Preço do ativo'], ['k', 'Preço de exercício'], ['r', 'Taxa de juros'], ['t', 'Prazo'], ['v', 'Volatilidade']];
const GREEKS = [['delta', 'Delta'], ['gamma', 'Gama'], ['vega', 'Vega (1 p.p.)'], ['theta', 'Teta (1 dia corrido)'], ['rho', 'Rô (1 p.p.)']];

const out = (id) => `<output data-out="${id}">—</output>`;
const table = (rows) => '<table><thead><tr><th></th><th>Call</th><th>Put</th></tr></thead><tbody>' +
  rows.map(([label, a, b]) => `<tr><th scope="row">${label}</th><td>${out(a)}</td><td>${out(b)}</td></tr>`).join('') + '</tbody></table>';
const pair = (id, label) => [label, 'call-' + id, 'put-' + id];

export function mountForm(ctx) {
  const el = document.createElement('section');
  el.className = 'bs';
  el.setAttribute('aria-label', 'Calculadora de opções Black-Scholes');
  el.innerHTML =
    '<div class="bs-bar"><button type="button" class="bs-menu">≡ Menu</button><button type="button" class="bs-guide">Verso</button>' +
    '<button type="button" class="fmt-toggle" aria-label="Alternar formato dos números (pt-BR / en-US)"></button></div>' +
    '<form class="bs-card bs-inputs" autocomplete="off" novalidate>' +
    FIELDS.map(([name, label]) => {
      const input = `<input name="${name}" inputmode="${name === 'r' ? 'text' : 'decimal'}" maxlength="20">`; // o juro pode ser negativo
      const unit = name === 't' ? '<select name="unit" aria-label="Unidade do prazo"><option value="year">anos</option><option value="bus">dias úteis</option><option value="cal">dias corridos</option></select>' : '';
      return `<label class="bs-field"><span>${label}</span><span class="bs-row">${input}${unit}</span></label>`;
    }).join('') + '</form>' +
    '<p class="bs-error" role="status"></p>' +
    '<div class="bs-card bs-result" aria-live="polite"><h3>Resultado</h3>' +
    table([pair('price', 'Prêmio'), pair('money', 'Situação'), pair('intrinsic', 'Valor intrínseco'), pair('time', 'Valor no tempo')]) +
    '<small class="bs-note"></small></div>' +
    '<div class="bs-card"><h3>Se aumentar…</h3>' + table(FACTORS.map(([f, l]) => [l, `f-${f}-call`, `f-${f}-put`])) +
    '<small>Cada seta muda um fator por vez, com os seus números. Na put europeia, e na call com dividendos, o efeito do prazo pode ir para qualquer lado.</small></div>' +
    '<details class="bs-card bs-steps"><summary>Passo a passo</summary><dl>' +
    '<dt>d1 = [ln(S/K) + (r − q + σ²/2)·T] / (σ·√T)</dt><dd>' + out('d1') + '</dd>' +
    '<dt>d2 = d1 − σ·√T</dt><dd>' + out('d2') + '</dd>' +
    '<dt>N(d1)</dt><dd>' + out('nd1') + '</dd><dt>N(d2)</dt><dd>' + out('nd2') + '</dd>' +
    '<dt>S·e^(−qT) (ativo sem os dividendos)</dt><dd>' + out('sd') + '</dd>' +
    '<dt>K·e^(−rT) (exercício a valor presente)</dt><dd>' + out('kd') + '</dd>' +
    '<dt>Call = S·e^(−qT)·N(d1) − K·e^(−rT)·N(d2)</dt><dd>' + out('f-call') + '</dd>' +
    '<dt>Put = K·e^(−rT)·N(−d2) − S·e^(−qT)·N(−d1)</dt><dd>' + out('f-put') + '</dd>' +
    '<dt>Paridade: Call − Put</dt><dd>' + out('par-left') + '</dd>' +
    '<dt>Paridade: S·e^(−qT) − K·e^(−rT)</dt><dd>' + out('par-right') + '</dd></dl></details>' +
    '<details class="bs-card bs-greeks"><summary>Gregas</summary>' + table(GREEKS.map(([g, l]) => pair(g, l))) + '</details>';
  ctx.calc.insertBefore(el, ctx.notice);

  const form = el.querySelector('form');
  form.addEventListener('submit', (ev) => ev.preventDefault());
  for (const type of ['input', 'change']) {
    form.addEventListener(type, (ev) => {
      ctx.engine.setInput(ev.target.name, ev.target.value);
      ctx.render();
    });
  }
  el.querySelector('.bs-menu').addEventListener('click', () => ctx.settings.toggle());
  el.querySelector('.bs-guide').addEventListener('click', () => ctx.verso.toggle());
  el.querySelector('.fmt-toggle').addEventListener('click', () => {
    ctx.engine.setLocale(ctx.engine.locale === 'br' ? 'us' : 'br');
    ctx.render();
  });

  const set = (id, text) => (el.querySelector(`[data-out="${id}"]`).textContent = text);
  const render = (s) => {
    for (const [name, value] of Object.entries(s.inputs)) {
      const field = form.elements[name];
      if (field.value !== value) field.value = value;
    }
    el.querySelector('.fmt-toggle').textContent = s.locale === 'br' ? 'BR' : 'US';
    const o = s.result;
    const error = el.querySelector('.bs-error');
    error.hidden = !o.error;
    error.textContent = o.error?.message ?? '';
    for (const [name] of FIELDS) form.elements[name].setAttribute('aria-invalid', String(o.error?.field === name && s.inputs[name] !== ''));
    if (o.error) {
      for (const x of el.querySelectorAll('[data-out]')) x.textContent = '—';
      el.querySelector('.bs-note').textContent = '';
      return;
    }
    const n = (v, d = 2) => formatNumber(v, d, s.locale);
    for (const side of ['call', 'put']) {
      const x = o[side];
      set(`${side}-price`, n(x.price));
      set(`${side}-money`, MONEY[x.moneyness]);
      set(`${side}-intrinsic`, n(x.intrinsic));
      set(`${side}-time`, n(x.time));
      for (const [g] of GREEKS) set(`${side}-${g}`, n(x[g], 4));
      for (const [f] of FACTORS) set(`f-${f}-${side}`, ARROW[o.factors[f][side]]);
      set(`f-${side}`, n(x.price, 4));
    }
    el.querySelector('.bs-note').textContent = o.call.time < -0.005 || o.put.time < -0.005
      ? 'Valor no tempo negativo: acontece em opção europeia muito dentro do dinheiro, que só pode ser exercida no vencimento.' : '';
    for (const id of ['d1', 'd2', 'nd1', 'nd2']) set(id, n(o[id], 4));
    set('sd', n(o.parity.sd, 4));
    set('kd', n(o.parity.kd, 4));
    set('par-left', n(o.parity.left, 4));
    set('par-right', n(o.parity.right, 4));
  };
  return { el, render };
}
