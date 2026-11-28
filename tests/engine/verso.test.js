import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../../src/engine/engine.js';
import { createEngine } from '../../src/engine/engines.js';
import { KEY_BY_ID } from '../../src/engine/keymap.js';
import { VERSO, VERSO_BY_PROFILE, fullKeys } from '../../src/ui/verso-data.js';
import { chipsOf, expandKeys } from '../../src/ui/verso.js';

const run = (keys, profile = '12cp') => {
  const e = createEngine({ profile });
  for (const id of expandKeys(keys)) e.press(id);
  return e.state.display;
};

// Resultados desta calculadora para os exemplos do verso da HP 12C (conferir com a HP real)
const ESPERADO = {
  'date-add|D.MY': '28,09,2003 7',
  'date-add|M.DY': '09,28,2003 7',
  'date-diff|D.MY · dias exatos': '499,00',
  'date-diff|D.MY · base 360': '492,00',
  'date-diff|M.DY · dias exatos': '499,00',
  'date-diff|M.DY · base 360': '492,00',
  'int-simple|Juros (360)': '2,63',
  'int-simple|Principal + juros (360)': '452,63',
  'int-simple|Juros (365)': '2,59',
  'int-simple|Principal + juros (365)': '452,59',
  'amort-1|Prestação': '-276,10',
  'amort-1|Juros pagos': '-2.608,19',
  'amort-1|Principal pago': '-705,01',
  'amort-1|Saldo devedor': '49.294,99',
  'bond-price|D.MY · preço': '91,01',
  'bond-price|D.MY · juros acumulados': '2,15',
  'bond-price|M.DY · preço': '91,01',
  'bond-ytm|D.MY': '4,86',
  'depr-1|Linha reta': '1.900,00',
  'depr-1|Soma dos dígitos': '3.166,67',
  'depr-1|Saldo decrescente': '2.500,00',
  'alg-soma|Soma': '44,90',
  'alg-cadeia|Cadeia': '737,07',
  'alg-cadeia|Sem hierarquia · 1 + 2 × 3': '9,00',
  'alg-paren|Sem parênteses': '0,60',
  'alg-paren|Com parênteses': '2,00',
  'alg-pct|25% de 200': '50,00',
  'alg-pct|200 reduzido em 25%': '150,00',
  'alg-delta|Δ%': '-11,97',
  'prog-dobro|Gravar': '0,00',
  'prog-dobro|Rodar com 5': '10,00',
  'prog-dobro|Linha 1 (SST)': '2',
  'prog-dobro|Linhas 1 e 2 (SST)': '10,00',
  'prog-custo|Gravar': '0,00',
  'prog-custo|Rodar com 625': '473,75',
  'prog-custo|Rodar com 159': '124,25',
  'prog-media|Gravar': '0,00',
  'prog-media|Rodar com 8 e 6': '7,00',
  'prog-fin|Gravar': '0,00',
  'prog-fin|Rodar com 1000': '-88,85',
  'prog-soma|Gravar': '0,00',
  'prog-soma|Rodar com 5': '15,00',
  'prog-soma|Rodar com 100': '5.050,00',
};

test('verso: todo exemplo pronto dá o resultado esperado nos dois perfis, e só os prontos estão na tabela', () => {
  for (const profile of ['12c', '12cp']) {
    const vistos = new Set();
    for (const g of VERSO_BY_PROFILE[profile].sections) {
      for (const it of g.items) {
        for (const v of it.variants) {
          if (!it.ready) continue;
          const chave = `${it.id}|${v.label}`;
          assert.ok(chave in ESPERADO, `exemplo sem resultado esperado: ${chave}`);
          assert.equal(run(fullKeys(it, v), profile), ESPERADO[chave], `${profile} ${chave}`);
          vistos.add(chave);
        }
      }
    }
    const esperadas = Object.keys(ESPERADO).filter((k) => profile === '12cp' || !k.startsWith('alg-'));
    assert.deepEqual([...vistos].sort(), esperadas.sort(), profile);
  }
});

test('verso: a clássica não tem o grupo ALG e a Platinum tem todos', () => {
  assert.equal(VERSO_BY_PROFILE['12c'].sections.some((g) => g.id === 'alg'), false);
  assert.equal(VERSO_BY_PROFILE['12cp'].sections.some((g) => g.id === 'alg'), true);
  assert.equal(VERSO_BY_PROFILE['12cp'].sections.length, VERSO.length);
});

test('verso: toda tecla citada existe, inclusive nos exemplos "em breve"', () => {
  for (const g of VERSO) {
    for (const it of g.items) {
      for (const v of it.variants) {
        for (const id of expandKeys(fullKeys(it, v))) assert.ok(KEY_BY_ID.has(id), `${it.id}: tecla desconhecida "${id}"`);
      }
    }
  }
});

