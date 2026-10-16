# Experiência de jogo Gemini

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [Experiência da partida Gemini](../tasks/experiencia-partida-gemini.md), aprovado na conversa

## Objetivo

Concentrar a partida no tabuleiro e no histórico, com status compacto e interações
contextuais para configuração, justificativas e empate.

## Funcionalidades entregues

- **Status e processamento** — turno/resultado na faixa superior e salvamento na
  inferior, com texto e ícones. O ícone do modelo usa SVG animado enquanto a IA
  processa; para após confirmação da posição e respeita movimento reduzido.
- **Configurar IA** — nome/ícone do modelo abrem modal. Cancelar descarta o
  rascunho; aplicar mantém a configuração da chamada em curso e o histórico.
  Salvamento bloqueia envio duplicado e fechamento; falha permite nova tentativa.
- **Justificativa no lance** — tooltip por hover, foco ou clique, com explicação
  e modelo/raciocínio daquele lance. Esc fecha; top layer evita recorte pelo scroll.
  Lances antigos sem explicação continuam como texto.
- **Empate em modal** — confirmar antes de enviar; ofertas recebidas podem ser
  aceitas, recusadas ou fechadas para responder depois. Não empilha oferta recebida
  sobre configuração. Reivindicação por regra continua distinta.
- **Lateral compacta** — removidos configuração recolhível, lista duplicada de
  justificativas e Teclado e conexão. Atalhos existentes preservados.

## Critérios de aceite

- [x] Processamento termina com posição confirmada mesmo com HTTP antigo pendente.
- [x] Salvo depende de sincronização confirmada sem operação pendente/falha.
- [x] Configuração em modal com cancelamento, erro recuperável e foco restaurado.
- [x] Justificativas acessíveis e metadados históricos preservados.
- [x] Oferta cancelável sem envio e oferta recebida reabrível.
- [x] Sem empilhamento de configuração/oferta; envio duplicado bloqueado.
- [x] Movimento reduzido e tabuleiro preservados nas três resoluções.

## Arquivos alterados

| Área                                                    | Mudança                                         |
| ------------------------------------------------------- | ----------------------------------------------- |
| `src/features/games/components/RemoteGamePage.tsx`      | Composição e modais de empate                   |
| `src/features/games/components/GameAiSettings.tsx`      | Configuração acionada pelo modelo               |
| `src/features/games/components/GameActivity.tsx`        | Turno, SVG e salvamento                         |
| `src/features/games/components/MoveExplanation.tsx`     | Tooltip por lance                               |
| CSS Modules correspondentes                             | Tokens, estados e movimento reduzido            |
| `src/features/games/tests/RemoteGamePage.test.tsx`      | Interações e regressões de sincronização        |
| `e2e/game-experience.spec.ts`, `e2e/fixtures`           | Chromium com serviço injetado                   |
| `vite.e2e.config.ts`, `playwright.config.ts`, tsconfigs | Entrada de teste separada do build normal       |
| README e docs                                           | Fluxo, contrato visual, arquitetura e validação |

## Testes

Os 23 testes de RemoteGamePage cobrem sincronização, configuração durante geração,
metadados, foco/hover/clique/Esc, erros, nova tentativa em modal, bloqueio durante
envio, cancelamento sem comando e oferta recebida pendente. A suíte Chromium
acrescenta sete testes para modais, tooltip real, SVG/movimento reduzido e geometria
Gemini nas três resoluções; as jornadas offline e referências locais continuam verdes.

Saída real da validação final:

```text
Test Files  26 passed (26)
Tests  185 passed (185)
All files | 95.48 | 92.87 | 95.02 | 96.33
ℹ tests 60
ℹ pass 60
ℹ fail 0
ℹ tests 25
ℹ pass 25
ℹ fail 0
Smoke test do bundle OK.
```

## Validações executadas

| Comando              | Resultado                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run validate`   | Verde: arquitetura, docs, formato, lint, cobertura, ferramentas, backend, tipos, build e smoke |
| `npm run test:e2e`   | 24 passaram no Chromium                                                                        |
| `git diff --check`   | Sem erros                                                                                      |
| `npm run check:docs` | Documentação válida                                                                            |

```text
24 passed (23.3s)
Build normal sem fixture E2E
Validação da documentação OK.
```

Capturas da partida em 1366×768, configuração e tooltip foram inspecionadas.
A entrada e2e/fixtures/game.html foi comprovadamente ausente do dist após o build
normal. O build E2E inclui essa entrada apenas para os testes com serviço simulado.

## Fora do escopo

Sem alteração de backend, regras, schema Firestore, modelos, dependências ou motor.
Sem deploy ou novas chamadas reais de IA. O modo local permanece com sua interface.

## Limitações e pendências conhecidas

A validação de navegador usa serviços injetados; não comprova login ou inferência
reais. Popover e picker usam o Chromium atualizado contratado. Os avisos existentes
de PostCSS e tamanho de chunk Firebase permanecem. CI/PR remoto não executado.
Alterações concorrentes da barra de avaliação ficam fora deste commit.

## Como verificar manualmente

1. Abra uma partida Gemini e jogue: confira Salvando, Salvo e processamento SVG.
2. Clique no modelo acima do tabuleiro, altere/cancele e aplique uma configuração.
3. Passe o ponteiro ou foque um lance da IA; confira justificativa e metadados; use Esc.
4. Abra Oferecer empate e cancele sem envio; depois confirme uma oferta.
5. Ao receber oferta, feche o modal e use Ver oferta de empate para responder.
