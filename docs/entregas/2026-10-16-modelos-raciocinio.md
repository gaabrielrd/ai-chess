# Catálogo validado e escolha de modelo/raciocínio

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [modelos e raciocínio](../tasks/modelos-raciocinio.md), solicitado na conversa

## Objetivo

Permitir validar uma combinação de IA no projeto e escolhê-la para novas partidas
ou para a próxima chamada de uma partida existente, preservando a chamada ativa.

## Funcionalidades entregues

- Catálogo fechado de três modelos e 13 combinações documentadas. Candidatos ficam
  na área de teste; novos pares só entram na escolha do jogo após sucesso real.
- Teste de abertura individual, sem criação de partida, com identidade, App Check,
  aprovação e legalidade verificadas. Evidência privada e transacional no membro.
- Seleção de modelo/raciocínio na criação e em Configurar IA no painel.
- Revisão independente de configuração; mudança durante geração vale na próxima
  chamada e não sobrescreve a configuração escolhida quando a resposta chega.
- Metadados por lance e retomada de histórico com modelos diferentes.
- Compatibilidade com jogos antigos e com o padrão já validado pelo proprietário.

## Critérios de aceite

- [x] Backend recusa modelo/nível fora do catálogo e novos pares sem evidência.
- [x] Testar um par não libera outros pares.
- [x] Falha, revogação ou resposta inválida não gera nova evidência.
- [x] Catálogo não chama Gemini; cada teste faz uma chamada sem fallback.
- [x] Configuração não altera uma chamada em andamento nem seus metadados.
- [x] Revisão concorrente de configuração é recusada sem mover peças.
- [x] Configuração nova sobrevive à resposta da chamada anterior.
- [x] UI mostra somente opções aprovadas para jogar e níveis documentados para testar.
- [x] Publicar as duas funções atualizadas, conforme autorização do proprietário.
- [x] Receber confirmação do proprietário de respostas corretas dos três modelos em teste real.
- [x] Receber confirmação integral do proprietário dos modelos/raciocínios e registrar os 13 pares no catálogo administrativo.

## Arquivos alterados

| Grupo                                                                                                       | Mudança                                           |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `functions/src/models.mjs`, `modelStore.mjs`                                                                | Catálogo e evidências privadas por membro         |
| `functions/src/probe.mjs`, `gemini.mjs`, `index.mjs`                                                        | Teste selecionável e envio exato ao SDK           |
| `functions/src/games.mjs`, `gameRules.mjs`                                                                  | Configuração transacional e metadados por chamada |
| `src/features/ai-player/model`, `components/AiCatalog.tsx`                                                  | Tipos, catálogo público, provider e seletores     |
| `src/features/ai-player/services/backendProbe.ts`, `components/AiConnectionTest.tsx`                        | Consulta, validação da resposta e teste por par   |
| `src/features/ai-player/index.ts`, `src/features/access/components/FirebasePage.tsx`                        | API pública e composição após aprovação           |
| `src/features/games/components`, `hooks/useRemoteGame.ts`, `services/remoteGames.ts`, `model/remoteGame.ts` | Criação, painel, sincronização e retomada         |
| `functions/tests`, `scripts/firebase/models.test.mjs`, testes das features                                  | Autorização, concorrência, serviço e UI           |
| `AGENTS.md`, `README.md`, `docs/`                                                                           | Contratos, guia, ADR 0020 e evidências            |

## Testes

Os testes simulados percorrem os 13 pares do contrato e verificam os parâmetros
recebidos pelo SDK. O teste concorrente troca para Argon/high durante geração
Flash-Lite/default, confirma que o lance mantém o par antigo e a chamada seguinte
usa o novo. Testes de tela conferem desbloqueio do par exato após teste, criação,
configuração ativa, erros e recuperação do catálogo.

O emulador verifica evidências concorrentes, isolamento entre membros, preservação
de outros campos e revogação durante geração. Nenhum desses testes chama Gemini.

Saída real da validação final:

```text
Test Files  26 passed (26)
     Tests  174 passed (174)
Statements   : 95.88% ( 1141/1190 )
Branches     : 94.33% ( 1148/1217 )
Functions    : 95.53% ( 321/336 )
Lines        : 96.43% ( 1027/1065 )
ℹ pass 57
ℹ fail 0
ℹ pass 25
ℹ fail 0
Smoke test do bundle OK.
```

## Validações executadas

| Comando                          | Resultado                                                                              |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| `npm run validate`               | Verde, incluindo lint, tipos, cobertura, build e smoke                                 |
| `npm run test:rules` com Java 21 | 16 testes do emulador passaram                                                         |
| `npm run test:e2e`               | 14 testes Chromium passaram, preservando modo local e referência visual                |
| `git diff --check`               | Sem erros                                                                              |
| Firebase CLI functions:list      | Consulta real identificou aiChessGame e aiChessProbe em us-central1, codebase ai-chess |

