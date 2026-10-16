# Planejamento aprovado do AI Chess

## Objetivo

Consolidar a entrevista e a aprovação explícita do usuário em documentação de produto e arquitetura, sem implementar o aplicativo.

## Entrega e critérios atendidos

- PRD com jornada, requisitos identificados, regras clássicas e de empate, dados, estados, limites e 15 critérios de aceite.
- Arquitetura planejada por features, com persistência, autorização, chamadas de IA e retomada sem duplicação.
- ADR 0015 registra a ampliação aprovada para autenticação e backend Firebase.
- README e instruções dos agentes apontam para o escopo aprovado e distinguem planejamento de implementação.
- Nenhuma decisão de produto em aberto. A viabilidade técnica dos modelos e da autorização da integração deve ser demonstrada antes da implementação correspondente.

## Arquivos

- [PRD](../prd.md)
- [Arquitetura](../architecture.md)
- [ADR 0015](../decisions/0015-firebase-ai-chess.md)
- [README](../../README.md)
- [Instruções dos agentes](../../AGENTS.md)

## Validações executadas

Em 2026-10-16, com Node 22.23.3 e npm 10.6.0:

- `npm run validate`: passou, código de saída 0.
- Skills, arquitetura, documentação, styleguide, formatação e lint: passaram.
- Vitest: 5 arquivos e 33 testes passaram.
- Cobertura: 92,44% de instruções, 85,55% de ramos, 97,67% de funções e 93,71% de linhas; limites existentes preservados.
- Testes de setup: 47 passaram, zero falhas e zero pulados.
- Typecheck, bundle de produção e smoke HTTP do bundle: passaram.
- Revisão do diff: somente documentação/instruções; nenhum código, manifesto ou lockfile alterado.

Os testes acima verificam a base existente, não as funcionalidades planejadas. O registro foi acrescentado após a execução completa; as verificações documentais e de formatação foram repetidas para incluir este arquivo. E2E não foi repetido nesta entrega documental.

## Fora do escopo e limitações

Não houve implementação de xadrez, instalação/configuração do Firebase, criação de credenciais, compra, alteração de permissões de rede ou deploy. Os modelos solicitados ainda não foram verificados no provedor; a consulta oficial anterior recebeu HTTP 403. O projeto Firebase informado pelo usuário não foi inspecionado. A restrição de chamadas de IA a membros aprovados precisa de prova técnica, sem presumir cobertura pelas regras de armazenamento.

Não houve commit, PR ou execução de CI nesta entrega.

## Como revisar e próximo passo

Comparar o PRD com a seção `Decisões do produto` da arquitetura e a ADR 0015. Usar `plan-feature` para planejar a primeira capacidade aprovada, começando pela viabilidade da integração Firebase e pelas fronteiras de autorização. Não tratar a aprovação do planejamento como autorização de publicação.
