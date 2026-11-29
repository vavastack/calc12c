# Calc RPN — manual completo

Três partes: **1. Uso**, **2. Programação das calculadoras** e **3. Guia do código**. Exemplos rápidos em [MANUAL-CURTO.md](MANUAL-CURTO.md). Regras detalhadas de cada modelo, com páginas dos manuais oficiais, em [referencia/](referencia/) e no [HANDOFF.md](HANDOFF.md).

---

## 1. Uso

### 1.1 Instalar
Abra https://vavastack.github.io/calc12c/ e use "Instalar app" ou "Adicionar à tela inicial". Depois da primeira abertura funciona sem internet. O arquivo `calc12c-v0.1.0.html` também abre sozinho no navegador. Para atualizar o app instalado, feche por completo e abra de novo.

### 1.2 Tela e teclas
- **ON:** toque abre as configurações; segurar abre o verso. O verso tem exemplos com o botão **Executar**, que aperta as teclas na sua frente (alguns apagam programa, registradores ou matrizes: o texto do verso avisa).
- **f** e **g:** escolhem a segunda função da tecla seguinte. A 10C só tem f.
- **Visor:** indicadores (f, g, BEGIN, D.MY, C, PRGM, USER, RAD, GRAD, conforme o modelo) e o botão BR/US.
- **Fita e memória:** puxe o visor para baixo. Tocar numa linha da fita devolve o valor a X. "Limpar tudo" pede confirmação.
- **Teclado do computador:** dígitos, vírgula ou ponto, Enter, + − * / e Backspace; na 16C, as letras A–F.

### 1.3 Configurações
Modelo, tema e modo claro/escuro, estilo da tecla ON, altura da banda superior, separador decimal, vibração, som, tela cheia, orientação, tela acesa, reduzir efeitos, memórias em arquivo (salvar, abrir, compartilhar), teste de movimento, verso, **manual** (o curto, dentro do app) e redefinir. Tocar 7 vezes seguidas em "Versão" liga o **modo desenvolvedor** (editor de cores e todos os temas em qualquer modelo).

### 1.4 RPN
Pilha de quatro níveis: X (visor), Y, Z, T. ENTER sobe a pilha; uma operação de dois números usa Y e X e desce a pilha, repetindo T. x≷y troca, R↓ gira, LSTx recupera o último X. Depois de ENTER, CLx e Σ+ o próximo número substitui X sem subir a pilha.

### 1.5 Modelos
| Modelo | Para quê | O que tem |
|---|---|---|
| Calc 12c Gold | finanças | TVM, juros, datas, estatística, fluxo de caixa (NPV, IRR), amortização, depreciação, títulos, programação (99 linhas) |
| Calc 12c Platinum | finanças | o da Gold, modo ALG, 400 linhas, 30 fluxos, registradores .0–.9, desfazer |
| Calc 16c Dev | programador | bases HEX/DEC/OCT/BIN, palavra de 1 a 64 bits, complementos, bits, ponto flutuante, 203 linhas |
| Calc 10c | científica básica | trigonometria, logaritmos, estatística, 79 linhas |
| Calc 11c | científica | hiperbólicas, gama, combinações, rótulos, sub-rotinas, ISG/DSE, modo USER, 203 linhas |
| Calc 15c | científica avançada | o da 11C, números complexos, matrizes A–E, SOLVE, integral; memória da Collector's Edition (99 registradores, 672 bytes) |
| Black-Scholes | opções europeias | prêmios, gregas, paridade e passo a passo, em formulário |

### 1.6 Financeiro (12C)
- **TVM:** informe quatro de n, i, PV, PMT, FV e toque no quinto. Dinheiro que sai é negativo. `g` 7/8 escolhe BEG/END. `g` n multiplica por 12; `g` i divide por 12.
- **Fluxo de caixa:** `g` PV (CFo), `g` PMT (CFj), `g` FV (Nj); `f` PV (NPV), `f` FV (IRR).
- **Amortização:** `f` n. **Depreciação:** `f` %T (SL), `f` Δ% (SOYD), `f` % (DB). **Títulos:** `f` yˣ (PRICE), `f` 1/x (YTM). **RND:** `f` PMT.
- **Datas:** `g` 4 (D.MY) ou `g` 5 (M.DY), `g` CHS (DATE), `g` EEX (ΔDYS).
- **Registradores:** R0–R9 e .0–.9 (STO . 5). Na Gold, o programa divide a memória com eles: depois de 8 linhas, cada grupo de 7 linhas toma um registrador, de .9 para baixo (com 99 linhas sobram R0 a R6); usar um tomado dá Error 6. Na Platinum são independentes.
- **ALG (Platinum):** `f` EEX liga, `f` CHS volta ao RPN; parênteses em `g` STO e `g` RCL; sem hierarquia de operações.
- **Limpar:** `f` seguido da tecla marcada com CLEAR (REG, FIN, Σ, PRGM).

