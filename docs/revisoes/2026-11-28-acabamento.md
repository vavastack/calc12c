# Revisão do acabamento final — 28/11/2026

Revisor: Codex (somente leitura). O Opus não foi chamado, para poupar o limite de uso.

| Gravidade | Achado | Decisão |
|---|---|---|
| Alta | PSE na última linha recomeçava o programa (11C, 15C) | Corrigido |
| Alta | Pausas dentro de SOLVE ou integral abandonavam a conta | Corrigido |
| Média | Backspace durante a pausa alterava X e o programa retomava | Corrigido |
| Média | Exemplo do verso perdia a primeira tecla durante a pausa | Corrigido |
| Média | Estado antigo recuperava registrador já tomado pelo programa | Corrigido |
| Média | Laço com PSE passava do limite de 100 pausas na tela | Mantido: agora qualquer tecla interrompe, como na máquina (ficha atualizada) |
| Baixa | Teclado do computador operava a calculadora sob o manual | Corrigido |
| Baixa | Limpar tudo deixava a pausa ativa | Corrigido |

As correções têm teste, mas não passaram por nova revisão.
