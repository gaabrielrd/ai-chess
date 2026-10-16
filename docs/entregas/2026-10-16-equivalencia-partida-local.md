# Equivalência da partida local com Gemini

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: plano apresentado na conversa, executado a pedido do usuário

## Objetivo

Trazer para o modo local a composição e os fluxos mais recentes da partida Gemini,
preservando o motor no navegador, a dificuldade fixa e o isolamento dos dados.

## Funcionalidades entregues

- **Faixas dos jogadores** — turno, xeque, resultado e processamento acima do
  tabuleiro; salvamento abaixo, com ícone de armazenamento local. O motor não
  aparece como gravação em andamento durante sua busca.
- **Sidebar equivalente** — navegação, histórico em colunas e ações. O status
  redundante e a ajuda recolhível saem do painel da partida; informações sobre
  o modo local continuam na biblioteca e instruções de teclado no tabuleiro.
- **Empates em modal** — confirmar antes de enviar, aceitar/recusar no diálogo,
  fechar e reabrir uma oferta recebida sem respondê-la. As decisões locais
  continuam explicitamente aleatórias, com a mesma política anterior.
- **Confirmação de persistência** — modais aguardam a gravação, bloqueiam envio
  duplicado e fechamento durante o envio e mantêm erro e recuperação ao falhar.
- **Exclusão na partida** — botão no painel com confirmação e retorno à biblioteca
  apenas após excluir com sucesso.

## Critérios de aceite

- [x] Gemini é a referência da composição do painel e das faixas dos jogadores.
- [x] Status e salvamento reutilizam os mesmos componentes nos dois modos.
- [x] Ofertas locais usam confirmação e permitem reabrir a oferta recebida.
- [x] Falhas de gravação preservam posição e diálogo, com recuperação explícita.
- [x] Tabuleiro, barra de avaliação com profundidade e rolagem do histórico preservados.
- [x] Dificuldade fixa, relógios, regras e funcionamento local sem serviços externos preservados.

## Arquivos alterados

| Arquivo                                                         | Mudança                                                                                        |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `src/features/games/components/LocalGamesPage.tsx`              | Faixas, sidebar, ofertas e confirmações locais.                                                |
| `src/features/games/components/LocalGamesPage.module.css`       | Identificação do motor e remoção dos estilos da seção de status/ajuda antiga.                  |
| `src/features/games/components/GameActivity.tsx`                | Apresentação compartilhada de status e salvamento, adaptada ao oponente e armazenamento local. |
| `src/features/games/hooks/useLocalGames.ts`                     | Retorno de sucesso/falha das operações locais.                                                 |
| `src/features/games/tests/LocalGamesPage.test.tsx`              | Cobertura dos fluxos equivalentes e erros.                                                     |
| `e2e/app.spec.ts`                                               | Oferta em modal, reabertura, foco e exclusão pelo painel.                                      |
| `e2e/design.spec.ts`                                            | Status junto ao tabuleiro e composição sem ajuda na sidebar.                                   |
| `e2e/__screenshots__/darwin/`                                   | Seis referências revisadas de partida e personalização nas três resoluções.                    |
| `docs/architecture.md`, `docs/styleguide.md`, `docs/testing.md` | Composição e comportamento dos dois modos.                                                     |

## Testes

| Teste                                     | Tipo       | O que cobre                                                                                                                                                    |
| ----------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LocalGamesPage.test.tsx`                 | Componente | Oferta cancelada sem gravação, oferta recebida fechada/reaberta, falha recuperável, bloqueio durante envio, exclusão e status do motor separado do salvamento. |
| `RemoteGamePage.test.tsx`                 | Regressão  | Componente compartilhado preserva os estados e fluxos Gemini.                                                                                                  |
| `app.spec.ts`                             | E2E        | Fluxo local completo, offline, envio, resposta e exclusão no painel.                                                                                           |
| `design.spec.ts`, `customization.spec.ts` | E2E visual | Geometria, foco e referências atualizadas em 1280 × 720, 1366 × 768 e 1440 × 900.                                                                              |
| Demais E2E                                | Regressão  | Relógios, avaliação, capturas, personalização e worker real em desenvolvimento nos dois modos.                                                                 |

Saídas reais das execuções finais:

```text
Test Files  38 passed (38)
     Tests  275 passed (275)

ℹ tests 62
ℹ pass 62
ℹ fail 0

ℹ tests 38
ℹ pass 38
ℹ fail 0

54 passed (53.2s)
```

## Validações executadas

| Comando                                | Resultado                                                           |
| -------------------------------------- | ------------------------------------------------------------------- |
| `npm run validate`                     | Verde, Node 24 e npm 10.6.0, com `VITEST_MAX_WORKERS=1`.            |
| `npm run test:e2e`                     | 54 testes aprovados no Chromium, incluindo Vite de desenvolvimento. |
| `npm run check:styleguide -- --strict` | Verde dentro do validate.                                           |
| `git diff --check`                     | Verde na revisão final.                                             |

```text
Validação da documentação OK.
Verificação do styleguide OK.
All matched files use Prettier code style!
Smoke test do bundle OK.
```

O smoke test exige abrir porta loopback; a execução inicial no sandbox foi
bloqueada com EPERM, e a execução autorizada passou. A primeira comparação visual
apontou seis referências do layout anterior; após inspeção dos diffs e das capturas,
foram atualizadas e a suíte inteira passou sem aumentar tolerâncias.
Avisos existentes de PostCSS e tamanho de chunk não impediram o build.

## Fora do escopo

- Mudar motor, dificuldade durante a partida, probabilidade de empate ou relógios.
- Alterar backend, permissões, modelos Gemini ou persistência remota.
- Criar explicações artificiais para movimentos locais.
- Publicação ou alteração de serviços externos.

## Limitações e pendências conhecidas

As configurações de modelo e raciocínio continuam exclusivas do Gemini. O modo
local identifica a dificuldade escolhida na criação. A suíte usa fixtures para
Gemini; esta entrega não executa chamadas pagas reais. Referências visuais são
específicas do macOS, conforme a configuração existente do projeto.

## Como verificar manualmente

1. Abra uma partida em `/local`: status e processamento ficam na faixa superior,
   salvamento na inferior, e a sidebar contém histórico e ações.
2. Clique em Oferecer empate, cancele e confira que a posição não muda; depois
   envie uma oferta e aguarde a decisão do computador.
3. Ao receber oferta, feche com Esc e reabra em Ver oferta de empate. Aceite ou
   recuse; fechar sozinho não responde.
4. Exclua pelo painel e confira o retorno à biblioteca após a confirmação.
5. Compare com a partida Gemini: composição equivalente, preservando a identidade
   de cada oponente, os relógios e a avaliação com profundidade visível.
