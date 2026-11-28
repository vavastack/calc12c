// Verso das científicas (10C, 11C e 15C): trigonometria e conversões, estatística e programação; a 15C tem ainda
// números complexos e matrizes.
// Cada exemplo acerta o formato (e o modo de ângulo) antes, para não depender do que estava na calculadora.
// As teclas são ids de keymapsci.js; números entram dígito a dígito, com "." para a vírgula decimal.

export const SIGMA_SCI = [['n', 'R0'], ['Σx', 'R1'], ['Σx²', 'R2'], ['Σy', 'R3'], ['Σy²', 'R4'], ['Σxy', 'R5']];

export const HINT_SCI = 'Os exemplos usam a pilha RPN: digite o número e toque na função; use ENTER para separar dois números. Toque em Executar para ver as teclas sendo apertadas. Os exemplos mudam o formato, os registradores de estatística e a memória de programa.';

const item = (id, title, text, variants, extra = {}) => ({ id, title, text, ready: true, variants, ...extra });
const v = (label, keys, pre) => ({ label, keys, ...(pre ? { pre } : {}) });
const lesson = (id, title, text, listing, record, runs) =>
  item(id, title, text, [v('Gravar', record), ...runs.map(([label, keys]) => v(label, keys, 'Gravar'))], { listing });

// m: as teclas que mudam de um modelo para o outro
function groups(m) {
  const fix = m.fix ?? 'f 7 4';
  const deg = `${m.deg} ${fix}`;
  const pairs = `${m.clear} ${fix} 2 enter 1 sigma 4 enter 2 sigma 5 enter 3 sigma 4 enter 4 sigma 5 enter 5 sigma`;
  return [
    {
      id: 'trig', tag: 'TRIG', title: 'Trigonometria e conversões', note: m.trigNote,
      items: [
        item('trig-seno', 'Cateto oposto', 'Com a hipotenusa 10 e o ângulo de 30°, o cateto oposto é 10 × seno de 30°.', [
          v('30° e hipotenusa 10', `${deg} 30 sin 10 times`),
        ]),
        item('trig-rad', 'Graus e radianos', `${m.toRadKey} converte graus em radianos; ${m.toDegKey} faz o caminho de volta.`, [
          v('Graus → radianos', `${fix} 40.5 ${m.toRad}`),
          v('Ida e volta', `${fix} 40.5 ${m.toRad} ${m.toDeg}`),
        ]),
        item('trig-hms', 'Horas, minutos e segundos', '17,553 h são 17 h 33 min 10,8 s, escritas como 17,33108. O caminho inverso devolve horas decimais.', [
          v('Decimal → H.MMSS', `${fix} 17.553 ${m.toHms}`),
          v('H.MMSS → decimal', `${fix} 12.3045 ${m.fromHms}`),
        ]),
        item('trig-polar', 'Retangular → polar', 'Ponto x = 10, y = 5: digite y, ENTER, x e converta. X traz o raio; x≷y mostra o ângulo.', [
          v('Raio r', `${deg} 5 enter 10 ${m.toPolar}`),
          v('Ângulo θ', `${deg} 5 enter 10 ${m.toPolar} xy`),
        ]),
      ],
    },
    {
      id: 'stat', tag: 'Σ+', title: 'Estatística', note: 'Pares (x, y): (1, 2), (2, 4), (3, 5), (4, 4), (5, 5). Digite y, ENTER, x e Σ+.',
      items: [
        item('stat-media', 'Média e desvio padrão', 'Depois de acumular, x̄ traz a média de x em X e a de y em Y; s faz o mesmo com o desvio padrão da amostra.', [
          v('Acumular os pares', pairs),
          v('Média de x', `${pairs} ${m.mean}`),
          v('Média de y', `${pairs} ${m.mean} xy`),
          v('Desvio padrão de x', `${pairs} ${m.sdev}`),
        ]),
        item('stat-reta', 'Reta de regressão', 'L.R. dá o intercepto em X e a inclinação em Y. ŷ,r estima y para um x e deixa a correlação r em Y.', [
          v('Intercepto', `${pairs} ${m.linReg}`),
          v('Inclinação', `${pairs} ${m.linReg} xy`),
          v('y para x = 6', `${pairs} 6 ${m.estY}`),
          v('Correlação r', `${pairs} 6 ${m.estY} xy`),
          ...(m.estX ? [v('x para y = 5,8', `${pairs} 5.8 ${m.estX}`)] : []),
        ]),
      ],
    },
    ...(m.extra ? m.extra(fix) : []),
    { id: 'prog', tag: 'PRGM', title: 'Programação', note: m.progNote, items: m.lessons(fix) },
  ];
}

