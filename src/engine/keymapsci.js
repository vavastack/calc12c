// Teclados das calculadoras científicas (HP-11C e HP-10C). Mesma dobra das outras: colunas 1-5 em cima, 6-10 embaixo.
// Cada tecla leva o NOME da operação de cada camada (`ops`): o motor executa o nome, nunca a posição.
// `f` e `g` são os rótulos impressos. Fonte: docs/referencia/hp10c-11c.md, §1.

// Os rótulos sob o colchete CLEAR saem sem a palavra, como na máquina.
// k(id, rótulo, linha, coluna, [rótulo f, operação f], [rótulo g, operação g], operação da tecla)
const k = (id, label, row, col, f, g, none = id, extra = {}) => ({
  id,
  label,
  f: f?.[0] ?? null,
  g: g?.[0] ?? null,
  row,
  col,
  enabled: true,
  ops: { none, ...(f ? { f: f[1] } : {}), ...(g ? { g: g[1] } : {}) },
  ...extra,
});
const d = (n, row, col, f, g) => k(String(n), String(n), row, col, f, g, 'd' + n);
const byId = (keys) => new Map(keys.map((x) => [x.id, x]));

export const KEYS_11C = [
  k('sqrt', '√x', 0, 0, ['A', 'labelA'], ['x²', 'sq']),
  k('exp', 'eˣ', 0, 1, ['B', 'labelB'], ['LN', 'ln']),
  k('pow10', '10ˣ', 0, 2, ['C', 'labelC'], ['LOG', 'log']),
  k('yx', 'yˣ', 0, 3, ['D', 'labelD'], ['%', 'pct']),
  k('recip', '1/x', 0, 4, ['E', 'labelE'], ['Δ%', 'dpct']),

  k('sst', 'SST', 1, 0, ['LBL', 'lbl'], ['BST', 'bst']),
  k('gto', 'GTO', 1, 1, ['HYP', 'hyp'], ['HYP⁻¹', 'ahyp']),
  k('sin', 'SIN', 1, 2, ['x≷(i)', 'swapInd'], ['SIN⁻¹', 'asin']),
  k('cos', 'COS', 1, 3, ['(i)', 'ind'], ['COS⁻¹', 'acos']),
  k('tan', 'TAN', 1, 4, ['I', 'idx'], ['TAN⁻¹', 'atan']),

  k('rs', 'R/S', 2, 0, ['PSE', 'pse'], ['P/R', 'pr']),
  k('gsb', 'GSB', 2, 1, ['Σ', 'clearStats'], ['RTN', 'rtn']),
  k('rdown', 'R↓', 2, 2, ['PRGM', 'clearPrgm'], ['R↑', 'rup']),
  k('xy', 'x≷y', 2, 3, ['REG', 'clearReg'], ['RND', 'rnd'], 'swap'),
  k('bsp', '←', 2, 4, ['PREFIX', 'clearPrefix'], ['CLx', 'clx']),

  k('on', 'ON', 3, 0, null, null),
  k('f', 'f', 3, 1, null, null),
  k('g', 'g', 3, 2, null, null),
  k('sto', 'STO', 3, 3, ['FRAC', 'frac'], ['INT', 'int']),
  k('rcl', 'RCL', 3, 4, ['USER', 'user'], ['MEM', 'mem']),

  k('chs', 'CHS', 4, 0, ['π', 'pi'], ['ABS', 'abs']),
  d(7, 4, 1, ['FIX', 'fix'], ['DEG', 'deg']),
  d(8, 4, 2, ['SCI', 'sci'], ['RAD', 'rad']),
  d(9, 4, 3, ['ENG', 'eng'], ['GRD', 'grd']),
  k('divide', '÷', 4, 4, ['x≤y', 'testLe'], ['x<0', 'testLt0'], 'div'),

  k('eex', 'EEX', 5, 0, ['→R', 'toRect'], ['→P', 'toPolar']),
  d(4, 5, 1, ['x≷I', 'swapIdx'], ['SF', 'sf']),
  d(5, 5, 2, ['DSE', 'dse'], ['CF', 'cf']),
  d(6, 5, 3, ['ISG', 'isg'], ['F?', 'ftest']),
  k('times', '×', 5, 4, ['x>y', 'testGt'], ['x>0', 'testGt0'], 'mul'),

  k('enter', 'ENTER', 6, 0, ['RAN#', 'ran'], ['LSTx', 'lstx'], 'enter', { rowSpan: 2 }),
  d(1, 6, 1, ['Py,x', 'perm'], ['Cy,x', 'comb']),
  d(2, 6, 2, ['→H.MS', 'toHms'], ['→H', 'fromHms']),
  d(3, 6, 3, ['→RAD', 'toRad'], ['→DEG', 'toDeg']),
  k('minus', '−', 6, 4, ['x≠y', 'testNe'], ['x≠0', 'testNe0'], 'sub'),

  d(0, 7, 1, ['x!', 'fact'], ['x̄', 'mean']),
  k('dot', '.', 7, 2, ['ŷ,r', 'estY'], ['s', 'sdev']),
  k('sigma', 'Σ+', 7, 3, ['L.R.', 'linReg'], ['Σ−', 'sigmaMinus'], 'sigmaPlus'),
  k('plus', '+', 7, 4, ['x=y', 'testEq'], ['x=0', 'testEq0'], 'add'),
];
export const KEY_BY_ID_11C = byId(KEYS_11C);

