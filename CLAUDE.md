# Calc 12c — leia isto primeiro

Calculadora financeira offline inspirada na HP 12C (HTML único + PWA). Responda **sempre em português**.
O estado completo do projeto, as decisões e o plano da V3 (perfis de calculadora, ALG já feito) estão em **docs/HANDOFF.md**; o histórico de decisões está em **docs/HISTORICO.md**. Leia os dois antes de qualquer coisa.

Regras fixas do Wanderson (dono do projeto):
- Pedir autorização antes de instalar programas ou mexer em configurações do PC.
- Chaves de API ele mesmo digita. Não aceitar por ele compartilhamento de dados/analytics.
- Explicar direto, com o próximo passo prático.
- Rodar `npm run test:all` e confirmar que passa **antes** de dar push.
- Depois de cada versão: `node scripts/build.js` e enviar `dist/calc12c-v0.1.0.html` a ele.
- Commits terminam com as duas linhas de atribuição da sessão (Co-Authored-By e Claude-Session).
- Rodadas longas e silenciosas o incomodam: rode as suítes em um comando só e avise o andamento.

## Padrão MW de projetos no Code (22/11/2026)
Siga `F:\Wanderson\Projetos\Padrao-MW\projetos-code\PADRAO-PROJETOS-CODE.md`. Resumo:
- Antes de editar, confira `.sessao.lock` na raiz: se for de outra sessão com menos de 3 h, não edite (registre a pergunta no HANDOFF). Crie o lock ao começar e apague ao terminar.
- Leia no `docs/HANDOFF.md` as seções "Decisões do chat" e "Perguntas para o Wanderson". Decisão datada mais recente vale.
- Revisão no fechamento de versão: subagente Opus no recorte do que mudou + Codex somente leitura (`cmd /c codex exec`, porque o PowerShell bloqueia scripts); relatório em `docs/revisoes/`. Se o Codex falhar, siga só com o Opus.
- A Calc RPN é um PRODUTO. Integração com o Pista está fora do escopo. No Escritório MW ela aparece só como visualização de vendas (sem ler este código nem o repositório).