export const VERSO_11C = groups({
  deg: 'g 7', clear: 'f gsb', toRad: 'f 3', toDeg: 'g 3', toRadKey: 'f →RAD', toDegKey: 'g →DEG', toHms: 'f 2', fromHms: 'g 2',
  toPolar: 'g eex', mean: 'g 0', sdev: 'g dot', linReg: 'f sigma', estY: 'f dot', estX: null,
  trigNote: 'Manual da HP-11C, p. 45 a 52.',
  progNote: 'g P/R entra e sai do modo PRGM. f LBL marca o começo; f + letra executa. Manual, p. 84 a 134.',
  lessons: (fix) => [
    lesson('prog-area', 'Área do círculo', 'Programa A: eleva o raio ao quadrado e multiplica por π. Digite o raio e aperte f A.',
      ['001- f LBL A', '002- g x²', '003- f π', '004- ×', '005- g RTN'],
      `${fix} g rs f rdown f sst f sqrt g sqrt f chs times g gsb g rs`, [['Raio 7,5', '7.5 f sqrt']]),
    lesson('prog-soma', 'Soma de 1 a n com DSE', 'Programa B: guarda n em I e soma enquanto DSE desconta 1; quando I chega a zero, pula o GTO e termina.',
      ['001- f LBL B', '002- STO I', '003- 0', '004- f LBL 1', '005- RCL I', '006- +', '007- f DSE', '008- GTO 1', '009- g RTN'],
      `${fix} g rs f rdown f sst f exp sto tan 0 f sst 1 rcl tan plus f 5 gto 1 g gsb g rs`,
      [['Soma até 5', '5 f exp'], ['Soma até 100', '100 f exp']]),
    lesson('prog-maior', 'Maior de dois números', 'Programa C: se x≤y for verdade, troca X com Y; assim o maior fica em X. Teste falso pula a linha seguinte.',
      ['001- f LBL C', '002- f x≤y', '003- x≷y', '004- g RTN'],
      `${fix} g rs f rdown f sst f pow10 f divide xy g gsb g rs`,
      [['3 e 8', '3 enter 8 f pow10'], ['9 e 4', '9 enter 4 f pow10']]),
  ],
});

export const VERSO_10C = groups({
  deg: 'f 4', clear: 'f xy', toRad: 'f minus', toDeg: 'f plus', toRadKey: 'f →RAD', toDegKey: 'f →DEG', toHms: 'f yx', fromHms: 'f recip',
  toPolar: 'f gto', mean: 'f 0', sdev: 'f dot', linReg: 'f 3', estY: 'f 2', estX: 'f 1',
  trigNote: 'Manual da HP-10C, p. 37 a 43.',
  progNote: 'P/R entra e sai do modo PRGM; R/S executa. A 10C não tem rótulos: o desvio é pelo número da linha (GTO 03). Manual, p. 61 a 90.',
  lessons: (fix) => [
    lesson('prog-area', 'Área do círculo', 'Eleva o raio ao quadrado e multiplica por π. Digite o raio e aperte R/S.',
      ['01- f x²', '02- f π', '03- ×'],
      `${fix} pr f rdown f sqrt f chs times pr`, [['Raio 7,5', '7.5 rs']]),
    lesson('prog-soma', 'Soma de 1 a n com laço', 'Guarda n em R0, soma e desconta 1; quando R0 chega a zero, x=0 desvia para a saída.',
      ['01- STO 0', '02- 0', '03- RCL 0', '04- +', '05- 1', '06- STO − 0', '07- R↓', '08- RCL 0', '09- f x=0', '10- GTO 13', '11- R↓', '12- GTO 03', '13- R↓'],
      `${fix} pr f rdown sto 0 0 rcl 0 plus 1 sto minus 0 rdown rcl 0 f times gto 13 rdown gto 03 rdown pr`,
      [['Soma até 5', '5 rs'], ['Soma até 100', '100 rs']]),
    lesson('prog-maior', 'Maior de dois números', 'Se x≤y for verdade, troca X com Y; assim o maior fica em X. Teste falso pula a linha seguinte.',
      ['01- f x≤y', '02- x≷y'],
      `${fix} pr f rdown f divide xy pr`,
      [['3 e 8', '3 enter 8 rs'], ['9 e 4', '9 enter 4 rs']]),
  ],
});

