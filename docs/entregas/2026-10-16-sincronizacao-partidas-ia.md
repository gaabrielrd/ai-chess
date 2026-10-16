# Feedback imediato e sincronização das partidas IA

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [sincronização das partidas IA](../tasks/sincronizacao-partidas-ia.md)
  e correções solicitadas na conversa.

## Objetivo

Mostrar o lance humano imediatamente e recuperar atualizações salvas sem precisar
recarregar a página, mantendo o tabuleiro e a espera da IA coerentes.

## Funcionalidades entregues

- Lance humano provisório com indicação de salvamento e bloqueio de duplicação.
- Reconciliação pelo servidor após operações, inclusive resposta HTTP perdida.
- Reversão e erro recuperável quando o lance é recusado.
- Consulta a cada cinco segundos durante espera, com a aba visível, e ao retornar
  à janela ou conexão. Mantém o listener em tempo real.
- Confirmação salva libera o próximo turno antes de a chamada HTTP terminar;
  falhas tardias de uma chamada antiga não bloqueiam a seguinte.
- Revisões antigas do cache não substituem a posição nova.

## Critérios de aceite

- [x] Lance aparece antes da confirmação HTTP.
- [x] IA inicia apenas da posição confirmada.
- [x] Lance recusado reverte sem gerar chamada de IA.
- [x] Resposta HTTP perdida pode ser reconciliada com a transação salva.
- [x] Resposta da IA é recuperada com listener atrasado.
- [x] Próximo turno funciona com chamada antiga aberta.
- [x] Consultas/eventos são limpos ao desmontar a tela.

## Arquivos alterados

| Arquivo                                                       | Mudança                                                    |
| ------------------------------------------------------------- | ---------------------------------------------------------- |
| `src/features/games/hooks/useRemoteGame.ts`                   | Posição provisória, reconciliação e operações concorrentes |
| `src/features/games/services/remoteGames.ts`                  | Leitura validada diretamente do servidor                   |
| `src/features/games/components/RemoteGamePage.tsx`            | Ajuda descreve o salvamento imediato                       |
| `src/features/games/tests/RemoteGamePage.test.tsx`            | Regressões de atraso, falha, duplicação e próximo turno    |
| `src/features/games/tests/remoteGamesService.test.ts`         | Leitura do servidor, proprietário e ausência               |
| `src/features/games/tests/NewRemoteGame.test.tsx`             | Atualiza contrato do serviço simulado                      |
| `docs/architecture.md`, `docs/testing.md`, `docs/ai-local.md` | Fluxo, testes e recuperação                                |
| `docs/tasks/sincronizacao-partidas-ia.md`                     | Plano e critérios                                          |

## Testes

A tela cobre 15 cenários, incluindo os três problemas relatados. O serviço testa
validação do documento e propriedade também nas leituras de reconciliação.

Saída real da validação final:

```text
Test Files  25 passed (25)
     Tests  167 passed (167)
Statements   : 95.64% ( 1055/1103 )
Branches     : 94.76% ( 1050/1108 )
Functions    : 94.93% ( 281/296 )
Lines        : 96.25% ( 950/987 )
ℹ pass 57
ℹ fail 0
ℹ pass 17
ℹ fail 0
Smoke test do bundle OK.
```

## Validações executadas

| Comando            | Resultado                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `npm run validate` | Verde: arquitetura, documentação, styleguide, formato, lint, testes, tipos, build e smoke |
| `npm run test:e2e` | 14 testes Chromium passaram                                                               |
| `git diff --check` | Sem erros                                                                                 |

```text
14 passed (17.8s)
```

O sandbox bloqueou o primeiro teste HTTP com EPERM. A execução completa fora
dessa restrição passou; nenhum teste foi desabilitado.

## Fora do escopo

Nenhuma alteração de funções, regras, modelos, dependências ou modo local.
Não exige novo deploy do backend.

## Limitações e pendências conhecidas

- As regressões de sincronização usam serviços simulados; retestar a partida
  conectada no ambiente do usuário. Não foram feitas chamadas reais ao Gemini.
- A consulta periódica adiciona leituras enquanto aguarda; erros persistentes
  ainda exigem recuperação explícita. A indicação de salvamento não confirma
  uma transação antecipadamente.
- CI remoto não executado. Avisos existentes de PostCSS e chunk Firebase mantidos.
- Exclusões preexistentes de `skills/frontend-skill` ficaram fora da entrega.

## Como verificar manualmente

1. Atualize a página da partida conectada e faça um lance legal. A peça deve mudar
   imediatamente e aparecer salvamento até confirmação.
2. Aguarde a IA: posição e histórico devem acompanhar a resposta salva. Com
   listener atrasado, a consulta periódica recupera a posição.
3. Minimize/retorne à janela ou reconecte; confira a atualização sem reload.
4. Confirme que um lance pendente não aceita cliques duplicados e que uma recusa
   reverte a previsão com mensagem recuperável.
