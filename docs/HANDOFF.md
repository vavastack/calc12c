# Calc RPN (Calc 12c) — estado do projeto (atualizado em 29/11/2026) — V3.0 publicada; V3.1 (HP-16C) etapa 4 feita em 26/11; V3.2 (Black-Scholes) feita em 26/11; V3.3 (HP-10C e 11C) publicada em 28/11; V3.4 (HP-15C) publicada em 28/11; V3.5 (manuais) e encerramento publicados em 28/11; acabamento final publicado em 29/11; conferência de 29/11 achou e corrigiu o funcionamento sem internet, publicado em 29/11

## O que é
Calculadora financeira RPN inspirada na HP 12C, em HTML único, offline, instalável (PWA).
Uso: ferramenta diária, item de portfólio e apoio de estudo (CPA/CPRO/contabilidade).
- Repositório: https://github.com/vavastack/calc12c (branch `main`, público)
- Site (GitHub Pages por Actions): https://vavastack.github.io/calc12c/
- Entrega a cada versão: `dist/calc12c-v0.1.0.html` (arquivo único, enviado ao Wanderson)

## Versões feitas
- **V1** (fechada): motor RPN completo no que cobre, 39 teclas, fita (tape), rótulos f/g, temas Gold (padrão) / Platinum / Retro (moderno escuro e claro), PWA offline, selo "MW RPN" no cabeçalho.
- **V1.1**: tecla ON (toque = configurações, segurar 500 ms = verso), linhas de conexão (BOND, DEPRECIATION, CLEAR, PREFIX), verso interativo (guia de fórmulas com exemplos executáveis), novas configurações, teclado cabe em tela cheia (`--app-h`).
- **V3.0 (05/11/2026):** arquitetura de perfis, 12C clássica e 12C Platinum como perfis separados, modo ALG (só na Platinum), temas fiéis por perfil e modo desenvolvedor (detalhes na seção "V3.0" abaixo).
- **V1.1.1**: tecla afunda ao tocar (só a face no Gold/Platinum), som em dois momentos (Desligado/Suave/Mecânico), vibração ao encostar (12 ms, reserva ao soltar), contorno de f/g só na face. Vibração só funciona fora do modo silencioso do Android (confirmado no S25).

## O que o motor já faz (src/engine)
TVM (n, i, PV, PMT, FV; BEGIN/END; períodos fracionários com C via STO EEX), INT, %, %T, Δ%, datas (D.MY/M.DY, ΔDYS, DATE), estatística (Σ+, x̄, s, x̄w, x̂,r, ŷ,r; registradores R1..R6), pilha RPN de 4 níveis + LSTx, STO/RCL, funções matemáticas (√x, yˣ, eˣ, LN, 1/x, n!, FRAC, INTG), formatação BR/US.
Arquivos: `engine.js` (despacho, F_OPS/G_OPS), `keymap.js` (teclas do perfil 12C), `profiles.js` (registro de perfis), `alg.js` (estado do modo ALG), `tvm.js`, `dates.js`, `stats.js`, `math.js`, `stack.js`, `registers.js`, `program.js`, `errors.js`, `number.js`.
**V2 (fechada em 05/11/2026; todos os blocos conferidos pelo Wanderson na HP real):**
- Fluxo de caixa (`cashflow.js`): CFo/CFj/Nj (g PV/PMT/FV), NPV (f PV), IRR (f FV). Até 20 fluxos, Nj de 1 a 99, guardados à parte de R0..R9 (não colidem com a estatística). Erro 6: 21º fluxo ou Nj inválido; Erro 7: IRR sem troca de sinal. `f CLEAR REG` apaga os fluxos; `f CLEAR FIN` não.
- AMORT (`amort.js`, `f n`): X = juros, Y = principal, Z = nº de prestações; PV vira o novo saldo e n soma as prestações. Juros e PMT arredondados às casas do visor a cada período. Em BEGIN a primeira prestação (após mexer em n/i/PV/PMT/FV) não paga juros.
- Depreciação (`depreciation.js`): SL (`f %T`), SOYD (`f Δ%`), DB (`f %`). n = vida, PV = custo, FV = residual, i = fator do DB em % (200 = dobrado), X = ano inteiro 1..n (senão Erro 5). Saída: X = depreciação, Y = valor depreciável restante. DB nunca desce abaixo do residual.
- Títulos (`bonds.js`): PRICE (`f yˣ`) e YTM (`f 1/x`). Cupom anual em PMT, taxa em i, preço limpo por 100 de face em PV, liquidação em Y, vencimento em X, no formato de data atual. Cupons semestrais, base 30/360 com E = 180; datas de cupom contadas para trás a partir do vencimento (fim de mês acompanha fim de mês). PRICE devolve preço em X e juros acumulados em Y; YTM devolve a taxa anual em X. Testes ancorados em exemplos PRICE/YIELD do Excel (30/360).
- RND (`f PMT`): arredonda X às casas do visor (meio para longe de zero); LSTx guarda o valor anterior.
- Verso: todos os exemplos liberados (amort, bond, depr), cada um completo a partir da calculadora limpa; resultados na tabela ESPERADO de `tests/engine/verso.test.js`.
- Correção: `bisect` do `tvm.js` estava errado para taxas negativas (intervalo invertido).
A programação (V2.1) e os demais itens que a V1 não tinha já existem; os arquivos de cada modelo estão nas seções abaixo e em `docs/MANUAL.md`.