export const SIGMA_15C = [['n', 'R2'], ['Σx', 'R3'], ['Σx²', 'R4'], ['Σy', 'R5'], ['Σy²', 'R6'], ['Σxy', 'R7']];

export const HINT_15C = 'Os exemplos usam a pilha RPN: digite o número e toque na função; use ENTER para separar dois números. Toque em Executar para ver as teclas sendo apertadas. Os exemplos desligam o modo complexo quando precisam e mudam o formato, as matrizes, os registradores e a memória de programa.';

// Matriz 2 × 2 em A, com os elementos em ordem no modo USER (o último USER desliga o modo).
const matrixA = (values) => `f chs 0 2 enter 2 f sin sqrt f chs 1 f rcl ${values.map((n) => `${n} sto sqrt`).join(' ')} f rcl`;

function extras15(fix) {
  const sum = `${fix} 2 enter 3 f tan 4 enter 5 f tan plus`;
  const root = `${fix} g 4 8 5 chs sqrt`;
  const phasors = `${fix} g 7 2 enter 65 f tan f 1 3 enter 40 f tan f 1 plus g 1`;
  const system = `${fix} f chs 0 2 enter 2 f sin sqrt 2 enter 1 f sin exp f chs 1 f rcl 3.8 sto sqrt 7.2 sto sqrt 1.3 sto sqrt 0.9 chs sto sqrt 16.5 sto exp 22.1 chs sto exp f rcl f eex pow10 rcl chs exp rcl chs sqrt divide`;
  const square = `${fix} ${matrixA(['4', '7', '2', '6'])} f eex exp rcl chs sqrt`;
  // sub-rotinas: 0 = x² − 3x − 10; 1 = cos(sen θ)
  const quadratic = `${fix} g rs f rdown f sst 0 3 minus times 1 0 minus g gsb g rs`;
  const bessel = `${fix} g rs f rdown f sst 1 sin cos g gsb g rs`;
  return [
    {
      id: 'cplx', tag: 'C', title: 'Números complexos', note: 'f I junta as duas partes; f (i) mostra a imaginária; g CF 8 sai do modo complexo. Manual da HP-15C CE, p. 120 a 135.',
      items: [
        item('cplx-soma', 'Somar 2+3i e 4+5i', 'Digite a parte real, ENTER, a imaginária e f I. O visor mostra a parte real; f (i) mostra a imaginária.', [
          v('Parte real', sum),
          v('Parte imaginária', `${sum} f cos`),
        ]),
        item('cplx-raiz', 'Raiz de um número negativo', 'g SF 8 liga o modo complexo sem mexer na pilha; aí √−5 tem resposta.', [
          v('Parte real', root),
          v('Parte imaginária', `${root} f cos`),
        ]),
        item('cplx-fasor', 'Somar fasores', '2 ∠ 65° mais 3 ∠ 40°: converta cada um com f →R, some e volte com g →P.', [
          v('Módulo', phasors),
          v('Ângulo', `${phasors} f cos`),
        ]),
      ],
    },
    {
      id: 'matriz', tag: '[A]', title: 'Matrizes', note: 'f DIM dimensiona (linhas, ENTER, colunas); f MATRIX 1 volta ao elemento 1,1; em USER, STO e RCL avançam sozinhos. Manual, p. 138 a 160.',
      items: [
        item('mat-sistema', 'Sistema de duas equações', '3,8x + 7,2y = 16,5 e 1,3x − 0,9y = −22,1. Coeficientes em A, constantes em B, resultado em C: RCL MATRIX B, RCL MATRIX A, ÷.', [
          v('Resolver', system),
          v('Valor de x', `${system} f chs 1 rcl pow10`),
          v('Valor de y', `${system} f chs 1 f rcl rcl pow10 rcl pow10 f rcl`),
        ]),
        item('mat-inversa', 'Determinante e inversa', 'A = [4 7; 2 6]. f MATRIX 9 dá o determinante; 1/x grava a inversa na matriz resultado.', [
          v('Determinante', `${square} f chs 9`),
          v('Inversa: elemento 1,1', `${square} recip f chs 1 rcl exp`),
        ]),
      ],
    },
    {
      id: 'solve', tag: '∫', title: 'SOLVE e integração', note: 'Escreva f(x) numa sub-rotina que começa com f LBL: a calculadora a executa várias vezes, com x na pilha. Manual, p. 180 a 204.',
      items: [
        item('solve-raiz', 'Raízes de x² − 3x − 10', 'Digite duas estimativas, separadas por ENTER, e f SOLVE 0. Estimativas diferentes levam a raízes diferentes.', [
          v('Gravar', quadratic),
          v('Raiz positiva', 'g 5 8 0 enter 1 0 f divide 0', 'Gravar'),
          v('Raiz negativa', 'g 5 8 0 enter 1 0 chs f divide 0', 'Gravar'),
        ], { listing: ['001- f LBL 0', '002- 3', '003- −', '004- ×', '005- 1', '006- 0', '007- −', '008- g RTN'] }),
        item('solve-integral', 'Integral de cos(sen θ)', 'Em radianos: limite inferior, ENTER, limite superior e f ∫ 1. A incerteza fica em Y (x≷y).', [
          v('Gravar', bessel),
          v('De 0 a π', 'g 5 8 g 8 0 enter g eex f times 1 g 7', 'Gravar'),
        ], { listing: ['001- f LBL 1', '002- SIN', '003- COS', '004- g RTN'] }),
      ],
    },
  ];
}

