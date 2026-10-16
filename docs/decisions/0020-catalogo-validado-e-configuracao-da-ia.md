# ADR 0020 — Catálogo validado e configuração por chamada

- **Status:** aceita pelo pedido de modelos/raciocínio configuráveis
- **Data:** 2026-10-16

## Contexto

O produto deve permitir escolher a IA, preservar o modelo efetivamente usado em
cada lance e manter uma chamada em andamento com sua configuração original.
Documentação de suporte não comprova acesso/cota no projeto.

## Decisão

O catálogo fechado é verificado no backend e espelhado no frontend, com teste de
paridade. Gemini 3.5 Flash-Lite aceita default/minimal/low/medium/high; Gemini 3.8
Flash e Gemini 4 Argon aceitam default/low/medium/high. default omite thinkingLevel;
os demais enviam o enum uppercase em thinkingConfig no generateContent. Não
solicitamos pensamentos internos, orçamento livre nem mudança automática de modelo.

Fontes consultadas em 2026-10-16: [níveis de raciocínio](https://ai.google.dev/gemini-api/docs/thinking),
[ThinkingConfig](https://ai.google.dev/api/generate-content#thinkingconfig),
[Flash 3.8](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash),
[Argon](https://ai.google.dev/gemini-api/docs/models/gemini-4-argon) e
[Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite).

aiChessProbe aceita consulta de catálogo sem geração ou uma combinação por teste.
O teste usa posição inicial fixa e valida JSON, legalidade e explicação. Após
revalidar identidade/aprovação, grava no membro uma evidência por par em
aiValidations, com versão 1 e data. A gravação transacional preserva os demais
campos e nega aprovação revogada. O navegador não grava essas evidências.

Criação e configuração do jogo exigem evidência no backend para novos pares.
O par original Flash-Lite/default continua habilitado por compatibilidade: foi
validado realmente pelo proprietário nesta integração em 2026-10-16. Jogos antigos
continuam utilizáveis. Outros pares só aparecem na escolha para jogo após teste
aprovado na conta. Na área de testes ficam explicitamente como candidatos.

settingsRevision, independente da revisão da posição, evita sobrescrever uma
escolha concorrente. configure mantém a reserva ativa e não incrementa a revisão
do tabuleiro. A reserva registra o par original; todas as tentativas desse ciclo
usam a mesma configuração. Ao salvar a resposta, preservamos a configuração atual
e os recibos de comandos, enquanto o lance registra o par usado pela geração.
O parser aceita modelos diferentes ao longo do histórico e migra settingsRevision
ausente para zero. Um documento antigo de reserva pode não ter o par ativo.

## Consequências e limites

- Testar um par não libera outros pares, nem garante disponibilidade futura.
- Cada teste faz uma única chamada; não há inferência no carregamento do catálogo.
- O limite existente é 4.096 tokens de saída e 60 segundos por chamada. Uma
  combinação que não produzir abertura válida nesses limites não será liberada.
- Trocar configuração durante uma falha não dispara geração automaticamente; o
  usuário pode usar Tentar novamente. Não há fallback para outro modelo.
- Publicar seletivamente aiChessProbe e aiChessGame para usar o novo protocolo;
  não modificar credenciais, IAM, regras ou serviços de outros aplicativos.
