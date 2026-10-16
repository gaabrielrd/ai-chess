# Personalização visual com prévias

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: plano aprovado na conversa

## Objetivo

Permitir escolher peças e cores do site e tabuleiro com preview antes de aplicar,
no modo local e Gemini, preservando as partidas.

## Funcionalidades entregues

- **Peças** — Original, Geométrico e Clube, com dois conjuntos novos de SVGs
  originais locais. O mesmo desenho aparece no jogo, promoção, capturas e prévias.
- **Temas independentes** — Grafite, Oceano e Ameixa para o site; Ardósia, Madeira,
  Floresta e Areia para o tabuleiro. Todos usam tokens locais completos.
- **Personalização** — modal no dropdown da conta e ação no header sem login,
  com miniaturas de toda opção e prévia combinada das escolhas.
- **Rascunho e persistência** — Aplicar confirma neste navegador; cancelar,
  fechar e Esc descartam. Restaurar padrão exige Aplicar. Falhas mantêm o modal
  e as escolhas confirmadas. Dados inválidos são preservados; substituição
  explícita exige backup antes de gravar. Abas acompanham alterações confirmadas.
- **Acessibilidade** — nomes acessíveis estáveis, seleção textual/visual, teclado
  no menu, foco contido e retorno ao gatilho. Dialog largo mantém ações fixas e
  conteúdo rolável em janelas menores. Relógios continuam correndo.

## Critérios de aceite

- [x] Toda opção apresenta preview e a combinação pode ser inspecionada antes de aplicar.
- [x] Peças, site e tabuleiro são independentes; as 36 combinações são exercitadas.
- [x] Aplicar persiste após recarregar; cancelar preserva a configuração anterior.
- [x] A personalização local não exige login, rede ou inicialização Firebase.
- [x] Trocar aparência preserva posição, histórico e geometria; o relógio não pausa.
- [x] Contraste de texto AA, foco, teclado e movimento reduzido verificados no Chromium.
- [x] Validação local completa e E2E verdes, documentação atualizada e diff revisado.

## Arquivos alterados

| Arquivo ou grupo                                                                                         | Mudança                                                                                          |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `src/features/customization/`                                                                            | Catálogo, repositório, provider, modal, previews e testes                                        |
| `src/features/chess/components/Piece.tsx`                                                                | Dois conjuntos de vetores originais                                                              |
| `src/features/chess/model/pieceAppearance.tsx`                                                           | Contexto público de aparência das peças                                                          |
| `src/features/chess/components/BoardPreview.tsx` e CSS                                                   | Destaques demonstrativos na prévia                                                               |
| `src/features/chess/index.ts`                                                                            | API pública para composição e preview                                                            |
| `src/features/access/components/HeaderAccount.tsx` e CSS                                                 | Acesso pelo header/menu e navegação entre itens                                                  |
| `src/app/App.tsx`                                                                                        | Composição do provider sem ativar Firebase                                                       |
| `src/app/components/StyleguidePage.tsx`                                                                  | Referência interativa da personalização                                                          |
| `src/styles/tokens.css`                                                                                  | Paletas independentes e escopadas                                                                |
| `src/shared/ui/index.tsx` e CSS                                                                          | Dialog largo e fechamento do ciclo de foco                                                       |
| `scripts/check-styleguide.mjs` e teste                                                                   | Exigência de paleta completa por tema oferecido                                                  |
| `e2e/game-preview.spec.ts`                                                                               | Sorteio fixo no teste para não interromper a preparação da prévia com oferta aleatória de empate |
| `e2e/customization.spec.ts` e fixture administrativa                                                     | Fluxos reais de navegador com serviços injetados                                                 |
| `e2e/__screenshots__/darwin/`                                                                            | Referências novas da partida personalizada e atualização do styleguide                           |
| `README.md`, `AGENTS.md`, `docs/prd.md`, `docs/architecture.md`, `docs/styleguide.md`, `docs/testing.md` | Uso, contrato visual, arquitetura, regras e testes                                               |
| `docs/decisions/0024-personalizacao-local.md`                                                            | Decisão de catálogo/persistência local e fronteiras                                              |

