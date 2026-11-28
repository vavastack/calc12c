# Revisão de encerramento — 28/11/2026

Revisor: Codex (somente leitura). O Opus não foi chamado nesta etapa, para poupar o limite de uso.

| Gravidade | Achado | Decisão |
|---|---|---|
| Alta | GTO I e GSB I no decimal liam o I inteiro | Corrigido |
| Alta | ISZ e DSZ no decimal alteravam o I inteiro | Corrigido |
| Alta | STO I no decimal deixava o I antigo valendo no inteiro | Corrigido (um registrador só) |
| Alta | STO (i) inteiro mantinha o decimal antigo | Corrigido |
| Alta | 99 EEX 99 no decimal fazia o estado ser recusado | Corrigido |
| Média | x≷I e x≷(i) ignorados no decimal | Corrigido |
| Média | f CLEAR PREFIX gravado em PRGM | Corrigido; a mantissa aparecer só até a próxima tecla é diferença registrada |
| Média | Testes de tela frouxos | Corrigido (prazo explícito e uma escrita por quadro) |
| Baixa | Quatro frases imprecisas nos manuais | Corrigido |

As correções têm teste, mas não passaram por nova revisão.