// HP-15C: a mesma disposição da 11C, com SOLVE, ∫, matrizes e complexos (docs/referencia/hp15c.md, §1).
const LAYERS_15C = {
  sin: [['DIM', 'dim'], ['SIN⁻¹', 'asin']],
  cos: [['(i)', 'showIm'], ['COS⁻¹', 'acos']],
  tan: [['I', 'cplx'], ['TAN⁻¹', 'atan']],
  chs: [['MATRIX', 'matrix'], ['ABS', 'abs']],
  divide: [['SOLVE', 'solve'], ['x≤y', 'testLe']],
  eex: [['RESULT', 'result'], ['π', 'pi']],
  1: [['→R', 'toRect'], ['→P', 'toPolar']],
  4: [['x≷', 'xch'], ['SF', 'sf']],
  times: [['∫', 'integ'], ['x=0', 'testEq0']],
  minus: [['Re≷Im', 'swapIm'], ['TEST', 'test']],
  plus: [['Py,x', 'perm'], ['Cy,x', 'comb']],
};
export const KEYS_15C = KEYS_11C.map((key) => {
  const change = LAYERS_15C[key.id];
  if (!change) return key;
  const [f, g] = change;
  return { ...key, f: f[0], g: g[0], ops: { none: key.ops.none, f: f[1], g: g[1] } };
});
export const KEY_BY_ID_15C = byId(KEYS_15C);

// HP-10C: só a tecla f (dourada, impressa acima); não há g, rótulos, sub-rotinas nem registrador I.
export const KEYS_10C = [
  k('sqrt', '√x', 0, 0, ['x²', 'sq'], null),
  k('exp', 'eˣ', 0, 1, ['LN', 'ln'], null),
  k('pow10', '10ˣ', 0, 2, ['LOG', 'log'], null),
  k('yx', 'yˣ', 0, 3, ['→H.MS', 'toHms'], null),
  k('recip', '1/x', 0, 4, ['→H', 'fromHms'], null),

  k('pct', '%', 1, 0, ['→R', 'toRect'], null),
  k('gto', 'GTO', 1, 1, ['→P', 'toPolar'], null),
  k('sin', 'SIN', 1, 2, ['SIN⁻¹', 'asin'], null),
  k('cos', 'COS', 1, 3, ['COS⁻¹', 'acos'], null),
  k('tan', 'TAN', 1, 4, ['TAN⁻¹', 'atan'], null),

  k('rs', 'R/S', 2, 0, ['PSE', 'pse'], null),
  k('sst', 'SST', 2, 1, ['BST', 'bst'], null),
  k('rdown', 'R↓', 2, 2, ['PRGM', 'clearPrgm'], null),
  k('xy', 'x≷y', 2, 3, ['REG', 'clearReg'], null, 'swap'),
  k('clx', 'CLx', 2, 4, ['PREFIX', 'clearPrefix'], null),

  k('on', 'ON', 3, 0, null, null),
  k('f', 'f', 3, 1, null, null),
  k('pr', 'P/R', 3, 2, ['MEM', 'mem'], null),
  k('sto', 'STO', 3, 3, ['INT', 'int'], null),
  k('rcl', 'RCL', 3, 4, ['FRAC', 'frac'], null),

  k('chs', 'CHS', 4, 0, ['π', 'pi'], null),
  d(7, 4, 1, ['FIX', 'fix'], null),
  d(8, 4, 2, ['SCI', 'sci'], null),
  d(9, 4, 3, ['ENG', 'eng'], null),
  k('divide', '÷', 4, 4, ['x≤y', 'testLe'], null, 'div'),

  k('eex', 'EEX', 5, 0, ['n!', 'nfact'], null),
  d(4, 5, 1, ['DEG', 'deg'], null),
  d(5, 5, 2, ['RAD', 'rad'], null),
  d(6, 5, 3, ['GRD', 'grd'], null),
  k('times', '×', 5, 4, ['x=0', 'testEq0'], null, 'mul'),

  k('enter', 'ENTER', 6, 0, ['LSTx', 'lstx'], null, 'enter', { rowSpan: 2 }),
  d(1, 6, 1, ['x̂,r', 'estX'], null),
  d(2, 6, 2, ['ŷ,r', 'estY'], null),
  d(3, 6, 3, ['L.R.', 'linReg'], null),
  k('minus', '−', 6, 4, ['→RAD', 'toRad'], null, 'sub'),

  d(0, 7, 1, ['x̄', 'mean'], null),
  k('dot', '.', 7, 2, ['s', 'sdev'], null),
  k('sigma', 'Σ+', 7, 3, ['Σ−', 'sigmaMinus'], null, 'sigmaPlus'),
  k('plus', '+', 7, 4, ['→DEG', 'toDeg'], null, 'add'),
];
export const KEY_BY_ID_10C = byId(KEYS_10C);