test('verso: f/g e a tecla viram um chip só; dígito sozinho depois de g é tecla (g 4 = D.MY)', () => {
  assert.deepEqual(chipsOf('g 4 31.052003 enter 120 g chs').map((c) => c.text), ['g D.MY', '31,052003', 'ENTER', '120', 'g DATE']);
  assert.deepEqual(chipsOf('f xy 30 n 7 i 450 chs pv f i').map((c) => c.text), ['f CLEAR FIN', '30', 'n', '7', 'i', '450', 'CHS', 'PV', 'f INT']);
});

test('expandKeys: número vira dígitos e "." vira a tecla da vírgula', () => {
  assert.deepEqual(expandKeys('31.05 enter'), ['3', '1', 'dot', '0', '5', 'enter']);
});

test('lições de programação: o laço soma 1..n para vários n e o programa roda de novo sem regravar', () => {
  const rec = VERSO.find((g) => g.id === 'prog').items.find((i) => i.id === 'prog-soma').variants[0].keys;
  const e = new Engine();
  for (const id of expandKeys(rec)) e.press(id);
  for (const n of [1, 2, 10, 37, 100]) {
    for (const id of expandKeys(`${n} rs`)) e.press(id);
    assert.equal(e.state.stack.x, (n * (n + 1)) / 2, `n=${n}`);
  }
});

test('lições de programação: a listagem do exemplo tem uma linha por linha gravada', () => {
  for (const it of VERSO.find((g) => g.id === 'prog').items) {
    const e = new Engine();
    for (const id of expandKeys(it.variants[0].keys)) e.press(id);
    assert.equal(e.prog.filter(Boolean).length, it.listing.length, it.id);
  }
});

// HP-16C: resultados esperados (valores do manual: 32767 × 2 → 32766 com G; 66 ÷ 7 → E; −50 em 8 bits = CE).
const ESPERADO_16C = {
  'base-255|HEX': 'FF h',
  'base-255|OCT': '377 o',
  'base-255|BIN': '11111111 b',
  'base-neg|Complemento de 2': 'CE h',
  'base-neg|Complemento de 1': 'CD h',
  'logic-ops|AND': 'F000 h',
  'logic-ops|OR': 'FFF0 h',
  'logic-ops|XOR': 'FF0 h',
  'logic-ops|NOT': 'F0F h',
  'logic-shift|SL': '2 h',
  'logic-shift|RL': '3 h',
  'logic-shift|Máscara dos 3 bits altos': 'E0 h',
  'logic-shift|Bits 1 em F0F': '8 h',
  'carry-g|Estouro': '32766 d',
  'carry-c|Quociente': 'E h',
  'carry-c|Resto': '4 h',
};

test('verso da 16C: todo exemplo pronto dá o resultado esperado e cada tecla existe', () => {
  const vistos = [];
  const keyById = createEngine({ profile: '16c' }).keyById;
  for (const g of VERSO_BY_PROFILE['16c'].sections) {
    for (const it of g.items) {
      for (const v of it.variants) {
        const chave = `${it.id}|${v.label}`;
        for (const id of expandKeys(fullKeys(it, v))) assert.ok(keyById.has(id), `${chave}: tecla desconhecida "${id}"`);
        assert.equal(run(fullKeys(it, v), '16c'), ESPERADO_16C[chave], chave);
        vistos.push(chave);
      }
    }
  }
  assert.deepEqual(vistos.sort(), Object.keys(ESPERADO_16C).sort());
});

test('verso da 16C: letras A-F viram teclas e chips de número', () => {
  assert.deepEqual(expandKeys('hex F0F enter'), ['hex', 'df', '0', 'df', 'enter']);
  assert.deepEqual(chipsOf('hex F0F enter', createEngine({ profile: '16c' }).keyById).map((c) => c.text), ['HEX', 'F0F', 'ENTER']);
});

