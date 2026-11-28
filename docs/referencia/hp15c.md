# Ficha de referência — HP-15C (perfil "15C")

Fonte de verdade das teclas, limites e erros do perfil `15c` (V3.4). Feita em 28/11/2026.
Manual: *HP 15c Collector's Edition Owner's Handbook*, edição 3, fev/2023 (`F:\Wanderson\Projetos\_referencias\calc-rpn\hp15c-ce-oh-en.pdf`, fora do repositório). **Páginas citadas são as impressas** (`p.N`).
O que o manual não diz está marcado **[a confirmar]** com a escolha adotada. A parte comum com a 11C (formatos, estatística, funções) segue `hp10c-11c.md`; aqui está o que muda.

## 1. Teclado (primária · f · g)
Mesmo desenho da 11C. Códigos: linha 1-4 e coluna 1-9, 0; dígitos valem o próprio dígito (p.74). A posição das teclas que mudam foi conferida pelos códigos nas listagens do manual; o desenho do teclado não saiu na extração de texto **[a confirmar no desenho: nenhuma posição ficou em conflito com as listagens]**.

| Tecla | f | g | | Tecla | f | g |
|---|---|---|---|---|---|---|
| √x | A | x² | | R/S | PSE | P/R |
| eˣ | B | LN | | GSB | CLEAR Σ | RTN |
| 10ˣ | C | LOG | | R↓ | CLEAR PRGM | R↑ |
| yˣ | D | % | | x≷y | CLEAR REG | RND |
| 1/x | E | Δ% | | ← | CLEAR PREFIX | CLx |
| CHS | MATRIX | ABS | | ENTER | RAN# | LSTx |
| 7 / 8 / 9 | FIX / SCI / ENG | DEG / RAD / GRD | | 1 | →R | →P |
| ÷ | SOLVE | x≤y | | 2 | →H.MS | →H |
| SST | LBL | BST | | 3 | →RAD | →DEG |
| GTO | HYP | HYP⁻¹ | | − | Re≷Im | TEST |
| SIN | DIM | SIN⁻¹ | | STO | FRAC | INT |
| COS | (i) | COS⁻¹ | | RCL | USER | MEM |
| TAN | I | TAN⁻¹ | | 0 | x! | x̄ |
| EEX | RESULT | π | | . | ŷ,r | s |
| 4 / 5 / 6 | x≷ / DSE / ISG | SF / CF / F? | | Σ+ | L.R. | Σ− |
| × | ∫ | x=0 | | + | Py,x | Cy,x |

Prefixo f dispensável depois de outro prefixo (p.78). Depois de STO, RCL, GTO, GSB, LBL, DIM, RESULT, x≷, DSE e ISG, as teclas de cima valem A-E, TAN vale I e COS vale (i).

## 2. Diferenças da 11C
- **Estatística em R2-R7** (n, Σx, Σx², Σy, Σy², Σxy) (p.49-51).
- **STO e RCL com + − × ÷** em R0-R9, .0-.9, I, (i) e elemento de matriz; RCL aritmético não eleva a pilha nem grava LAST X (p.43-44, Apêndice B).
- **Rótulos** A-E, 0-9 e .0-.9; **7** níveis de sub-rotina (Error 5) (p.101-105).
- **GTO CHS nnn** vai à linha (não programável) (p.82).
- **Testes:** g x≤y, g x=0 e g TEST 0-9: 0 x≠0, 1 x>0, 2 x<0, 3 x≥0, 4 x≤0, 5 x=y, 6 x≠y, 7 x>y, 8 x<y, 9 x≥y (p.91).
- **Flags** 0-9; 8 = modo complexo; 9 = estouro: o visor pisca, o programa continua; ← ou CF 9 apagam (← não apaga o número) (p.61, p.99-100). Estouro em registrador também só acende a flag 9 (p.45).
- **RI** (p.107-109): (i) endereça pela parte inteira do valor absoluto: 0-9 = R0-R9, 10-19 = R.0-R.9, acima = R20 em diante. GTO/GSB I: positivo = rótulo (0-9, 10-19 = .0-.9, 20-24 = A-E); negativo = linha, só no GTO (p.271). GSB I negativo dá Error 4 **[a confirmar]**. FIX/SCI/ENG I e SF/CF/F? I usam a parte inteira.
- CHS fora da digitação com X = 0 não habilita a elevação da pilha (p.271).