export const VERSO_15C = groups({
  fix: 'g 5 8 f 7 4', deg: 'g 7', clear: 'f gsb', toRad: 'f 3', toDeg: 'g 3', toRadKey: 'f →RAD', toDegKey: 'g →DEG', toHms: 'f 2', fromHms: 'g 2',
  toPolar: 'g 1', mean: 'g 0', sdev: 'g dot', linReg: 'f sigma', estY: 'f dot', estX: null,
  trigNote: 'Manual da HP-15C CE, p. 24 a 31.',
  progNote: 'g P/R entra e sai do modo PRGM. f LBL marca o começo; f + letra executa. Manual, p. 66 a 117.',
  extra: extras15,
  lessons: (fix) => [
    lesson('prog-area', 'Área do círculo', 'Programa A: eleva o raio ao quadrado e multiplica por π. Digite o raio e aperte f A.',
      ['001- f LBL A', '002- g x²', '003- g π', '004- ×', '005- g RTN'],
      `${fix} g rs f rdown f sst f sqrt g sqrt g eex times g gsb g rs`, [['Raio 7,5', 'g 5 8 7.5 f sqrt']]),
    lesson('prog-soma', 'Soma de 1 a n com DSE', 'Programa B: guarda n em I e soma enquanto DSE desconta 1; quando I chega a zero, pula o GTO e termina.',
      ['001- f LBL B', '002- STO I', '003- 0', '004- f LBL 1', '005- RCL I', '006- +', '007- f DSE I', '008- GTO 1', '009- g RTN'],
      `${fix} g rs f rdown f sst f exp sto tan 0 f sst 1 rcl tan plus f 5 tan gto 1 g gsb g rs`,
      [['Soma até 5', 'g 5 8 5 f exp'], ['Soma até 100', 'g 5 8 100 f exp']]),
    lesson('prog-maior', 'Maior de dois números', 'Programa C: se x≤y for verdade, troca X com Y; assim o maior fica em X. Teste falso pula a linha seguinte.',
      ['001- f LBL C', '002- g x≤y', '003- x≷y', '004- g RTN'],
      `${fix} g rs f rdown f sst f pow10 g divide xy g gsb g rs`,
      [['3 e 8', 'g 5 8 3 enter 8 f pow10'], ['9 e 4', 'g 5 8 9 enter 4 f pow10']]),
  ],
});