## Testes

| Teste                                                            | Tipo       | O que cobre                                                                                 |
| ---------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------- |
| `src/features/customization/tests/preferencesRepository.test.ts` | Unidade    | Formato, catálogo, backup, indisponibilidade e eventos entre abas                           |
| `src/features/customization/tests/Customization.test.tsx`        | Componente | Previews, rascunho, aplicação, cancelamento, falhas, restauração, menu e peças              |
| `scripts/check-styleguide.test.mjs`                              | Contrato   | Paletas incompletas são recusadas                                                           |
| `e2e/customization.spec.ts`                                      | Chromium   | 36 combinações, AA, três resoluções, foco, offline, persistência, duas abas, menu e relógio |

Saída real de `npm run validate`:

```text
 Test Files  36 passed (36)
      Tests  256 passed (256)
All files          |   95.46 |    93.46 |   95.22 |   96.38 |
ℹ tests 61
ℹ pass 61
ℹ fail 0
ℹ tests 38
ℹ pass 38
ℹ fail 0
Smoke test do bundle OK.
```

Os percentuais são instruções, ramos, funções e linhas, respectivamente.

## Validações executadas

| Comando                                  | Resultado                                         |
| ---------------------------------------- | ------------------------------------------------- |
| `npm run validate`                       | Verde com Node 24.18.0 e npm 10.6.0               |
| `npm run test:e2e -- --update-snapshots` | 49 testes passaram; referências inspecionadas     |
| `npm run test:e2e`                       | 49 testes passaram com comparação das referências |
| `git diff --check`                       | Sem erros                                         |

Saída real do Chromium com atualização das referências:

```text
49 passed (42.8s)
```

Saída real da repetição final, sem atualizar referências:

```text
49 passed (43.1s)
```

Foram inspecionadas capturas do modal, da partida personalizada e do styleguide.
A primeira execução de cobertura em paralelo com Chromium falhou no teste do
motor local limitado por tempo; a validação completa posterior, sem Chromium em
paralelo, passou sem alterar o motor nem o teste. Os primeiros testes de navegador
identificaram rodapé fora da janela e nomes acessíveis com o ícone de seleção;
esses problemas foram corrigidos antes da validação final. Uma repetição da suíte
Chromium encontrou uma oferta aleatória de empate no teste anterior de preview;
o sorteio foi fixado nesse teste, como já ocorre no teste de layout, sem alterar
a regra de empate do produto.

## Fora do escopo

Geração de peças dentro do site, upload, downloads em runtime, catálogo remoto,
sincronização por conta/dispositivo, backend, dependências novas e deploy.

## Limitações e pendências conhecidas

As preferências são do navegador e permanecem após logout, compartilhadas pelas
contas que o utilizam. O último Aplicar confirmado prevalece entre abas; um
rascunho aberto permanece independente. O HTML estático mantém o tema padrão
até a execução do JavaScript. Não houve publicação nem verificação em produção;
CI/PR continuam fora desta validação local. Build preserva os avisos existentes
sobre tamanho de chunks e PostCSS; E2E também informa a futura configuração
nativa do Vite. Nenhum desses avisos impediu os gates.

## Como verificar manualmente

1. Abra o modo local e clique em Personalização no header.
2. Escolha peças, site e board e observe as miniaturas e a prévia combinada.
3. Cancele e reabra: as escolhas confirmadas permanecem. Depois aplique e recarregue.
4. Abra outra aba do mesmo site e aplique novas cores; ambas acompanham a escolha.
5. Na conta autenticada, abra Personalização pelo dropdown e feche com Esc:
   o foco retorna à conta. Durante uma partida com tempo, o relógio continua correndo.
