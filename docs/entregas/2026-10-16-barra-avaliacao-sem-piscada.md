# Barra de avaliação contínua, sem piscada

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [barra sem piscada](../tasks/barra-avaliacao-sem-piscada.md)

## Objetivo

Manter a barra visível entre jogadas, preservando o valor anterior durante a
análise e animando a altura até a próxima avaliação.

## Funcionalidades entregues

- **Elemento persistente** — a barra e o preenchimento permanecem no mesmo DOM
  entre posições e no encerramento, permitindo a transição CSS existente.
- **Último valor preservado** — mantém pontuação e proporção durante a análise,
  sem zerar, substituir por reticências ou reduzir opacidade a cada jogada.
- **Estado acessível** — aria-busy e o texto explicam que o valor anterior está
  sendo atualizado. Uma falha mantém a última estimativa com indicação de erro.
- **Análise por posição** — FEN inicial e lances identificam o cálculo; mudanças
  somente de mensagens, revisão, horário ou configuração não o reiniciam.
- **Cancelamento e movimento reduzido** — respostas antigas não sobrescrevem a
  posição nova ou o resultado final. A preferência por movimento reduzido impede
  a animação de altura.

## Critérios de aceite

- [x] Mesmo elemento visual entre jogadas, sem sumir, clarear ou zerar.
- [x] Última pontuação e proporção mantidas até chegar a nova avaliação.
- [x] Transição de altura observada no Chromium durante mudança de vantagem.
- [x] Movimento reduzido sem transição de altura.
- [x] Falhas, metadados, encerramento e cancelamento cobertos por testes.
- [x] Validate e suíte Chromium completos passaram na branch ativa.

## Arquivos alterados

| Arquivo                                                      | Mudança                                                                          |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `src/features/ai-player/components/EvaluationBar.tsx`        | Estado persistente, chave lógica da posição e preservação do valor.              |
| `src/features/ai-player/components/EvaluationBar.module.css` | Remove opacidade de carregamento; mantém transição existente.                    |
| `src/features/ai-player/tests/EvaluationBar.test.tsx`        | Continuidade, atualização, falha, metadados e encerramento.                      |
| `e2e/evaluation-continuity.spec.ts`                          | Elemento estável, opacidade e transição real nas duas preferências de movimento. |
| `docs/architecture.md`                                       | Documenta continuidade visual e valor anterior temporário.                       |
| `docs/tasks/barra-avaliacao-sem-piscada.md`                  | Plano apresentado antes da implementação.                                        |

## Testes

| Teste                           | Tipo       | O que cobre                                                                                                                                                                |
| ------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EvaluationBar.test.tsx`        | Componente | Mesmo elemento/preenchimento e último valor durante análise, nova proporção, erro preservando valor, metadados sem reanálise e encerramento descartando resposta pendente. |
| `evaluation-continuity.spec.ts` | Chromium   | Captura que muda a vantagem: barra não é removida nem perde opacidade; evento de transição de altura no modo normal e ausência de transição no modo reduzido.              |
| Suítes existentes               | Regressão  | Partidas locais/Gemini, configuração, empates, explicações e layout nas três resoluções.                                                                                   |

Saída real do validate:

```text
 Test Files  26 passed (26)
      Tests  189 passed (189)
All files          |   95.51 |    92.91 |   95.03 |   96.35 |
ℹ pass 60
ℹ fail 0
ℹ pass 25
ℹ fail 0
Smoke test do bundle OK.
```

## Validações executadas

| Comando              | Resultado                                                     |
| -------------------- | ------------------------------------------------------------- |
| `npm run validate`   | Verde na branch ativa, com 189 Vitest, 60 setup e 25 backend. |
| `npm run test:e2e`   | 26 testes passaram, sem regenerar referências.                |
| `npm run check:docs` | Verde com o registro da entrega.                              |

```text
26 passed (25.3s)
```

Node v24.18.0 e npm 10.6.0; testes de portas locais com permissão de loopback.
Uma cópia isolada foi usada inicialmente enquanto havia edições concorrentes;
a validação final acima rodou na pasta ativa após a conclusão dessas alterações.

Revisão do diff sem achados bloqueadores. Nenhuma dependência, regra Firebase,
chamada de IA ou formato persistido alterado. As demais alterações da interface
permaneceram preservadas em seus próprios commits.

## Fora do escopo

Alterar algoritmo/força do motor, persistir avaliações, mudar layout ou adicionar
animação de contagem numérica. A transição visual usa os tokens existentes.

## Limitações e pendências conhecidas

Durante o cálculo, a pontuação visível ainda é a da posição anterior, identificada
no texto acessível e tooltip. Se houver erro, ela permanece como última avaliação
conhecida. Os avisos anteriores de PostCSS, chunk Firebase e configuração Vite
permanecem sem falha dos gates. Sem deploy ou validação de CI remoto.

## Como verificar manualmente

1. Abra uma partida local ou Gemini e aguarde a avaliação inicial.
2. Faça uma jogada: a barra e o número anterior permanecem visíveis durante a análise.
3. Ao mudar a vantagem, observe o preenchimento deslizar até a nova altura.
4. Ative movimento reduzido no sistema: a altura passa a atualizar sem animação.