## UI (src/ui)
`app.js` (montagem, teclas, ON, colchetes `BRACKETS`, som/vibração/animação), `settings.js` (configurações em localStorage `calc12c.settings`, VERSION 4: cores e orientação), `colors.js` (editor de cores: funções puras que geram as variáveis CSS), `memories.js` (memórias em arquivo), `extras.js` (`makeSound`, wake lock), `verso.js` + `verso-data.js` (verso; exemplo com `ready:false` mostraria "Em breve", hoje nenhum), `tape.js`, `display.js`, `reflex.js`, `layout.css`, `themes.css`, `sw.js`, `manifest.webmanifest`.
Build: `node scripts/build.js` junta tudo em um HTML (o empacotador só aceita `import {…} from '…';` em uma linha e `export function/const/class/let`).

## Testes
- `npm test` → motor (665 testes). `node --test tests/ui/*.spec.js` → interface com Playwright (155). `npm run test:all` roda os dois (cerca de 1 min 30). Num PC novo: `npm install` e `npx playwright install chromium`.
- Tudo passa na versão atual. `tests/engine/verso.test.js` tem a tabela ESPERADO dos exemplos do verso.

## Plano da V2 — "12C completa"
Ordem combinada, com números de teste para o Wanderson conferir na HP real depois de cada bloco:
1. ✅ (conferido) Fluxo de caixa: CFo, CFj, Nj (g PV/PMT/FV), NPV (f PV), IRR (f FV). Até 20 fluxos; Nj repete.
2. ✅ (conferido) AMORT (f n): amortização por intervalo, mostrando juros, principal e saldo.
3. ✅ (conferido) Depreciação: SL (f %T), SOYD (f Δ%), DB (f %).
4. ✅ (conferido) Títulos: PRICE (f yᵡ), YTM (f 1/x) — datas no modo atual (D.MY/M.DY).
5. ✅ (feito) RND (f PMT). ALG foi adiado para a V3.
6. ✅ (feito) Liberar os exemplos "Em breve" do verso (grupos amort, bond, depr) e cobrir com testes.
Critério de pronto: testes verdes e resultados idênticos aos da HP 12C real que o Wanderson tem em mãos.