## 3. Memória (Apêndice C, p.213-218)
99 registradores: RI, R0 e R1 fixos; R2 a R97 repartidos entre **dados** (até R`dd`, inicial 19) e **área comum** (97 − dd, inicial 78). A área comum guarda programa (7 bytes por registrador, 672 bytes no máximo), matrizes (1 por elemento), pilha imaginária (5) e SOLVE/∫ (parte 2).
- `f DIM (i)`: dd = parte inteira de X; abaixo de 1 vale 1; acima de 97 = Error 10; não dá para converter registrador da área comum que esteja ocupado (Error 10). Registrador de dados ocupado pode ser convertido: o valor se perde e usá-lo dá Error 3 (p.216-217). `RCL DIM (i)` devolve dd.
- `g MEM`: `dd uu pp-b` (inicial `19 78 00-0`).
- Instruções de 2 bytes (p.218): LBL/GTO/GSB .n; SF/CF/F?; FIX/SCI/ENG; SOLVE; ∫; MATRIX n; x≷/DSE/ISG com 2-9, .n ou A-E; STO e RCL aritméticos; STO MATRIX; STO/RCL A-E ou (i) em modo USER; STO g (i) e RCL g (i). O resto é 1 byte.
- Sem espaço: linha de programa = Error 4; as demais = Error 10.

## 4. Modo complexo (Seção 11, p.120-137)
- Liga com `f I`, `f Re≷Im` ou `g SF 8`; desliga com `g CF 8` (perde as partes imaginárias). Indicador C. Ocupa 5 registradores.
- `f I`: X vira a parte imaginária, a pilha desce, T se repete (p.123).
- Elevação: igual nas duas pilhas. Número digitado ou chamado depois de função (menos ← e CLx) zera a parte imaginária de X (p.124).
- CHS, ←, CLx, STO e RCL agem só na parte real. `f (i)` mostra a imaginária (some na próxima tecla; no aparelho dura enquanto a tecla fica apertada). Fora do modo complexo dá Error 3 **[a confirmar]**.
- Complexas: √x, x², LN, LOG, 1/x, 10ˣ, eˣ, ABS (módulo), →P, →R, trigonométricas e hiperbólicas com inversas, + − × ÷, yˣ, x≷y, R↓, R↑, ENTER, LSTx. Trigonométricas em **radianos**; só →P e →R usam DEG/RAD/GRD (p.130-134).
- Testes complexos: x=0, TEST 0, 5 e 6 (p.132).
- As demais funções não mexem na pilha imaginária, nem quando descem a pilha real **[a confirmar para Py,x, Cy,x, % e Δ%]**.
- Ramos principais: ln de negativo = +iπ; asin 2,404 = 1,5708 − 1,5239i (p.133). Nos cortes de atanh e atan segue-se a mesma convenção **[a confirmar]**.

## 5. Matrizes (Seção 12, p.138-179)
- A a E; visor `A 2 3` (a máquina escreve `b` e `d` minúsculos); em forma LU, `A-- 2 3`.
- `f DIM letra` com Y = linhas e X = colunas (parte inteira do valor absoluto); algum zero = 0×0. Redimensionar mantém os elementos na ordem das linhas e completa com zeros.
- STO/RCL letra usa R0 (linha) e R1 (coluna); em USER avançam e voltam a 1,1 no fim; em programa, a linha gravada em USER mostra `u` e pula a próxima ao dar a volta. STO/RCL g letra usa a pilha (linha em Y, coluna em X) (p.143-147, 176). Elemento inexistente = Error 3.
- `f MATRIX`: 0 zera dimensões; 1 R0 = R1 = 1; 2 ZP→Z̃; 3 Z̃→ZP; 4 transposta; 5 YᵀX; 6 resíduo R − YX; 7 norma de linha; 8 Frobenius; 9 determinante (grava a LU na matriz resultado).
- `f RESULT letra` (inicial A), `STO RESULT`, `RCL RESULT`, `RCL MATRIX letra`, `STO MATRIX letra` (copia matriz ou preenche com número), `RCL DIM letra`.
- Escalar com matriz: + − × ÷ elemento a elemento; escalar em Y e matriz em X: s − m e s × m⁻¹.
- Matriz com matriz: ± (resultado pode ser X ou Y); × = YX (resultado diferente das duas); ÷ = X⁻¹Y (resultado pode ser Y; X vira LU). 1/x = inversa (em USER, f 1/x).
- Pilha (p.174-176): operações no lugar (CHS, MATRIX 2, 3, 4, ZC↔ZP) não movem nada; MATRIX 7, 8, 9 põem o número em X e a matriz em LAST X; as que gravam na matriz resultado deixam o descritor em X, guardam X em LAST X e descem a pilha quando eram duas.
- `Py,x` sobre matriz: ZC→ZP; `Cy,x`: ZP→ZC.
- MATRIX 7 e 8 em programa pulam a linha seguinte se X for número.
- Descritores: testes x=0 (falso), TEST 0 (verdadeiro), 5 e 6; com descritor em RI, (i) age na matriz nomeada.
- Inversa, determinante e ÷ até 8×8 (p.141, 269).
- Matriz singular: o pivô nulo da LU é trocado por um valor minúsculo (p.150); o app usa 10⁻¹⁰ × maior valor da coluna, e o determinante sai dessa LU **[a confirmar]**.
- Guardar elemento em matriz LU mantém a marca de LU **[a confirmar]**.

