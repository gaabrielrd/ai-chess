# Profundidade visível abaixo da avaliação

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: incremento solicitado e apresentado na conversa

## Objetivo

Mostrar a profundidade da análise sem exigir hover na barra, preservando a
pontuação, o comportamento progressivo e a geometria da partida.

## Funcionalidades entregues

- **Profundidade visível** — Prof. N abaixo da pontuação, usando o último nível
  concluído da posição atual, nos modos local e Gemini.
- **Estados** — Prof. … antes do primeiro resultado da posição; Prof. — quando
  não há nível válido. Falha após progresso conserva o último nível concluído.
  Encerramento remove a linha. Tooltip e texto acessível continuam disponíveis.
- **Layout** — a legenda ocupa o espaço abaixo da pontuação sem aumentar a área
  do grid, mover jogadores ou reduzir o tabuleiro; usa tokens e fonte de sistema.

## Critérios de aceite

- [x] Profundidade legível sem mouse ou tooltip.
- [x] Atualização a cada nível completo, sem nova busca pela legenda.
- [x] Estado inicial/nova posição não apresenta profundidade antiga como atual.
- [x] Falhas e encerramento têm estados coerentes.
- [x] Tabuleiro e barra mantêm dimensões/posição e legenda fica no viewport nas três resoluções.
- [x] Testes, documentação e revisão local concluídos.

## Arquivos alterados

| Arquivo ou grupo                                                                            | Mudança                                                   |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `src/features/ai-player/components/EvaluationBar.tsx`                                       | Linha visível e profundidade acessível após falha parcial |
| `src/features/ai-player/components/EvaluationBar.module.css`                                | Legenda com tokens, sem expandir o grid                   |
| `src/features/ai-player/tests/EvaluationBar.test.tsx`                                       | Níveis, carregamento, nova posição, falhas e término      |
| `e2e/design.spec.ts`                                                                        | Legenda abaixo da barra e no viewport nas três resoluções |
| `e2e/progressive-evaluation.spec.ts`                                                        | Visibilidade, nível concluído e remoção no resultado      |
| `e2e/worker-development.spec.ts`                                                            | Legenda visível em desenvolvimento local/Gemini           |
| `README.md`, `docs/architecture.md`, `docs/prd.md`, `docs/styleguide.md`, `docs/testing.md` | Uso, apresentação e estados da profundidade               |

## Testes

As asserções de profundidade foram acrescentadas aos testes existentes de
componente e Chromium. A suíte de EvaluationBar passou em 23 testes antes da
validação completa. Os testes de geometria preservam as dimensões anteriores,
sem reduzir o tabuleiro nem aceitar rolagem adicional.

## Validações executadas

| Comando                                 | Resultado                                        |
| --------------------------------------- | ------------------------------------------------ |
| `VITEST_MAX_WORKERS=1 npm run validate` | Verde em Node 24.18.0 e npm 10.6.0               |
| `npm run test:e2e`                      | 53 testes passaram em produção e desenvolvimento |
| `git diff --check`                      | Sem erros                                        |

Saída real do validate:

```text
 Test Files  38 passed (38)
      Tests  272 passed (272)
All files          |   95.62 |    93.69 |    95.4 |   96.49 |
ℹ tests 62
ℹ pass 62
ℹ fail 0
ℹ tests 38
ℹ pass 38
ℹ fail 0
Smoke test do bundle OK.
```

Os percentuais são instruções, ramos, funções e linhas, respectivamente.

Saída real do Chromium:

```text
53 passed (54.3s)
```

A captura de 1280 × 720 foi inspecionada: Prof. 2 aparece abaixo da pontuação,
sem mover o board ou os jogadores. As referências visuais anteriores continuam
ativas; não houve atualização de imagens para acomodar a mudança.

## Fora do escopo

Busca, worker, algoritmo, dificuldade, persistência, APIs, dependências e deploy.

## Limitações e pendências conhecidas

Prof. N representa o último nível completo, não um nível parcial ainda em busca.
A primeira execução paralela de validate falhou no teste existente Médio e Difícil
evitam perder a dama por uma torre protegida, limitado por tempo. O validate foi
repetido com VITEST_MAX_WORKERS=1, sem mudar o motor, o teste ou a cobertura.
Os resultados são locais, sem CI/PR ou publicação.

## Como verificar manualmente

1. Abra uma partida local ou Gemini.
2. Leia Prof. N abaixo da pontuação, sem passar o mouse sobre a barra.
3. Aguarde níveis adicionais ou faça um lance: o número acompanha o nível
   completo da posição atual. Ao encerrar, a profundidade deixa de aparecer.