## Depois da V2
- **V2.1 (feita em 05/11/2026):** grupo "Programação" (tag PRGM) no verso com 5 lições executáveis: dobro, custo líquido do manual, média, prestação com teclas financeiras e soma 1..n com laço (GTO e x=0). Variantes com `pre` gravam o programa rápido e depois animam a execução; `fullKeys` em `verso-data.js` junta as teclas; o verso sai do modo PRGM antes de rodar; cada lição mostra a listagem das linhas (`listing`). Resultados na tabela ESPERADO.
- **V1.2 (feita em 05/11/2026):** (a) Memórias em arquivo: Configurações > Memórias salva/abre/compartilha um JSON (`tipo: calc12c-memorias`) com registradores, financeiros, fluxos de caixa, programa, pilha e fita; abrir valida tudo e recusa arquivo inválido sem mexer na calculadora; compartilhar usa `navigator.share` com arquivo e, sem suporte, baixa. (b) Editor de cores: 4 cores (placa/destaque, tecla f, tecla g, visor) viram variáveis CSS inline no `<html>` e valem para qualquer tema; "Restaurar" volta ao tema. (c) Orientação: automática/em pé/deitado via `screen.orientation.lock`, reaplicada ao abrir; no Android costuma exigir o app instalado ou tela cheia (não testado em aparelho real; o painel avisa quando o navegador recusa).
- **V3 (plano atualizado em 05/11/2026, 10:34):** app completo, com todos os modelos, ênfase no que importa agora. Descrição de cada calculadora em `docs/CALCULADORAS.md`. Nova ordem (a 16C subiu porque é independente das demais):
  - ✅ V3.0 arquitetura de perfis + ALG fiel à 12C Platinum (feita em 05/11/2026).
  - ✅ V3.1 HP-16C: **etapa 1 feita** (teclado, motor de inteiros, bases, verso); etapas 2 e 3 feitas (programação, I e (i), B?/F?, f MEM, tema, ponto flutuante); etapa 4 (conferência com o manual) feita em 26/11. Ver "V3.1 — HP-16C" abaixo.
  - ✅ V3.2 Black-Scholes, perfil com formulário (feita em 26/11/2026; ver "V3.2" abaixo).
  - ✅ V3.3 HP-10C e 11C (feita em 27 e 28/11/2026; ver "V3.3" abaixo).
  - ✅ V3.4 HP-15C: base, complexos, matrizes, SOLVE e integração (feita em 28/11/2026). Ver "V3.4 — HP-15C" abaixo.
  - Gargalo: só há HP 12C real para conferir; nos demais perfis o critério de pronto são os exemplos dos manuais oficiais (https://literature.hpcalc.org/).
  - **Diferenciação entre modelos (decidido):** cada perfil tem seu mapa de teclas, com legendas próprias das teclas e das funções f/g (o formato físico da série é parecido). O nome do modelo aparece no topo da calculadora, trocando conforme o perfil (12C, 10C, 11C, 15C, 16C). O indicador RPN/ALG só existe no perfil 12C, pois a Platinum é a única da família com os dois modos; as demais são só RPN e não mostram indicador. Cada perfil deve seguir o manual oficial do modelo com fidelidade (inclusive o ALG da Platinum). Cores de teclas continuam globais (editor de cores). Usar sempre "inspirada", sem logotipos nem marcas da HP.
- ✅ **V3.5 — Manual próprio** (28/11/2026): `docs/MANUAL-CURTO.md` e `docs/MANUAL.md` (uso, programação e guia do código), em Markdown e em PDF (`docs/pdf/`, gerados por `scripts/pdf-manuais.js`); o curto também abre dentro do app. A conversa de estudos fica à disposição dele.
- **Integração com o Pista Financeira: FORA DO ESCOPO (decisão do Wanderson em 22/11/2026).** Não planejar, não propor e não implementar. O PWA continua separado.

## Escopo e calendário (encerrado em 28/11/2026)
Todas as etapas do plano foram feitas em 28/11, antes do prazo de 11/12: V3.3, V3.4, V3.5, pendências e encerramento. Em 29/11 os 5 agendamentos locais foram excluídos. A rotina antiga da nuvem (`trig_01JvzJvWygyK5ND4ezBVe8KK`) está pausada; só pode ser excluída pelo aplicativo.

## V3.0 — perfis e modo ALG (feita em 05/11/2026)
**Perfis (`src/engine/profiles.js`):** cada perfil tem `id`, `name` (título no topo), `model`, `keys` e `keyById` (mapa de teclas), `modes` (`['rpn','alg']` na 12C), `indicators` do visor e `brackets` (linhas de ligação). `registerProfile` / `getProfile` / `listProfiles` / `hasProfile`. Hoje há dois: `12c` (clássica: só RPN, tema Gold, 7 indicadores, sem rótulos RPN/ALG e g ( )) e `12cp` (Platinum: RPN e ALG, tema Platinum, 10 indicadores, rótulos f RPN/f ALG e g ( ) em `KEYS_PLATINUM`, título em duas linhas "Platinum" / "12c" via `title`). Um perfil novo é registrar um objeto desses (e dados de verso em `VERSO_BY_PROFILE`, em `verso-data.js`).
- O `Engine` recebe `{ profile, mode }`, guarda os dois (`engine.profile`, `engine.mode`), mantém no `reset()` e na serialização. Estado salvo antigo, sem `profile`/`mode`/`alg`, abre como 12C em RPN.
- Armazenamento por perfil (`storage.js`): 12C continua em `calc12c.state` (nada se perde); os outros em `calc12c.state.<id>`; perfil em uso em `calc12c.profile`. Troca de perfil nas Configurações > Calculadora: guarda o estado do atual, carrega o do novo e refaz teclado, título, selo, indicadores e verso (`ctx.setProfile`, `ctx.adoptProfile`). Temas e cores continuam globais.
- Memórias em arquivo: `versao: 2` com `perfil`; arquivo da versão 1 (sem perfil) abre como 12C; arquivo de outro perfil troca para ele; perfil desconhecido é recusado.
- `program.js` ainda usa o mapa de teclas da 12C para listar linhas (ok enquanto só há a 12C; passa a depender do perfil quando entrar o 2º perfil programável).
**Temas por perfil (fiéis por padrão):** cada perfil tem `themes` e `defaultTheme` (`allowedThemes`, `themeFor` em `profiles.js`): Gold na clássica, Platinum na Platinum, Retro (vidro) nos dois. `settings.theme` é `null` até a pessoa escolher um tema; sem escolha vale o padrão do perfil, e escolha que o perfil não oferece volta ao padrão dele.
**Modo desenvolvedor (settings VERSION 5, campo `dev`):** liga com 7 toques seguidos (até 2 s entre eles) na linha "Versão" em Configurações > Mais; a contagem aparece a partir do 3º toque. Libera: grupo **Cores** (editor de cores; sem o modo desenvolvedor as cores salvas não valem, mas ficam guardadas) e **todos os temas em qualquer modelo** (Gold e Platinum nos dois). Grupo "Desenvolvedor" com botão Desativar; "Redefinir configurações" também desliga. API para testes: `window.calc12c.settings.setDev(bool)`.
**Escopo da Platinum (fechado):** os limites e comportamentos que variam por modelo ficam no perfil (`profiles.js`, `LIMITS_12C` como padrão): `maxLines` 99 / **400**, `maxFlows` 20 / **30** (CFo + 30 CFj), `regCount` 10 / **20** (R0-R9 + .0-.9 = índices 10 a 19; `STO . d`, `RCL . d`, `STO + . d`; estado pendente `'sto.'`/`'rcl.'`/`'stoop.'`), `undo` (**g − = ←** Backspace e **g ÷ = Undo**, indicador `UNDO` no visor), `clearPrgmKeepsPc` (f CLEAR PRGM em RUN mantém a linha atual; em PRGM apaga e vai a 000 nos dois). Linha do programa e GTO têm 3 dígitos na Platinum (`engine.lineWidth`); no verso os exemplos de programa ganham um zero no GTO (`forPlatinum` em `verso-data.js`). f RPN / f ALG gravam-se como 42 16 / 42 26 e rodam. Estados salvos da Platinum com 10 registradores abrem com 20.
- **Undo:** só desfaz limpezas (CLx, g ←, f CLEAR REG / Σ / FIN), como o manual diz; `press()` tira um instantâneo (`serialize`) antes da limpeza e `g Undo` o restaura (`_undo`); qualquer outra tecla, exceto f e g sozinhos, apaga a chance (`state.undo`). Não desfaz conta aritmética. Em PRGM, g ← e g Undo são ignoradas (não gravam linha).
- **A confirmar na Platinum real:** g ← em modo PRGM (aqui ignorada; a máquina pode apagar a linha); o texto de g MEM com mais de 99 linhas (aqui só não quebra); mapa de memória da Platinum (os registradores são independentes das linhas; não há o compartilhamento da clássica). A clássica ganhou R.0-R.9 em 28/11, com a memória dividida com o programa (8 linhas livres; depois cada 7 linhas tomam um registrador, de R.9 para baixo; Error 6 ao usar um tomado). Conferido por ele na 12C real em 29/11.
**ALG (`alg.js` guarda o estado; a lógica está em `engine.js`, métodos `_alg*`):** Só no perfil Platinum: f EEX = ALG, f CHS = RPN (rótulos dourados nas teclas); g STO = "(", g RCL = ")". Visor da Platinum ganhou RPN, ALG e ( ); o selo do topo mostra RPN ou ALG. Na clássica essas teclas não fazem nada. Regras, todas do Apêndice B do manual da Platinum:
- Contas da esquerda para a direita, **sem hierarquia** (1 + 2 × 3 = 9; 456 − 75 ÷ 18,5 × 68 ÷ 1,9 = 737,07 com 381,00 / 20,59 / 1.400,43 no caminho). Dois operadores seguidos: vale o último.
- ENTER é "=": com conta pendente calcula e fecha os parênteses; sem conta pendente é o ENTER da pilha (por isso `A ENTER B Δ%` e as funções de datas/títulos funcionam igual ao RPN).
- Parênteses até 13 abertos (o 14º dá Error 4 — **código do erro a confirmar**); ")" sem "(" é ignorado.
- %: com + ou − pendente dá o valor líquido (200 − 25 % = 150); com × ou ÷ usa o número ÷ 100 (200 × 25 % = 50); sem conta só divide por 100. Δ% e %T usam o número antes do operador pendente como Y e ignoram o operador.
- CLx apaga o número; CLx duas vezes cancela as operações pendentes. Erro cancela as pendentes. Trocar de modo, f CLEAR REG e f CLEAR Σ também.
- LAST X no ALG: g LSTx troca X com LAST X sem elevar a pilha; o visor vai para LAST X quando se começa a digitar um número novo. Resultados concluídos sobem pela pilha de histórico (x≷y e R↓ mexem nela).
- Programas gravados em RPN rodam em ALG como a máquina faria (25 ENTER 3 ÷ dá 3 em ALG e 8,33 em RPN, caso do fórum do HP Museum).
- Verso: grupo ALG com 5 exemplos executáveis (só na Platinum, via `VERSO_BY_PROFILE`); exemplos dos outros grupos passam a calculadora para RPN antes de rodar (aviso na tela).
- **Pontos a confirmar** (o manual da Platinum só pôde ser lido em resumo; o Wanderson tem a 12C clássica e não confere o ALG na máquina): código de erro do 14º parêntese; display exato do % com + e − (o app mostra o líquido na hora); detalhes do LAST X e do histórico no ALG (manual, p. 239).

## V3.1 — HP-16C (etapa 1)
Perfil `16c` (`kind: 'int'` em `profiles.js`) com motor próprio **`engine16.js`** (`Engine16`) e aritmética em **`intmath.js`**. `engines.js` escolhe o motor pelo perfil (`createEngine`, `restoreEngine`); a interface usa só essas duas funções. `loadInto` (memories.js) troca também o protótipo, porque o mesmo objeto de motor passa de `Engine` para `Engine16` ao trocar de modelo.
- **Valores:** BigInt "crus" (padrão de bits, 0 a 2^ws − 1); o complemento (`'2'`, `'1'`, `'u'`) só decide como o padrão é lido. Palavra de 1 a 64 bits (`f WSIZE`, 0 = 64), base HEX/DEC/OCT/BIN, flags 0 a 5 (C = flag 4, G = flag 5). Liga em HEX, 16 bits, complemento de 2 (manual, p. 20). `state` traz textos prontos (`texts`) e valores como strings.
- **Teclado** (`KEYS_16C`, ids `da`..`df` para A-F): + − × ÷, RMD, AND/OR/XOR/NOT, SL SR RL RR RLn RRn RLC RRC RLCn RRCn ASR LJ, MASKL MASKR, #B, SB CB, SF CF, ABS, √x, 1/x inteiros, DBL× DBL÷ DBLR, SHOW (f + base), STATUS, WINDOW e g < >, 1's 2's UNSGN, STO/RCL 0-F e .0-.F (32 registradores), pilha completa, LSTx, BSP. GSB GTO R/S SST ligadas na etapa 2 (ver abaixo).
- **Visor:** base em letra no fim (`FF h`), janelas de 8 dígitos em todas as bases, zeros à esquerda com flag 3; indicadores C e G; selo do topo mostra o modelo. Fita/gaveta mostram pilha e registradores na base atual (sem n/i/PV/PMT/FV).
- **Conferido contra o manual (exemplos):** 32767 × 2 → 32766 com G (guarda sinal e os bits baixos da grandeza); 66 ÷ 7 → E com C, E ÷ 2 → 7 sem C; 50 CHS em 8 bits = CE h, −50 d, −49 d em complemento de 1; STATUS "2-16-0000".
- **Verso da 16C:** 3 grupos (bases, lógica de bits, carry e estouro), 16 variantes, testadas em `ESPERADO_16C`.
- **Etapa 2 (feita em 08/11/2026):** programação em `program16.js` (códigos de tecla, `lineDone`, `lineText`, testes, `memInfo`) e `engine16.js` (`_recordPress` grava em PRGM; `_control` trata GSB/GTO/RTN/LBL/DSZ/ISZ/testes/R/S/SST/BST/PSE/B?/F?/MEM; `_run` com limite de 200000 passos). Cada linha é a lista de teclas da instrução e a execução reaproveita `_pressRaw`, então o programa faz exatamente o que o teclado faz. Limites: 203 linhas (Error 4), 4 sub-rotinas (Error 5). Registrador I (`STO/RCL f SST`), (i) (`STO/RCL f R/S`), `x≷I`, `x≷(i)`, `GTO/GSB I` (I = rótulo 0-F). Códigos de erro: flag/janela 1, bit 2, registrador 3, rótulo/linha/memória 4, aninhamento 5. Tema próprio `[data-model="16c"]` (grafite, f laranja, g azul). Estado serializado ganhou prog, pc, prgm, ret, idx (compatível com salvos antigos).
- **Ponto flutuante (etapa 3, 08/11/2026):** `float16.js` (arredondamento a 10 dígitos, formato fixo 0-9 e científico, Y×2^X ao entrar, truncamento ao voltar) e, no `engine16.js`, `fmode`/`fst`/`fregs`/`fent`. `f FLOAT n` (ou `.` para científico) entra no modo decimal; HEX/DEC/OCT/BIN voltam ao inteiro. Em decimal funcionam dígitos, `.`, `f CHS` (EEX), CHS, BSP, ENTER, x≷y, R↓/R↑, + − × ÷, 1/x, √x, LSTx, CLx, STO/RCL, testes e programas; o resto (bits, bases, janelas) não age. Estouro vai a ±9,999999999e99 com flag 5; divisão por zero e √ de negativo dão Error 0; RCL de registrador com inteiro não nulo dá Error 6. Segundo o manual: carry (flag 4) não muda em decimal e CHS não encerra a digitação decimal.
- **GTO . nnn** (3 dígitos, RUN e PRGM, não programável, Error 4 se a linha não existe) feito em 08/11/2026.
- **Etapa 4 (26/11/2026), conferida com o Collector's Edition Owner's Handbook, edição 2, nov/2025** (https://literature.hpcalc.org/official/hp16c-ce-oh-en.pdf; testes em `tests/engine/hp16c-manual.test.js`, com as páginas). Corrigido: DBL÷/DBLR leem Y (alto) e Z (baixo); DBL× e DBL÷ em complemento de 1; Error 0 quando o quociente não cabe; SB, CB e B? usam palavra em Y e bit em X (SB/CB descem a pilha, B? não mexe); WSIZE desce a pilha, usa o valor absoluto e dá Error 2 acima de 64; limites de MASKL/MASKR e das rotações; × não mexe no carry; RMD não mexe em flags; √x não mexe em G; empréstimo no complemento de 1; 1/x só no decimal; janela de 8 dígitos em BIN; liga em HEX; visor `P-b r-rrr`; decimal fixa 56 bits e a volta ao inteiro dá mantissa de 32 bits em Y e expoente de 2 em X; complemento, STATUS, SF/CF e CLEAR REG no decimal; registrador I com 68 bits e (i) pelo valor absoluto. Programas gravados antes (SB/CB/B? com dígito) continuam rodando como antes. O manual não tem Desfazer.
- **Diferenças da 16C que ficam** (e por quê): registradores fixos em 32 (a máquina os cria conforme o programa; mudar altera o formato salvo e os endereços indiretos); Z, T e LAST X zerados na volta ao inteiro (o app não imita o formato interno da máquina no decimal); a mantissa de f CLEAR PREFIX aparece até a próxima tecla. **A confirmar:** B? não mexer na pilha.
- **Resolvidas em 28/11:** registrador I único nos dois modos (STO/RCL I, (i), x≷I, x≷(i), GTO I, GSB I, ISZ, DSZ no decimal), mantissa no decimal, limite do EEX e digitação fora da faixa no decimal.

## V3.2 — Black-Scholes (26/11/2026)
Desenho aprovado: `docs/superpowers/specs/2026-11-26-black-scholes-design.md` (baseado nos programas ANBIMA v1.2: C-Pro I 1.9.4 e C-Pro R 3.3.4).
Perfil `bs` (`kind: 'form'`, sem teclado): `blackscholes.js` (cálculo), `enginebs.js` (estado), `bsform.js` (tela). Mostra prêmios, situação, valor intrínseco e no tempo, setas "se aumentar", passo a passo, paridade e gregas; verso com conceitos. Taxas contínuas; vega e rô por 1 p.p.; teta por dia corrido. Fora: binomial, gráficos de estratégias, volatilidade implícita, americanas. Conferência: exemplos do livro do Hull, paridade e derivadas numéricas.

## V3.3 — HP-10C e HP-11C (27 e 28/11/2026)
Perfis `10c` e `11c` (`kind: 'sci'`, nomes "Calc 10c" e "Calc 11c", só RPN), com um motor comum: `enginesci.js` (teclas, pilha, registradores, estatística, programação), `scimath.js` (funções puras), `sciformat.js` (FIX/SCI/ENG), `programsci.js` (instruções, linhas, ISG/DSE, memória), `keymapsci.js` (teclados) e `ui/verso-sci.js`. O que muda entre os modelos é dado do perfil. Fonte de verdade, com páginas dos manuais: `docs/referencia/hp10c-11c.md`; ela corrige o plano em pontos como: a 10C não tem tecla g, substitui linhas em vez de inserir e desvia por número de linha.
Revisão de fechamento (Codex + Opus): `docs/revisoes/2026-11-28-v3.3.md`. Build com limite de 700.000 bytes.
- **Resolvido em 28/11:** o PSE suspende o programa na tela e qualquer tecla o interrompe (12C, 10C, 11C, 15C e 16C). **A confirmar:** EEX ignora o 3º dígito do expoente (código comum; o manual não diz se os dígitos rolam).
- **A confirmar** (o manual não diz; escolha adotada na ficha): formato inicial FIX 4; ← fora da digitação como CLx; `tan 90°` e `HYP⁻¹ TAN` de ±1 como estouro; `x!` de inteiro negativo dá Error 0; CLEAR REG da 11C zera o RI; `STO op (i)` sobre o RI dá Error 3; algoritmo do RAN# (o app usa gerador próprio); linha atual depois de R/S, erro ou estouro; parada após 100.000 passos ou 100 pausas; iniciar pelo teclado (R/S após GTO, GSB) limpa retornos; `STO ENTER` sem f grava a semente do RAN#; `STO op .n` e `STO op I` são ignorados.

## V3.4 — HP-15C, parte 1 (28/11/2026)
Perfil `15c` ("Calc 15c", `kind: 'sci'`, `advanced: true`). Motor `engine15.js` (`Engine15` herda `EngineSci`), com `stack15.js` (pilha imaginária), `program15.js` (parser, linhas, 1 ou 2 bytes, memória), `complex.js` e `matrix.js` (funções puras). `enginesci.js` ganhou só pontos de extensão (`_ops`, `_parse`, `_text`...); a 10C e a 11C não mudaram de comportamento. Fonte de verdade, com páginas: `docs/referencia/hp15c.md`. Plano: `docs/superpowers/plans/2026-11-28-v3.4-hp15c.md`.
- **Feito:** teclado; registradores com aritmética em STO e RCL, I e (i); estatística em R2-R7; programação com rótulos .0-.9, 7 sub-rotinas, flags 0-9, TEST 0-9, GTO CHS nnn; memória de 99 registradores (`f DIM (i)`, `g MEM`, Errors 4 e 10); modo complexo; matrizes A-E (MATRIX 0-9, LU, ±×÷, inversa, matrizes complexas, USER com R0/R1); gaveta, indicador C, visor piscando, tema e verso (complexos e matrizes).
- **Testado com o manual:** exemplos das p.43-57, 70-74, 80, 93-97, 102-104, 111-115, 122-136 e 138-171, em `tests/engine/hp15c*.test.js`. Sem teste próprio: exemplos de edição da p.83-85, problemas da p.81 e o método alternativo de sistema complexo grande (p.171-172, sem números).
- **Parte 2 (28/11):** SOLVE e ∫ em `numeric15.js` (funções puras) e `engine15.js` (chamada da sub-rotina, retornos, registradores reservados, Errors 7, 8 e 10), com os exemplos das p.181-204 e um grupo no verso. Regras e diferenças em relação ao aparelho: `docs/referencia/hp15c.md`, §9.
- **Revisão (Codex + Opus):** `docs/revisoes/2026-11-28-v3.4.md`. Build abaixo do limite de 700.000 bytes.
- **Diferenças da 15C que ficam:** tecla não interrompe SOLVE ou ∫ em andamento (exigiria rodar o cálculo fora da tela; há limite de passos); incerteza e último algarismo da integral diferem um pouco do manual. **A confirmar** (o manual não diz): pilha imaginária e LAST X imaginário nas funções só reais e de matriz.
- **A confirmar** (o manual não diz; escolha adotada na ficha): `f (i)` fora do modo complexo dá Error 3; funções só reais (Py,x, Cy,x, %, Δ%) não mexem na pilha imaginária; ramos de atanh e atan nos cortes; matriz singular (pivô trocado por 10⁻¹⁰ da coluna, determinante tirado dessa LU); STO em matriz LU mantém a marca; mais de 8×8 em inversa, determinante ou ÷ dá Error 11; GSB I negativo dá Error 4; algoritmo do RAN# (exemplos da p.49 não se reproduzem); posições do teclado conferidas pelas listagens e pelo texto, não pelo desenho (o desenho não saiu na extração).
- **Diferença do aparelho:** `f (i)` e o nome do elemento (`A 1,1`) aparecem por um instante, em vez de enquanto a tecla fica apertada.

## Próximo passo
Nenhum: projeto fechado em 29/11/2026. Para retomar (correção, melhoria ou conversa de estudos), abrir uma sessão neste projeto e dizer o modelo, as teclas e o que apareceu no visor. As diferenças e os pontos "a confirmar" de cada modelo seguem registrados abaixo.

## Marcas e temas
Gold e Platinum são as marcas dos modelos. Título em duas linhas nos dois: "Gold" / "Platinum" grande e "Calc 12c" pequeno embaixo. Em Configurações o tema da placa do próprio modelo se chama **Padrão** (dourada na clássica, prateada na Platinum) e o outro é **Retro**; no modo desenvolvedor a lista também mostra a placa da outra marca. Lista de modelos: "Calc 12c Gold", "Calc 12c Platinum", "Calc 16c Dev", "Calc 10c", "Calc 11c", "Calc 15c", "Black-Scholes (opções)".

## Cuidados conhecidos
- Até 29/11/2026 o `sw.js` publicado tinha erro de sintaxe: o app do site não funcionava sem internet. O build agora valida a sintaxe e `tests/ui/pwa.spec.js` testa o pacote como é publicado.
- PWA instalado só atualiza depois de fechar por completo e reabrir (uma ou duas vezes).
- O proxy desta sessão bloqueia push de tags: a tag v0.1.0 existe só local.
- Promessas de View Transitions precisam de `.catch`.
- Teclas f/g + dígito: o chip do verso `g 4` conta como uma tecla só.

## Decisões do chat (só acrescentar, com data)
- 2026-11-22: execução dividida em dezembro (16C etapa 4, Black-Scholes, 10C/11C) e janeiro (15C, manual, encerramento); rodadas segunda e quinta, 11h19.
- 2026-11-22: integração com o Pista Financeira fora do escopo.
- 2026-11-22: a Calc RPN é um produto. No Escritório MW entra só como visualizador de vendas (divisão Vendas); o Escritório não lê o GitHub nem o código.
- 2026-11-22: revisão de fechamento unificada (Opus + Codex somente leitura), sem pedido manual.

- 2026-11-26: plano da V3.3 aprovado, com as 4 decisões: baixar os manuais da 10C e 11C para `F:\Wanderson\Projetos\_referencias\calc-rpn\`; limite do build em 700.000 bytes; um commit por tarefa no branch local `v3.3`, push na `main` só com novo OK; nomes "Calc 10c" e "Calc 11c" com cores próprias no Retro. Execução em 27/11, por esta forma: a própria sessão executa, com revisão Opus + Codex no fim.
- 2026-11-26: o Wanderson pediu para atualizar a série de agendamentos com o novo escopo; o calendário de dezembro e janeiro foi redistribuído a partir da V3.4 (seção "Escopo e calendário"). Mesmos dias e horário.
- 2026-11-26: o Wanderson pediu para eliminar a rotina e criar outra, porque o projeto está adiantado e deve terminar antes. Sem preferência de ritmo; adotado o recomendado: dias úteis às 10h a partir de 01/12. Vale sobre o calendário anterior do mesmo dia.
- 2026-11-26: novo calendário pedido pelo Wanderson: HP-15C (duas partes e revisão) em dias seguidos, os manuais no mesmo dia, depois pendências e encerramento: 3 dias além de 27/11 (28, 29 e 30/11). Vale sobre os calendários anteriores.
- 2026-11-26: o Wanderson pediu para dividir os pesos e alocar o plano até 11/12. Vale sobre os calendários anteriores (substitui o de 28 a 30/11).
- 2026-11-26: o Wanderson pediu para não ter sessão todo dia: HP-15C em 2 partes, os manuais no mesmo dia, pendências junto do encerramento. Alocado em 30/11, 03/12, 07/12 e 10/12. Vale sobre os calendários anteriores.
- 2026-11-26: autorizado baixar o manual da HP-15C. Salvo em `F:\Wanderson\Projetos\_referencias\calc-rpn\hp15c-ce-oh-en.pdf` (https://literature.hpcalc.org/official/hp15c-ce-oh-en.pdf, Collector's Edition Owner's Handbook, edição 3, fev/2023; 8.533.298 bytes). Onde a Collector's Edition diferir da HP-15C original, registrar em "Perguntas para o Wanderson".
- 2026-11-28: o Wanderson autorizou publicar a V3.3 (junção de `v3.3` na `main` e push).
- 2026-11-28: o Wanderson pediu para antecipar o plano e começar a HP-15C em 28/11 às 14h50. As demais datas seguem (03/12, 07/12, 10/12).
- 2026-11-28: o Wanderson autorizou o commit local da HP-15C parte 1 (branch `v3.4`; push só com novo OK).
- 2026-11-28: o Wanderson mandou começar a parte 2 da HP-15C em 28/11 (antecipada de 03/12); a sessão agendada de 03/12 foi desativada.
- 2026-11-28: o Wanderson autorizou commitar e publicar a V3.4 (junção de `v3.4` na `main` e push).
- 2026-11-28: o Wanderson mandou fazer agora as rodadas restantes (manuais, pendências e encerramento); as sessões de 07/12 e 10/12 foram desativadas.
- 2026-11-28: o Wanderson autorizou commitar e publicar o encerramento.
- 2026-11-28: o Wanderson pediu para terminar tudo, cada detalhe, e incluir o acesso ao manual no app.
- 2026-11-29: o Wanderson autorizou commitar e publicar o acabamento final.
- 2026-11-29: o Wanderson pediu para adiantar o que desse: fazer as conferências, limpar os agendamentos e deixar para ele só o essencial.
- 2026-11-29: resultado informado pelo Wanderson para o teste dos registradores .0 a .9: "funciona nas duas". Entendido como: a 12C real e o app se comportaram igual.
- 2026-11-29: o Wanderson autorizou commitar e publicar a correção do uso sem internet ("Ja deu certo. pode publicar").
- 2026-11-29: o Wanderson pediu para finalizar tudo e eliminar as rotinas desnecessárias. Interpretado como as rotinas deste projeto; as dos outros projetos não foram tocadas.
- 2026-11-29: o Wanderson autorizou o commit e o push do fechamento.

## Elos com outros projetos
- Métricas de venda da Calc RPN (dono: Calc RPN; consumidor: Escritório MW): contrato de dados a definir (vendas, receita, acessos), versionado. Hoje sem dado de venda.

## Perguntas para o Wanderson
- (28/11) A HP-15C Collector's Edition difere da original: 99 registradores e 672 bytes (a original tinha 67 e 448) e matrizes limitadas só pela memória. **Adotado:** seguir a Collector's Edition, que é o manual autorizado. Se preferir a original, mudam os limites de memória e o texto do `g MEM`.

## Não conferido
- Uso sem internet e instalação: conferidos no Chromium de teste depois da correção de 29/11; falta o celular real.
- Acabamento de 28/11: pausa de programa e manual no app só no Chromium de teste; últimas correções revisadas só pelo Codex.
- Correções da 16C do encerramento e os manuais: revisados só pelo Codex (sem Opus, para poupar o limite); os últimos ajustes têm teste, sem nova revisão.
- V3.4 (HP-15C, parte 1) sem aparelho real e sem teste no celular; SOLVE e ∫ conferidos só pelos exemplos do manual.
- V3.3 sem aparelho real (HP-10C e 11C) e sem teste no celular; conferida pelos exemplos dos manuais e no Chromium de teste.
- Etapa 4 da 16C não conferida em aparelho real nem no celular.
- V3.2 não conferida no celular (teclado numérico do aparelho e instalação); só no Chromium de teste.
- Instalação do app depois da mudança no manifest embutido: conferida só no Chromium de teste (sem erros), não no celular.
- Testes de tela que falhavam de vez em quando (`glow.spec.js`, `reflex.spec.js`) foram ajustados em 28/11 e passaram em repetições; observar nas próximas rodadas. O do modo desenvolvedor (7 toques) falhou uma vez em 28/11 e passou ao repetir.

## Registro (últimas 10 entradas)
- 2026-11-29 | interativo | fechamento: correção offline publicada (c07d3dc); nenhum agendamento local; branches v3.3 e v3.4 (já na main) apagados | consumo: 1 listagem de rotinas
- 2026-11-29 | interativo | conferência do site em tela de celular (180 exemplos do verso sem erro); achado o service worker com erro de sintaxe desde a v0.1.0 (sem uso offline no site) e corrigido, com 2 testes; app sem impedimento de instalação no Chromium; 5 agendamentos excluídos; CLAUDE.md atualizado; publicação autorizada | consumo: sem revisor
- 2026-11-28 | interativo | acabamento: manual no app e em PDF, PSE interrompível, R.0-R.9 na 12C, erro do PSE na 12C e na 16C; revisão Codex (7 de 8 corrigidos); publicado em 29/11 | consumo: 1 revisão Codex (65 mil)
- 2026-11-28 | interativo | V3.5 manuais, pendências da 16C, testes de tela e encerramento; revisão Codex (todos os achados tratados); publicação autorizada | consumo: 1 revisão Codex (95 mil)
- 2026-11-28 | interativo | V3.4 parte 2: SOLVE e integral; revisão Codex (8 de 10 corrigidos) e Opus (2 importantes corrigidos); parou uma vez no limite de gastos | consumo: 1 revisão Codex (95 mil), 1 Opus (cerca de 163 mil)
- 2026-11-28 | agendado | V3.4 HP-15C parte 1 (base, complexos, matrizes), 602 testes do motor e 152 de interface verdes; sem commit | consumo: manual da 15C lido por trechos; sem busca na web e sem revisor
- 2026-11-28 | interativo | V3.3 fechada: achados do Codex (7 de 8) e do Opus corrigidos; publicação autorizada | consumo: 1 revisão Opus (cerca de 188 mil tokens), Codex rodado em 27/11
- 2026-11-27 | agendado | V3.3, tarefas 1 a 8, parou no limite mensal de gastos durante a revisão | consumo: manuais da 10C e 11C
- 2026-11-26 | interativo | rodadas finais agendadas: 4 sessões de 30/11 a 10/12 (docs/RODADAS-FINAIS.md); manual da 15C baixado (autorizado) | consumo: n/a
- 2026-11-26 | interativo | calendário das rodadas redistribuído; rotina da nuvem desativada e substituída pela tarefa local `calc-rpn-rodadas` | consumo: Deck e 1 rotina lidos
- 2026-11-26 | interativo | V3.2 Black-Scholes; revisão Codex + Opus (docs/revisoes/2026-11-26-v3.2.md); teste instável do brilho corrigido; commit e push autorizados pelo Wanderson | consumo: 2 buscas, 3 PDFs ANBIMA, 1 revisão
- 2026-11-26 | interativo | tamanho do build: 589.346 → 516.369 bytes (manifest sem base64 duplo e sem CR); limite do teste segue 600.000 e o Wanderson admite aumentar para as próximas calculadoras | consumo: n/a
- 2026-11-26 | interativo | Playwright instalado (autorizado); 2 testes de interface consertados; 16C etapa 4; revisão Opus + Codex (docs/revisoes/2026-11-26-v3.1-etapa4.md); commit e push autorizados | consumo: manual lido por trechos; 1 revisão
