# Transição mais lenta na barra de avaliação

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: ajuste solicitado na conversa, limitado à duração da transição de altura da barra.

## Objetivo

Tornar mais gradual a mudança visual de vantagem entre as cores.

## Funcionalidades entregues e critérios de aceite

- [x] Transição de altura aumentada de 160 ms para 800 ms, com `ease-in-out`.
- [x] Token específico `--transition-evaluation`, preservando a duração das demais animações.
- [x] Preferência por movimento reduzido continua desativando a transição.

## Arquivos alterados

| Arquivo                                                      | Mudança                                   |
| ------------------------------------------------------------ | ----------------------------------------- |
| `src/styles/tokens.css`                                      | Token da transição de avaliação.          |
| `src/features/ai-player/components/EvaluationBar.module.css` | Aplica a transição de 800 ms.             |
| `docs/styleguide.md`                                         | Documenta a duração e movimento reduzido. |

## Testes e validações executadas

A primeira tentativa de `npm run validate` na raiz parou em `format:check`, por
formatação de arquivos de partidas com edições paralelas, alheias ao ajuste.
Esses arquivos foram preservados. A validação foi executada em cópia isolada do
commit `4ce9d34`, acrescida somente dos três arquivos desta mudança, em
`/private/tmp/ai-chess-eval-animation-lq10l401`.

| Comando                                                                  | Resultado                                                                                                      |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `npm run validate` na cópia isolada                                      | Verde: skills, arquitetura, documentação, styleguide estrito, formato, lint, testes, typecheck, build e smoke. |
| `npm run test:e2e -- e2e/evaluation-continuity.spec.ts` na cópia isolada | Verde: animação entre lances e movimento reduzido.                                                             |
| `git diff --check` nos arquivos da mudança                               | Sem erros.                                                                                                     |

Saída real:

```text
Test Files  38 passed (38)
     Tests  272 passed (272)
ℹ pass 62
ℹ fail 0
ℹ pass 38
ℹ fail 0
Smoke test do bundle OK.
2 passed (6.4s)
```

Não foram adicionados testes para este ajuste visual pontual; a suíte existente
cobre a continuidade da animação e sua desativação com movimento reduzido.
Revisão do diff sem achados. Os avisos existentes de PostCSS e tamanho de chunk
permanecem.

## Fora do escopo e pendências

Cálculo e pontuação da avaliação, demais animações, mudanças paralelas, deploy e
CI/PR. A validação integral da árvore compartilhada depende das edições paralelas.

## Como verificar manualmente

1. Abra uma partida e jogue um lance que altere a avaliação.
2. Confira o deslocamento gradual da barra durante 800 ms.
3. Ative movimento reduzido no sistema e confira a mudança sem transição.