// Científicas: resultados calculados à mão ou tirados dos manuais (não copiados do app).
// Estatística: pares (x, y) = (1,2) (2,4) (3,5) (4,4) (5,5) → x̄ 3, ȳ 4, s_x √2,5, intercepto 2,2, inclinação 0,6,
// r = 30/√1500, ŷ(6) = 5,8. Trigonometria e conversões: 10C p.39-43 e 11C p.46-52.
const COMUM = {
  'trig-seno|30° e hipotenusa 10': '5,0000',
  'trig-rad|Graus → radianos': '0,7069',
  'trig-rad|Ida e volta': '40,5000',
  'trig-hms|Decimal → H.MMSS': '17,3311',
  'trig-hms|H.MMSS → decimal': '12,5125',
  'trig-polar|Raio r': '11,1803',
  'trig-polar|Ângulo θ': '26,5651',
  'stat-media|Acumular os pares': '5,0000',
  'stat-media|Média de x': '3,0000',
  'stat-media|Média de y': '4,0000',
  'stat-media|Desvio padrão de x': '1,5811',
  'stat-reta|Intercepto': '2,2000',
  'stat-reta|Inclinação': '0,6000',
  'stat-reta|y para x = 6': '5,8000',
  'stat-reta|Correlação r': '0,7746',
  'prog-area|Gravar': '0,0000',
  'prog-area|Raio 7,5': '176,7146',
  'prog-soma|Gravar': '0,0000',
  'prog-soma|Soma até 5': '15,0000',
  'prog-soma|Soma até 100': '5.050,0000',
  'prog-maior|Gravar': '0,0000',
  'prog-maior|3 e 8': '8,0000',
  'prog-maior|9 e 4': '9,0000',
};
const ESPERADO_11C = { ...COMUM };
const ESPERADO_10C = { ...COMUM, 'stat-reta|x para y = 5,8': '6,0000' };
// 15C: os mesmos de cima, mais complexos (p.122, p.133, p.135) e matrizes (p.138-140; det [4 7; 2 6] = 10, inversa 0,6)
const ESPERADO_15C = {
  ...COMUM,
  'cplx-soma|Parte real': '6,0000',
  'cplx-soma|Parte imaginária': '8,0000',
  'cplx-raiz|Parte real': '0,0000',
  'cplx-raiz|Parte imaginária': '2,2361',
  'cplx-fasor|Módulo': '4,8863',
  'cplx-fasor|Ângulo': '49,9612',
  'mat-sistema|Resolver': 'C 2 1',
  'mat-sistema|Valor de x': '-11,2887',
  'mat-sistema|Valor de y': '8,2496',
  'mat-inversa|Determinante': '10,0000',
  'mat-inversa|Inversa: elemento 1,1': '0,6000',
  // p.181-183 (raízes 5 e −2) e p.196 (∫ de cos(sen θ) de 0 a π = 2,4039…)
  'solve-raiz|Gravar': '0,0000',
  'solve-integral|Gravar': '0,0000',
  'solve-raiz|Raiz positiva': '5,0000',
  'solve-raiz|Raiz negativa': '-2,0000',
  'solve-integral|De 0 a π': '2,4039',
};

for (const [profile, esperado] of [['11c', ESPERADO_11C], ['10c', ESPERADO_10C], ['15c', ESPERADO_15C]]) {
  const sections = () => VERSO_BY_PROFILE[profile].sections;

  test(`verso da ${profile.toUpperCase()}: todo exemplo dá o resultado esperado`, () => {
    const grupos = profile === '15c' ? ['trig', 'stat', 'cplx', 'matriz', 'solve', 'prog'] : ['trig', 'stat', 'prog'];
    assert.deepEqual(sections().map((g) => g.id), grupos);
    const keyById = createEngine({ profile }).keyById;
    const vistos = [];
    for (const g of sections()) {
      assert.ok(g.items.length >= 2 && g.items.length <= 4, g.id);
      for (const it of g.items) {
        for (const v of it.variants) {
          const chave = `${it.id}|${v.label}`;
          for (const id of expandKeys(fullKeys(it, v))) assert.ok(keyById.has(id), `${chave}: tecla desconhecida "${id}"`);
          assert.equal(run(fullKeys(it, v), profile), esperado[chave], chave);
          vistos.push(chave);
        }
      }
    }
    assert.deepEqual(vistos.sort(), Object.keys(esperado).sort());
  });

  test(`verso da ${profile.toUpperCase()}: os exemplos não dependem do que estava na calculadora`, () => {
    const e = createEngine({ profile });
    // formato, ângulo e estatística (na 15C, também o modo complexo ligado)
    const sujar = { '11c': 'f 8 2 g 8 7 sto 1 8 enter 3 sigma', '10c': 'f 8 2 f 5 7 sto 1 8 enter 3 sigma', '15c': 'f 8 2 g 8 7 sto 1 8 enter 3 sigma g 4 8' }[profile];
    for (const g of sections()) {
      for (const it of g.items) {
        for (const v of it.variants) {
          for (const id of expandKeys(`${sujar} ${fullKeys(it, v)}`)) e.press(id);
          if (!v.label.startsWith('Gravar')) assert.equal(e.state.display, esperado[`${it.id}|${v.label}`], `${it.id}|${v.label}`);
        }
      }
    }
  });

  test(`verso da ${profile.toUpperCase()}: a listagem tem uma linha por linha gravada`, () => {
    for (const it of sections().find((g) => g.id === 'prog').items) {
      const e = createEngine({ profile });
      for (const id of expandKeys(it.variants[0].keys)) e.press(id);
      const gravadas = profile === '10c' ? e.prog.map((l) => l.join(' ')).findLastIndex((l) => l !== 'gto 0 0') + 1 : e.prog.length;
      assert.equal(gravadas, it.listing.length, it.id);
    }
  });
}

test('verso das científicas: o mapa da estatística aponta R0 a R5 e o texto não fala em ALG', () => {
  for (const profile of ['10c', '11c']) {
    assert.deepEqual(VERSO_BY_PROFILE[profile].sigma.map(([, r]) => r), ['R0', 'R1', 'R2', 'R3', 'R4', 'R5']);
    assert.doesNotMatch(VERSO_BY_PROFILE[profile].hint, /ALG/);
  }
});