### 1.7 Científicas (10C, 11C, 15C)
- **Formato:** FIX, SCI, ENG seguidos do número de casas. **Ângulo:** DEG, RAD, GRD.
- **Estatística:** `y` ENTER `x` Σ+; depois x̄, s, L.R. e ŷ,r (na 10C também x̂,r). Registradores: R0–R5 (10C, 11C) e R2–R7 (15C).
- **Memória:** na 10C e 11C, linhas de programa e registradores dividem o mesmo espaço (`MEM` mostra). Na 15C, `f DIM (i)` reparte dados e área comum.
- **15C, complexos:** `f I` junta parte real e imaginária; `f (i)` mostra a imaginária; `g SF 8` e `g CF 8` ligam e desligam o modo. A trigonometria complexa é sempre em radianos.
- **15C, matrizes:** `f DIM` letra (linhas em Y, colunas em X); em USER, STO e RCL percorrem os elementos; `f MATRIX` 0–9; `f RESULT` escolhe o destino.
- **15C, SOLVE e ∫:** grave f(x) numa sub-rotina. SOLVE: duas estimativas e `f SOLVE` rótulo; a raiz fica em X, f(raiz) em Z. Confira Z: uma descontinuidade também troca de sinal. ∫: limite inferior ENTER superior e `f ∫` rótulo; a incerteza fica em Y e depende do formato do visor.

### 1.8 Programador (16C)
Escolha a base (HEX, DEC, OCT, BIN), o tamanho da palavra (`f WSIZE`) e o complemento (1's, 2's, UNSGN). Há AND, OR, XOR, NOT, deslocamentos, rotações, máscaras, bits, DBL× e DBL÷, janelas para números longos e decimal com `f` RCL (FLOAT) seguido de 0–9 (casas) ou ponto (científica).

### 1.9 Black-Scholes
Taxas contínuas; prazo em anos, dias úteis (252) ou corridos (365); vega e rô por 1 ponto percentual; teta por dia corrido. Fora do escopo: americanas, volatilidade implícita, árvore binomial e gráficos.

### 1.10 Diferenças em relação aos aparelhos
- Só a 12C clássica foi conferida em uma HP real (blocos da V2). Os outros modelos foram conferidos pelos exemplos dos manuais.
- A pausa (PSE) dura cerca de 1 s e qualquer tecla de cálculo interrompe o programa (R/S continua). Dentro de SOLVE ou ∫ a pausa não suspende a conta.
- Na 15C, uma tecla não interrompe SOLVE ou ∫; há um limite de passos ("Interrompido"). O último algarismo de uma integral pode diferir do manual.
- O gerador RAN# não reproduz a sequência da HP.
- Lista completa e pontos "a confirmar": [HANDOFF.md](HANDOFF.md).

---

## 2. Programação das calculadoras

### 2.1 Ideia
Um programa é a lista das teclas que você apertaria. Entra-se e sai-se do modo PRGM com P/R. R/S inicia ou retoma; um R/S gravado no programa o faz parar; PSE mostra X por cerca de 1 s.

| Modelo | P/R | Marcar começo | Executar | Particularidade |
|---|---|---|---|---|
| 12C | `f` R/S | — (por linha) | R/S | digitar substitui a linha; desvio `g` R↓ (GTO) com 2 dígitos na Gold e 3 na Platinum; testes x≤y, x=0 |
| 10C | tecla P/R | — (por linha) | R/S | digitar substitui a linha; desvio com a tecla GTO nn; testes x≤y, x=0 |
| 11C | `g` R/S | `f` SST (LBL) letra ou número | `f` letra, ou GSB n | insere linhas; ← apaga; GSB/RTN com 4 níveis |
| 15C | `g` R/S | como a 11C, mais .0–.9 | como a 11C | 7 níveis; testes TEST 0–9 |
| 16C | `g` R/S | `g` GTO (LBL) | GSB rótulo | rótulos 0–F |

Regra dos testes: **verdadeiro executa a linha seguinte; falso pula uma**.