```text
ℹ tests 16
ℹ pass 16
ℹ fail 0
✔ Script exited successfully (code 0)
14 passed (17.4s)
```

## Fora do escopo

Outros provedores, credenciais novas, mudanças de IAM/regras, orçamento livre de
tokens, raciocínio interno e publicação de outras funções. Sem novas dependências.

## Limitações e pendências conhecidas

- As funções foram publicadas e o proprietário confirmou respostas corretas dos
  três modelos. A disponibilidade individual de cada par continua sendo determinada
  pela evidência de teste salva no backend.
- O proprietário autorizou explicitamente esta publicação em 2026-10-16,
  após revisão da implementação e das validações locais.
- Evidência mostra sucesso anterior, não disponibilidade futura. Níveis altos
  podem exceder os limites existentes de 60 s/4.096 tokens e falhar explicitamente.
- O padrão Flash-Lite/default foi validado pelo proprietário anteriormente e é
  preservado sem exigir migração manual de membros/jogos.
- CI remoto não executado; avisos existentes de PostCSS e chunk Firebase mantidos.
- Exclusões preexistentes em skills/frontend-skill foram preservadas fora da entrega.

## Como verificar manualmente

1. Publique somente as duas funções conforme [o guia](../ai-local.md), após autorização.
2. Abra /firebase, escolha modelo e raciocínio em Teste de IA e clique Testar modelo.
3. Confira abertura legal, configuração correta e data da evidência. O par passa
   a aparecer na criação; pares ainda não testados continuam indisponíveis para jogo.
4. Crie uma partida com o par aprovado. Durante geração, aplique outro par já
   aprovado em Configurar IA. Confira par antigo na chamada ativa/lance e par novo
   na chamada seguinte.
5. Saia e retome, conferindo escolha e histórico preservados. Falhas devem aparecer
   explicitamente, com o modelo escolhido, sem substituição.

## Publicação autorizada — 2026-10-16

O proprietário autorizou a publicação do incremento do commit 4be5caf. Executado:

```bash
firebase deploy --only functions:ai-chess:aiChessProbe,functions:ai-chess:aiChessGame --project timekeeper-d9a0a --non-interactive
```

Saída real, processo concluído com código zero:

```text
✔  functions[ai-chess:aiChessGame(us-central1)] Successful update operation.
✔  functions[ai-chess:aiChessProbe(us-central1)] Successful update operation.
✔  Deploy complete!
```

O deploy usou Node.js 24, 2ª geração, no codebase ai-chess. Não publicou outras
funções, regras ou frontend. A aba local disponível ao agente estava sem sessão;
a validação real de combinações continua pendente de login Google/App Check na
conta aprovada. Não foram feitas chamadas de geração nem testes de modelos nesta
publicação. O catálogo novo deve ser consultado depois de entrar na aplicação.

A verificação HTTP posterior confirmou proteção dos dois endpoints, sem enviar
credenciais e sem gerar conteúdo:

```text
aiChessProbe: HTTP 401, UNAUTHENTICATED
aiChessGame: HTTP 401, UNAUTHENTICATED
```

Após registrar a evidência, check:docs e git diff --check passaram. A implementação
permanece a mesma da validação completa anterior; esta etapa alterou documentação.

## Confirmação dos testes reais pelo proprietário — 2026-10-16

Após a publicação, o proprietário informou na conversa: “testei os modelos e todos
respondem corretamente”. Registramos essa confirmação para Gemini 3.5 Flash-Lite,
Gemini 3.8 Flash e Gemini 4 Argon, os três modelos do catálogo disponível.

A evidência é o relato do proprietário; o agente não executou essas inferências.
O relato não enumera níveis de raciocínio nem comprova os 13 pares individualmente.
As evidências privadas já gravadas pelo teste continuam sendo a fonte para liberar
cada combinação na criação e em Configurar IA. Testar uma partida completa,
trocar a configuração durante geração e retomar o histórico permanecem no roteiro
manual de verificação acima.

## Confirmação integral e registro compartilhado — 2026-10-16

O proprietário confirmou: “todas as configurações de modelo foram testadas e
validadas, pode ser um registro no firestore”. A confirmação abrange os 13 pares
do catálogo fechado. O registro settings/ai-models foi criado e relido no projeto
timekeeper-d9a0a, database ai-chess, com origem owner-confirmation. O seed não
executou inferências; a fonte continua sendo o teste relatado pelo proprietário.
A [ADR 0021](../decisions/0021-sessao-e-catalogo-compartilhado.md) documenta a nova
consulta compartilhada e a remoção do painel de testes do fluxo principal.
