# V3.2 — Black-Scholes (desenho aprovado em 26/11/2026)

## Para quê
Ferramenta de estudo e de uso rápido para opções europeias. Referência de conteúdo: programas detalhados da ANBIMA,
versão 1.2, vigentes desde 01/01/2026. C-Pro I, item 1.9.4 (inclui o **conceito** de Black & Scholes, 1.9.4.4.3, e os
fatores do prêmio, 1.9.4.4.1); C-Pro R, item 3.3.4 (opções e moneyness).

## Entra
- Perfil novo no mesmo app, sem teclado: formulário com preço do ativo, preço de exercício, prazo, taxa, volatilidade e dividendos.
- Resultado: prêmio de call e put, situação (dentro, no ou fora do dinheiro), valor intrínseco e valor no tempo.
- "Se aumentar...": seta de cada fator, calculada com os números da pessoa.
- "Passo a passo" recolhido: d1, d2, N(d1), N(d2) e paridade put-call.
- Gregas em área própria; verso com os conceitos e o item do programa.

## Não entra
Modelo binomial, gráficos de estratégias, volatilidade implícita, opções americanas.

## Caminhos considerados
1. **Perfil de tipo formulário no mesmo app (escolhido):** é o que o plano da V3 prevê; reaproveita troca de modelo, temas, memórias e offline.
2. Painel aberto pelas configurações, sem ser perfil: mexe menos no app, mas não guarda memória própria e foge do plano.
3. Página separada: quebra a entrega em um HTML único.

## Decisões de quem constrói (conferir)
- Taxa e dividendos em % ao ano com capitalização **contínua** (padrão do modelo); o verso mostra a conversão `ln(1 + i)`.
- Prazo em anos, dias úteis (÷252) ou dias corridos (÷365).
- Vega e rô por 1 ponto percentual; teta por dia corrido.
- Referência de conferência: exemplos clássicos do livro do Hull, paridade put-call e derivadas numéricas. Não há HP nem manual para este perfil.

## Partes
`blackscholes.js` (cálculo) · `enginebs.js` (estado do perfil) · `bsform.js` (tela) · registro em `profiles.js` e `engines.js` ·
ajustes em `app.js`, `display.js`, `tape.js`, `verso.js`, `verso-data.js` e estilos · testes de motor e de interface.