### 2.2 Exemplos
**12C, dobrar um número:** `f` R/S, `f` R↓ (CLEAR PRGM), `2`, `×`, `f` R/S. Digite `21` e R/S: 42,00.

**11C, área do círculo:** `g` R/S, `f` SST √x, `g` √x, `f` CHS, `×`, `g` GSB, `g` R/S. Digite `7.5`, `f` √x: 176,7146.

**11C, laço:** guarde um número de controle `nnnnn.xxxyy` em I (contador, alvo, passo). ISG soma e pula quando passa do alvo; DSE desconta e pula quando chega nele.

O verso de cada modelo traz lições que gravam e executam programas.

---

## 3. Guia do código

### 3.1 Visão geral
JavaScript puro, sem framework. O **motor** (`src/engine`) não conhece a tela; a **interface** (`src/ui`) só conversa com ele por `press`, `state`, `serialize` e `restore`.

```
tecla → engine.press(id) → engine.state → renderDisplay / gaveta / verso → saveState
```

### 3.2 Motor
| Arquivo | Papel |
|---|---|
| `profiles.js` | registro dos modelos: teclas, limites, indicadores, temas |
| `engines.js` | escolhe o motor pelo perfil (`createEngine`, `restoreEngine`) |
| `engine.js` | 12C e Platinum (com `alg.js`, `tvm.js`, `cashflow.js`, `amort.js`, `depreciation.js`, `bonds.js`, `dates.js`, `program.js`) |
| `enginesci.js` | 10C e 11C (com `scimath.js`, `sciformat.js`, `programsci.js`) |
| `engine15.js` | 15C, herda o científico (com `stack15.js`, `program15.js`, `complex.js`, `matrix.js`, `numeric15.js`) |
| `engine16.js` | 16C (com `intmath.js`, `float16.js`, `program16.js`) |
| `enginebs.js` | Black-Scholes (com `blackscholes.js`) |
| `stack.js`, `registers.js`, `stats.js`, `number.js`, `errors.js` | peças comuns |
| `keymap.js`, `keymapsci.js` | teclados |

### 3.3 Interface
`app.js` monta tudo; `display.js` (visor e teclado do PC), `tape.js` (gaveta), `settings.js`, `storage.js` (um estado por modelo: `calc12c.state` e `calc12c.state.<id>`), `memories.js`, `verso.js` com `verso-data.js` e `verso-sci.js`, `bsform.js`, `colors.js`, `extras.js` (som e tela acesa), `reflex.js` (brilho), `themes.css`, `layout.css`, `sw.js` (offline).

### 3.4 Como acrescentar uma função
1. Escreva o teste em `tests/engine/`, com o exemplo do manual e a página.
2. Rode e veja falhar: `node --test tests/engine/arquivo.test.js`.
3. Dê a tecla à função no mapa do modelo (`ops` nas científicas) e escreva a operação na tabela do motor. A matemática vai num módulo puro.
4. Se entrar em programa, confira o parser e a linha gravada; se guardar estado, acrescente em `serialize` e valide em `restore` (estado inválido é recusado).
5. Rode `npm run test:all`.

### 3.5 Como acrescentar um modelo
Registre o perfil em `profiles.js` (`id`, `name`, `model`, `keys`, `keyById`, `modes`, `indicators`, `brackets`, `themes`, `defaultTheme`, `kind`), aponte o motor em `engines.js`, crie o verso em `VERSO_BY_PROFILE` e o tema em `themes.css`.

### 3.6 Testes, build e publicação
- `npm test` (motor), `npm run test:ui` (Playwright), `npm run test:all` (os dois). Em um computador novo: `npm install` e `npx playwright install chromium`.
- `node scripts/pdf-manuais.js` gera os PDFs em `docs/pdf/`. O texto do manual no app sai de `docs/MANUAL-CURTO.md` a cada build.
- `node scripts/build.js` junta tudo em `dist/calc12c-v0.1.0.html`. O empacotador só aceita `import {…} from '…';` em uma linha, `export function/const/class/let` e nomes de arquivo sem repetição. O teste limita o arquivo a 700.000 bytes.
- Push na `main` publica no GitHub Pages (`.github/workflows/pages.yml`). Antes do push, `npm run test:all` verde.

### 3.7 Convenções
Textos em português; modelos "inspirados", sem logotipos nem marcas da HP; o manual oficial do modelo é o critério; o que ele não diz fica marcado "a confirmar"; toda versão fecha com revisão registrada em `docs/revisoes/`.