## 6. Erros (p.205-208)
0 matemática · 1 operação não matricial sobre matriz · 2 estatística · 3 registrador ou elemento inexistente · 4 linha, rótulo ou memória de programa · 5 sub-rotinas · 6 flag > 9 · 7 SOLVE/∫ recursivo · 8 sem raiz · 9 serviço · 10 memória insuficiente · 11 argumento matricial impróprio.
Matriz maior que 8×8 em inversa, determinante ou ÷: Error 11 **[a confirmar]**.

## 7. A confirmar (além dos marcados acima)
Algoritmo do RAN# (o app usa o gerador próprio das científicas; os exemplos da p.49 não se reproduzem). Formato inicial FIX 4 e limites do EEX como na 11C. Parada após 100.000 passos ou 100 pausas. `GTO CHS nnn` também vale em modo RUN.

## 8. Collector's Edition × HP-15C original (p.269-270)
O app segue a CE: 99 registradores e 672 bytes (a original tinha 67 e 448); `g MEM` inicial `19 78 00-0`; matrizes limitadas só pela memória (o texto da Seção 12 ainda fala em 64 elementos), com inversa, determinante e ÷ até 8×8.

## 9. SOLVE e integração (Seções 13 e 14, p.180-204; Apêndices D e E)
- `f SOLVE rótulo`: estimativas em Y e X; a sub-rotina recebe x em X, Y, Z e T. Saída: X = raiz, Y = estimativa anterior, Z = f(raiz), T = o Y da última execução (p.226). Estimativas iguais: a segunda difere em 1 no 7º algarismo, ou vale 1e-7 se for zero (p.192).
- Raiz: f = 0, ou duas estimativas vizinhas no 10º algarismo com sinais opostos (p.220). Por isso descontinuidade e polo que trocam de sinal aparecem como raiz, com f(x) em Z para a pessoa julgar (p.226-227). Sem raiz: Error 8 no teclado; em programa, pula a linha seguinte.
- `f ∫ rótulo`: limite inferior em Y, superior em X. Saída: X = integral, Y = incerteza, Z = superior, T = inferior. A precisão vem do formato do visor; os extremos não são avaliados (p.196-202).
- Recursão = Error 7; SOLVE dentro de ∫ e ∫ dentro de SOLVE valem. 5 registradores livres para SOLVE e 23 com ∫, ocupados enquanto a conta roda (Error 10). Em programa a instrução e a sub-rotina usam um retorno cada (p.192, p.203).
- **A confirmar / diferenças do aparelho** (o algoritmo da HP não é publicado): o app usa secante com bisseção e Romberg sobre o ponto médio. No exemplo da p.196 dá 2,4039 (exato 2,403939; o manual mostra 2,4040, dentro da incerteza) e as incertezas da p.201-202 conferem só em ordem de grandeza (até 15%). Integral que não converge termina com a incerteza do tamanho da variação (a máquina seguiria calculando). R/S na sub-rotina abandona a conta e guarda os retornos feitos nela. Uma tecla não interrompe a conta em andamento; há um limite de 2 milhões de passos, e o visor mostra "Interrompido".
