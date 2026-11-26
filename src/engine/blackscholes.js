// Black–Scholes–Merton para opções europeias. Taxas, dividendos e volatilidade em número decimal ao ano
// (0,10 = 10%), com capitalização contínua; prazo em anos.

// Normal padrão acumulada em precisão dupla (algoritmo de Hart, na versão de G. West, 2005).
export function normCdf(x) {
  const a = Math.abs(x);
  let c = 0;
  if (a <= 37) {
    const e = Math.exp(-a * a / 2);
    if (a < 7.07106781186547) {
      let n = 3.52624965998911e-2 * a + 0.700383064443688;
      n = n * a + 6.37396220353165;
      n = n * a + 33.912866078383;
      n = n * a + 112.079291497871;
      n = n * a + 221.213596169931;
      n = n * a + 220.206867912376;
      let d = 8.83883476483184e-2 * a + 1.75566716318264;
      d = d * a + 16.064177579207;
      d = d * a + 86.7807322029461;
      d = d * a + 296.564248779674;
      d = d * a + 637.333633378831;
      d = d * a + 793.826512519948;
      d = d * a + 440.413735824752;
      c = (e * n) / d;
    } else {
      let f = a + 0.65;
      f = a + 4 / f;
      f = a + 3 / f;
      f = a + 2 / f;
      f = a + 1 / f;
      c = e / f / 2.506628274631;
    }
  }
  return x > 0 ? 1 - c : c;
}

const normPdf = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);

// Texto digitado → número escrito com ponto decimal e sem milhar, ou null se não for um número simples.
// No formato brasileiro o ponto pode ser milhar ("1.000") ou decimal ("42.5", "0.125").
export function plainNumber(text, locale = 'br') {
  let t = String(text).trim();
  if (locale === 'us') {
    if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  } else if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(',', '.');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(t) ? t : null;
}

export function parseNumber(text, locale = 'br') {
  const t = plainNumber(text, locale);
  return t === null ? NaN : Number(t);
}

const POSITIVE = { s: 'O preço do ativo', k: 'O preço de exercício', t: 'O prazo', v: 'A volatilidade' };

function check(p) {
  for (const [field, nome] of Object.entries(POSITIVE)) {
    if (!(Number.isFinite(p[field]) && p[field] > 0)) return { field, message: `${nome} precisa ser maior que zero.` };
  }
  if (!Number.isFinite(p.r)) return { field: 'r', message: 'Informe a taxa livre de risco.' };
  if (!(Number.isFinite(p.q) && p.q >= 0)) return { field: 'q', message: 'Os dividendos não podem ser negativos.' };
  return null;
}

// Preços e termos intermediários.
function core({ s, k, t, r, v, q }) {
  const sq = v * Math.sqrt(t);
  const d1 = (Math.log(s / k) + (r - q + v * v / 2) * t) / sq;
  const d2 = d1 - sq;
  const sd = s * Math.exp(-q * t); // ativo descontado dos dividendos
  const kd = k * Math.exp(-r * t); // exercício trazido a valor presente
  const nd1 = normCdf(d1);
  const nd2 = normCdf(d2);
  return { d1, d2, nd1, nd2, sd, kd, call: sd * nd1 - kd * nd2, put: kd * normCdf(-d2) - sd * normCdf(-d1) };
}

// Entrada { s, k, t, r, v, q }; devolve { error: { field, message } } ou o resultado completo.
// Gregas: vega e rô por 1 ponto percentual; teta por dia corrido.
export function blackScholes(input) {
  const p = { q: 0, ...input };
  const error = check(p);
  if (error) return { error };
  const { s, k, t, r, v, q } = p;
  const c = core(p);
  const dq = Math.exp(-q * t);
  const pdf = normPdf(c.d1);
  const gamma = (dq * pdf) / (s * v * Math.sqrt(t));
  const vega = (c.sd * pdf * Math.sqrt(t)) / 100;
  const decay = -(c.sd * pdf * v) / (2 * Math.sqrt(t));
  const side = (sign, price, delta, theta, rho) => {
    const intrinsic = Math.max(0, sign * (s - k));
    const moneyness = s === k ? 'atm' : sign * (s - k) > 0 ? 'itm' : 'otm';
    return { price, moneyness, intrinsic, time: price - intrinsic, delta, gamma, vega, theta: theta / 365, rho: rho / 100 };
  };
  const call = side(1, c.call, dq * c.nd1, decay - r * c.kd * c.nd2 + q * c.sd * c.nd1, t * c.kd * c.nd2);
  const put = side(-1, c.put, -dq * normCdf(-c.d1), decay + r * c.kd * normCdf(-c.d2) - q * c.sd * normCdf(-c.d1), -t * c.kd * normCdf(-c.d2));
  const numbers = [c.d1, c.d2, c.sd, c.kd, ...[call, put].flatMap((x) => [x.price, x.delta, x.gamma, x.vega, x.theta, x.rho])];
  if (!numbers.every(Number.isFinite)) return { error: { field: null, message: 'Números extremos demais para calcular: confira prazo, taxa e volatilidade.' } };
  // sentido de cada fator: o sinal da derivada (vale mesmo quando a mudança no prêmio é minúscula)
  const dir = (a, b) => ({ call: Math.sign(a) || 0, put: Math.sign(b) || 0 });
  return {
    d1: c.d1,
    d2: c.d2,
    nd1: c.nd1,
    nd2: c.nd2,
    call,
    put,
    parity: { left: c.call - c.put, right: c.sd - c.kd, sd: c.sd, kd: c.kd },
    factors: {
      s: dir(call.delta, put.delta),
      k: dir(-c.nd2, normCdf(-c.d2)),
      r: dir(call.rho, put.rho),
      t: dir(-call.theta, -put.theta),
      v: dir(vega, vega),
    },
  };
}
