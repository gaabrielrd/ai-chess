# Avaliação progressiva da posição

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [avaliação progressiva](../tasks/avaliacao-progressiva.md), autorizada na conversa

## Objetivo

Continuar aprofundando a árvore da avaliação enquanto a posição permanece igual,
publicando níveis completos sem bloquear a interface ou alterar a partida.

## Funcionalidades entregues

- **Aprofundamento** — avaliação local em worker, da profundidade 1 até 64
  meios-lances, encerrando antes em mate comprovado ou posição terminal.
- **Continuidade** — a barra permanece montada e mantém a última avaliação
  completa enquanto calcula a próxima. Tooltip e texto acessível informam nível.
- **Suspensão e cancelamento** — aba oculta suspende nos checkpoints e retornar
  retoma a mesma busca. Novo lance, resultado ou saída termina o worker e remove
  listeners. Respostas antigas não substituem a posição atual.
- **Isolamento** — funciona em partidas locais e Gemini sem gravações/comandos
  ou chamadas externas. O adversário local mantém dificuldades e limites.
- **Falhas e memória** — erro preserva a última estimativa completa com aviso.
  Entradas de ramos desfeitos são removidas do contador de repetições quando sua
  contagem chega a zero, evitando acúmulo nas buscas prolongadas.

## Critérios de aceite

- [x] Mesma posição recebe profundidades crescentes acima de dois meios-lances.
- [x] Apenas níveis completos são publicados e a barra mantém valor/elemento.
- [x] Aba oculta suspende e retoma; mudança de posição/término cancela respostas antigas.
- [x] Análise não gera lances, comandos ou gravações e preserva dificuldade do adversário.
- [x] Orientação, sinais, mate/empate, movimento reduzido e layout preservados.
- [x] Testes e validação local verdes; documentação atualizada e diff revisado.

## Arquivos alterados

| Arquivo ou grupo                                                                                         | Mudança                                                                             |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/features/ai-player/services/localEngine.ts`                                                         | Iterações completas, busca estendida exclusiva da análise e limpeza dos contadores  |
| `src/features/ai-player/services/evaluation.worker.ts`                                                   | Entrypoint do Web Worker                                                            |
| `src/features/ai-player/services/evaluationWorker.ts`                                                    | Protocolo, suspensão/retomada, resultados e falhas                                  |
| `src/features/ai-player/services/progressiveEvaluation.ts`                                               | Ciclo de vida, visibilidade e cancelamento no navegador                             |
| `src/features/ai-player/components/EvaluationBar.tsx`                                                    | Pontuações incrementais, profundidade, continuidade e descarte de respostas antigas |
| `src/features/ai-player/tests/`                                                                          | Testes da busca, worker, serviço e barra                                            |
| `src/features/games/tests/RemoteGamePage.test.tsx`                                                       | Simulação da fronteira Worker no jsdom com análise curta real                       |
| `e2e/progressive-evaluation.spec.ts`                                                                     | Profundidade real, visibilidade, preservação de dados e nova posição Gemini         |
| `AGENTS.md`, `README.md`, `docs/architecture.md`, `docs/prd.md`, `docs/styleguide.md`, `docs/testing.md` | Contrato, arquitetura, uso e testes                                                 |
| `docs/tasks/avaliacao-progressiva.md`, `docs/decisions/0025-avaliacao-progressiva-worker.md`             | Plano e decisão técnica                                                             |

## Testes

| Teste                                | Tipo       | O que cobre                                                                                                      |
| ------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------- |
| `localEngine.test.ts`                | Unidade    | Níveis completos consecutivos, posição intacta, cancelamento, mate/empate e contrato anterior do adversário      |
| `evaluationWorker.test.ts`           | Unidade    | Início único, suspensão/retomada, publicação e falhas                                                            |
| `progressiveEvaluation.test.ts`      | Unidade    | Mensagens, resultados em trânsito, visibilidade, término, cancelamento e falhas de worker                        |
| `EvaluationBar.test.tsx`             | Componente | Progresso crescente, último valor, posição nova, resultado, erro e metadados                                     |
| `RemoteGamePage.test.tsx`            | Componente | Avaliação real curta atrás de worker simulado e estados conectados anteriores                                    |
| `e2e/progressive-evaluation.spec.ts` | Chromium   | Aprofundamento acima de dois na mesma posição, pausa/retomada, dados intactos, término e troca de posição Gemini |

## Validações executadas

| Comando            | Resultado                                             |
| ------------------ | ----------------------------------------------------- |
| `npm run validate` | Verde em Node 24.18.0 e npm 10.6.0                    |
| `npm run test:e2e` | 51 testes passaram com referências visuais existentes |
| `git diff --check` | Sem erros                                             |

Saída real da validação final:

```text
 Test Files  38 passed (38)
      Tests  272 passed (272)
All files          |   95.62 |    93.66 |    95.4 |   96.49 |
ℹ tests 61
ℹ pass 61
ℹ fail 0
ℹ tests 38
ℹ pass 38
ℹ fail 0
Smoke test do bundle OK.
```

Os percentuais são instruções, ramos, funções e linhas, respectivamente.

Saída real do Chromium final:

```text
51 passed (44.4s)
```

A suíte inclui as três resoluções de computador e as referências visuais
anteriores; não houve atualização de imagens para acomodar a mudança. Os testes
específicos de progressão/continuidade também passaram separadamente (4 testes).

## Fora do escopo

Motor externo, novas dependências, variantes, tabela de transposição, mudanças
na dificuldade, backend, persistência e deploy.

## Limitações e pendências conhecidas

Buscas profundas consomem CPU e podem demorar bastante em posições complexas.
O limite de 64 meios-lances é técnico; não há garantia de alcançá-lo. A heurística
continua simples e pode oscilar entre níveis. Suspensão ocorre nos checkpoints;
um nível completo que já estava em trânsito é preservado. Sem suporte ou falha
do worker, a interface informa indisponibilidade. Não houve deploy nem CI/PR;
os resultados registrados são locais. Os avisos anteriores de PostCSS e tamanho
de chunks/Vite permanecem sem impedir os gates.

## Como verificar manualmente

1. Abra uma partida local ou Gemini e passe o ponteiro sobre a avaliação.
2. Sem jogar, aguarde: a profundidade aumenta e a pontuação pode mudar conforme
   cada nível termina, mantendo a barra visível.
3. Oculte a aba e retorne: a busca retoma. Faça um lance: começa a análise da
   nova posição e nenhum resultado antigo se sobrepõe.
4. Encerre a partida: o resultado prevalece e a busca é terminada.
