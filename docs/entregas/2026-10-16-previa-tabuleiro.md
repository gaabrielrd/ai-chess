# Prévia do tabuleiro nas bibliotecas

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: plano apresentado na conversa: prévia de leitura nas duas bibliotecas, hover/foco, orientação do jogador, consulta sob demanda, testes e documentação.

## Objetivo

Permitir conferir a posição salva de uma partida antes de abri-la.

## Funcionalidades entregues

- Tooltip grande, de até 360 px, com tabuleiro, coordenadas externas, cor do jogador embaixo, turno e quantidade de lances.
- Hover e foco abrem; Esc, saída, blur, rolagem externa e resize fecham. O ponteiro pode entrar na tooltip para leitura.
- Partidas locais usam os dados já carregados, sem consultar serviços externos ou executar o motor.
- Gemini consulta a partida ao abrir a prévia, com o proprietário atual e as validações existentes. Cada abertura atualiza a fotografia da posição; carregamento e falhas têm mensagens próprias.
- Respostas atrasadas são descartadas ao fechar, reabrir ou desmontar. O clique/Enter continua abrindo a partida.

## Critérios de aceite

- [x] Hover sobre uma partida mostra a posição legal salva.
- [x] Disponível nas bibliotecas local e Gemini e também por teclado.
- [x] Tabuleiro de leitura com descrição acessível, sem controles de jogada.
- [x] Limites da janela e top layer preservam a prévia.
- [x] Nenhum comando de jogo, geração ou gravação é executado pela prévia.
- [x] Validação completa e testes de interface verdes.

## Arquivos alterados

| Arquivo ou grupo                                                 | Mudança                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `src/features/chess/components/BoardPreview.tsx` e CSS Module    | Tabuleiro de leitura, coordenadas e descrição das peças.                 |
| `src/features/games/components/GamePreviewLink.tsx` e CSS Module | Link com popover, carregamento, erro e descarte de respostas antigas.    |
| `src/features/games/components/LocalGamesPage.tsx`               | Prévia com os dados locais existentes.                                   |
| `src/features/access/components/FirebasePage.tsx`                | Prévia remota consultada somente ao abrir.                               |
| Entrypoints de chess/games                                       | Exportações públicas da prévia e do serviço remoto existente.            |
| Testes de games/access e `src/test/setup.ts`                     | Interações, integração, falhas e simulação da top layer no jsdom.        |
| `e2e/game-preview.spec.ts`                                       | Hover, teclado, navegação, armazenamento e geometria em três resoluções. |
| `docs/architecture.md`, `docs/styleguide.md`, `docs/testing.md`  | Contrato e cobertura da prévia.                                          |

## Testes

- Seis testes do componente cobrem a posição após e4, orientação branca/preta, hover/foco, Esc, blur, resize, rolagem, permanência com o ponteiro, ausência de jogo, falha, histórico inválido e resposta atrasada.
- Integrações verificam ausência de alteração no armazenamento e de execução do motor, consulta remota com uid atual somente ao abrir e retirada da prévia ao perder acesso.
- Chromium verifica 1280 × 720, 1366 × 768 e 1440 × 900: tooltip de 360 px dentro da janela, posição salva, passagem do ponteiro para a tooltip, Esc com foco preservado e navegação por Enter.

Saída real da validação final:

```text
Test Files  34 passed (34)
     Tests  239 passed (239)
All files          |   95.69 |    93.56 |   95.22 |   96.66 |
ℹ pass 60
ℹ fail 0
ℹ pass 38
ℹ fail 0
Smoke test do bundle OK.
```

## Validações executadas

| Comando                                        | Resultado                                                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm run validate`                             | Verde; skills, arquitetura, docs, styleguide estrito, formato, lint, testes, typecheck, build e smoke. |
| `npm run test:e2e`                             | 42 passed (37.4s).                                                                                     |
| `npm run test:e2e -- e2e/game-preview.spec.ts` | Três resoluções aprovadas; repetido após o ajuste das coordenadas externas.                            |
| `git diff --check`                             | Sem erros.                                                                                             |

Revisão do diff sem achados bloqueadores: fronteiras públicas das features preservadas, sem dependências adicionais nem mudanças em backend/regras. Captura Chromium da tooltip inspecionada visualmente.
Avisos existentes de PostCSS e tamanho de chunk continuam presentes no build.

## Fora do escopo

Alterar partidas pela prévia, atualizar a posição continuamente, modificar backend/regras ou publicar no Hosting.

## Limitações e pendências conhecidas

A prévia remota é uma fotografia consultada ao abrir, sem listener adicional; requer conexão e acesso autorizado. Uma nova abertura consulta novamente. CI/PR e publicação desta alteração não executados nesta entrega.

## Como verificar manualmente

1. Abra Partidas locais ou Meus jogos com uma conta aprovada.
2. Passe o ponteiro sobre uma partida ou dê foco ao link com Tab.
3. Confira o tabuleiro e a orientação; mova o ponteiro para a tooltip.
4. Pressione Esc e depois Enter para abrir a partida normalmente.
