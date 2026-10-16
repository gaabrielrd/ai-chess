# Barra de avaliação nas partidas com IA

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [barra nas partidas IA](../tasks/barra-avaliacao-ia.md)

## Objetivo

Disponibilizar a mesma barra de avaliação nas partidas conectadas com IA,
reutilizando a análise local sobre a posição exibida.

## Funcionalidades entregues

- **Barra nas partidas IA** — mesma orientação, escala, estados e busca local de
  dois meios-lances já disponíveis no modo local. Adversário identificado como IA.
- **Atualização da posição** — recebe a posição renderizada pelo fluxo remoto,
  incluindo previsão do lance humano, reconciliação, atualizações e resultado.
- **Isolamento da geração** — análise não emite comandos extras, não altera
  persistência/configuração e não chama Gemini. Acesso negado remove a partida
  e sua barra junto com os demais dados.
- **Layout compartilhado** — reutiliza withEvaluation e boardWithEvaluation, sem
  duplicar geometria, cores ou controles. O modo local mantém rótulo computador.

## Critérios de aceite

- [x] Barra aparece com orientação correta e identificação da IA.
- [x] Posição recebida e resultado de empate atualizam a avaliação.
- [x] Acesso negado retira a barra; não há comandos adicionais de análise.
- [x] Comportamento local preservado; validate e E2E passaram em cópia isolada.

## Arquivos alterados

| Arquivo                                                                                     | Mudança                                                                |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `src/features/games/components/RemoteGamePage.tsx`                                          | Integra barra com posição, cor e resultado exibidos.                   |
| `src/features/games/components/RemoteGamePage.module.css`                                   | Compõe o layout existente com avaliação.                               |
| `src/features/ai-player/components/EvaluationBar.tsx`                                       | Permite identificar adversário como IA.                                |
| `src/features/games/tests/RemoteGamePage.test.tsx`                                          | Duas cores, atualização, empate, ausência de comandos e acesso negado. |
| `README.md`, `docs/architecture.md`, `docs/prd.md`, `docs/styleguide.md`, `docs/testing.md` | Estendem o contrato e o uso da barra às partidas IA.                   |
| `docs/tasks/barra-avaliacao-ia.md`                                                          | Plano apresentado antes da implementação.                              |

## Testes

| Teste                     | Tipo                      | O que cobre                                                                                 |
| ------------------------- | ------------------------- | ------------------------------------------------------------------------------------------- |
| `RemoteGamePage.test.tsx` | Componente com barra real | Duas cores, posição recebida, rótulos, empate, acesso negado e ausência de comandos extras. |
| `EvaluationBar.test.tsx`  | Componente                | Mantém os contratos existentes do modo local.                                               |
| Suíte Chromium existente  | E2E                       | Regressão dos fluxos locais e do layout compartilhado nas três resoluções.                  |

Trechos reais de validate:

```text
 Test Files  26 passed (26)
      Tests  176 passed (176)
All files          |   95.88 |    94.58 |   95.53 |   96.43 |
ℹ pass 57
ℹ fail 0
ℹ pass 25
ℹ fail 0
Smoke test do bundle OK.
```

## Validações executadas

| Comando              | Resultado                                                  |
| -------------------- | ---------------------------------------------------------- |
| `npm run validate`   | Verde na cópia isolada: 176 Vitest, 57 setup e 25 backend. |
| `npm run test:e2e`   | 14 passaram na mesma cópia, sem regenerar referências.     |
| `npm run check:docs` | Verde com o registro de entrega.                           |

```text
14 passed (17.7s)
```

Validação isolada em `/private/tmp/ai-chess-remote-eval-a30f5lb0`, montada a partir
do commit `27de292` mais somente os arquivos desta tarefa, com Node v24.18.0 e
npm 10.6.0. Cópias de skills geradas pelo comando do projeto. Testes de porta local
foram executados com permissão de loopback.

Uma execução inicial na pasta compartilhada teve bloqueio de porta no setup;
a seguinte incluiu novos componentes de perfil/acesso sendo editados por outra
tarefa e falhou no limite de cobertura. Esse trabalho foi preservado e excluído
da cópia de validação, sem reduzir limites ou alterar seus testes.

Revisão do diff sem achados bloqueadores: fronteiras públicas preservadas, sem
novas dependências, credenciais, regras de acesso ou alterações de backend.

## Fora do escopo

Deploy, chamadas reais, novos modelos, configurações, autorização, regras Firebase
e mudanças na interface de perfil/acesso em andamento na mesma pasta.

## Limitações e pendências conhecidas

A avaliação mantém o horizonte e orçamento limitados do motor local; não representa
probabilidade de vitória nem avaliação do Gemini. A partida conectada foi testada
com serviço simulado; o E2E existente não realiza autenticação ou geração reais.
O build mantém os avisos anteriores de PostCSS e tamanho de chunk Firebase.
A validação da pasta compartilhada completa depende da conclusão da outra tarefa.

## Como verificar manualmente

1. Abra uma partida conectada já acessível em `/firebase/:gameId`.
2. Observe a barra, faça um lance e aguarde a atualização da IA.
3. Confira o tooltip com jogador/IA, a orientação nas duas cores e o resultado
   após desistência ou empate.
