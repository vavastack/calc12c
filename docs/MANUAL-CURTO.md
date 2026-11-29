# Calc RPN — manual curto

Calculadora offline inspirada na série HP Voyager, mais um perfil Black-Scholes.
Instale pelo menu do navegador para usar sem internet.

## Primeiros passos
| Para | Faça |
|---|---|
| Abrir as configurações | toque em **ON** |
| Abrir o verso (guia com exemplos que se executam) | segure **ON** |
| Trocar de modelo | Configurações > Calculadora > Modelo |
| Ver a fita e a memória | puxe o visor para baixo |
| Trocar 1.234,56 por 1,234.56 | toque em **BR/US** no visor |
| Salvar ou abrir a memória em arquivo | Configurações > Memórias |
| Ler este manual no app | Configurações > Mais > Manual |

Cada modelo guarda a própria memória. As teclas **f** e **g** escolhem a função escrita acima ou abaixo da tecla.

## RPN em quatro linhas
Primeiro os números, depois a operação. **ENTER** separa dois números. Resultados intermediários ficam na pilha (X, Y, Z, T).

`(12 + 3) × 5` → `12` ENTER `3` `+` `5` `×` → **75,00**

## Exemplos por modelo
Cada linha parte da calculadora limpa. Os números abaixo são os do visor.

### 12C e 12C Platinum (financeira)
| Conta | Teclas | Visor |
|---|---|---|
| Prestação: 30 anos, 5,25% a.a., 50.000 | `f` x≷y, `30` `g` n, `5.25` `g` i, `50000` PV, PMT | -276,10 |
| Juros simples: 30 dias, 7%, 450 | `f` x≷y, `30` n, `7` i, `450` CHS PV, `f` i | 2,63 |
| 200 menos 25% | `200` ENTER `25` % `−` | 150,00 |
| VPL a 10%: −1000; 400, 500, 600 | `f` CLx, `1000` CHS `g` PV, `400` `g` PMT, `500` `g` PMT, `600` `g` PMT, `10` i, `f` PV | 227,65 |
| TIR do mesmo fluxo | os fluxos acima e `f` FV | 21,65 |
| 31/05/2003 + 120 dias (D.MY) | `g` 4, `31.052003` ENTER `120` `g` CHS | 28,09,2003 7 |
| Registrador .5 (12C) | `7` STO `.` `5` | 7,00 |
| Só na Platinum, modo ALG: 1 + 2 × 3 | `f` EEX, `1` `+` `2` `×` `3` ENTER | 9,00 |

No ALG da Platinum não há hierarquia: a conta anda da esquerda para a direita.

### 10C e 11C (científicas)
| Modelo | Conta | Teclas | Visor |
|---|---|---|---|
| 11C | 9 + 17 − … | `9` ENTER `17` `+` `4` `−` `23` `+` `4` `÷` | 11,2500 |
| 11C | Retangular → polar (raio) | `5` ENTER `10` `g` EEX | 11,1803 |
| 11C | Seno de 30° | `30` SIN | 0,5000 |
| 10C | Logaritmo de 45 | `45` `f` 10ˣ | 1,6532 |

Programa na 11C (área do círculo): `g` R/S (entra em PRGM), `f` SST √x (LBL A), `g` √x (x²), `f` CHS (π), `×`, `g` GSB (RTN), `g` R/S. Digite `7.5` e `f` √x: **176,7146**.

### 15C (complexos, matrizes, SOLVE, integral)
| Conta | Teclas | Visor |
|---|---|---|
| (2+3i) + (4+5i) | `2` ENTER `3` `f` TAN, `4` ENTER `5` `f` TAN, `+` | 6,0000 |
| parte imaginária | depois, `f` COS | 8,0000 |
| Raiz de x² − 3x − 10 | grave: `f` SST `0`, `3` `−` `×` `1` `0` `−`, `g` GSB. No modo normal: `0` ENTER `10` `f` ÷ `0` | 5,0000 |
| ∫ de cos(sen θ) de 0 a π | grave: `f` SST `1`, SIN, COS, `g` GSB. Depois `g` 8 (RAD), `0` ENTER `g` EEX, `f` × `1` | 2,4039 |

Entrar e sair do modo de programa: `g` R/S.

### 16C (programador)
| Conta | Teclas | Visor |
|---|---|---|
| 255 em hexadecimal | DEC, `255`, HEX | FF h |
| F0 OR 0F | HEX, `F0` ENTER `0F`, `f` `+` | FF h |

### Black-Scholes
Preencha ativo 42, exercício 40, prazo 0,5 ano, taxa 10 e volatilidade 20: call **4,76**, put **0,81**. A taxa é contínua; para taxa efetiva anual use ln(1 + i).

## Quando algo dá errado
- **Error N:** toque em uma tecla de cálculo para apagar. O código e a frase seguem o manual do modelo.
- **Parar um programa numa pausa (PSE):** toque em qualquer tecla de cálculo; R/S continua de onde parou.
- **App instalado não atualizou:** feche por completo e abra de novo.
- **Vibração não vibra no Android:** confira o modo silencioso.

Esta calculadora é inspirada em modelos clássicos; não é um produto da HP. Detalhes em [MANUAL.md](MANUAL.md).
