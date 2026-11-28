// Verso das científicas (10C e 11C): trigonometria e conversões, estatística e programação.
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
  const fix = 'f 7 4';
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
