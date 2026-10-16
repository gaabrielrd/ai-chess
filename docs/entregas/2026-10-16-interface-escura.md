# Reconstrução visual e UX do AI Chess

- **Data:** 2026-10-16
- **Branch:** `codex/design-escuro`
- **Plano de origem:** plano aprovado na conversa: tema escuro, vidro, componentes compactos e ênfase no tabuleiro.

## Objetivo

Substituir a identidade e o kit anteriores por uma interface local, escura e densa,
com mais área útil para jogar e informações consultáveis sem deslocar o tabuleiro.

## Funcionalidades entregues

- Tema grafite com destaque verde-água, contornos finos e bordas arredondadas.
- Vidro discreto em superfícies, com alternativa opaca; movimento reduzido respeitado.
- Cabeçalho de 48 px e tabuleiro dimensionado pela janela, com jogadores acima/abaixo.
- Peças SVG 2D próprias, coordenadas externas, destinos legais, seleção, último lance e xeque.
- Painel de 320 px com estado, histórico em colunas e ações de empate/desistência.
- Histórico com rolagem própria por teclado e último lance automaticamente visível.
- Promoção e confirmações em diálogos nativos, com Esc, foco contido e retorno ao controle de origem.
- Entrada, biblioteca de partidas, acesso Firebase e estados migrados para o tema local.
- Novo favicon e `/styleguide` local; remoção do pacote Vitru, TheMix e Archivo.
- Tokens, componentes neutros, verificador estrito, documentação e regras de agentes atualizados.

## Critérios de aceite

- [x] Tabuleiro, turno e ações essenciais visíveis sem rolagem em 1280 × 720, 1366 × 768 e 1440 × 900.
- [x] Sem dependência/importação do kit visual anterior no aplicativo.
- [x] Tema consistente, inclusive formulários, mensagens e diálogos.
- [x] Histórico de 80 lances com rolagem interna e último lance visível.
- [x] Operação por teclado, foco visível, labels e descrição de erros preservados.
- [x] Cores de texto e preenchimentos definidos por tokens contrastantes; vidro com fallback opaco.
- [x] Regras, persistência, retomada e isolamento do modo local preservados pelos testes existentes.

## Arquivos alterados

| Área                                                                                               | Mudança                                                             |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `src/styles`, `src/main.tsx`, `index.html`, `public`                                               | Tokens, base global, tema, favicon e remoção das fontes anteriores  |
| `src/shared/ui`                                                                                    | Kit local e testes de controles/diálogos                            |
| `src/app`                                                                                          | Cabeçalho compacto, navegação, rota e referência visual             |
| `src/features/chess/components`                                                                    | Tabuleiro, peças vetoriais, coordenadas, promoção e foco nas bordas |
| `src/features/games/components`                                                                    | Biblioteca, jogadores, painel e histórico em pares                  |
| `src/features/home`, `src/features/access`, `src/features/notes/components`                        | Migração das interfaces restantes                                   |
| `package.json`, `package-lock.json`                                                                | Remoção do kit externo e validação visual estrita                   |
| `scripts/check-styleguide.*`, `e2e`, `src/test/setup.ts`                                           | Contrato visual, capturas, geometria e suporte de diálogo no jsdom  |
| `AGENTS.md`, `CLAUDE.md`, `skills/implement-feature`, `skills/review-changes`, `README.md`, `docs` | Regras locais, arquitetura, testes e ADR 0016                       |

As cópias das skills foram sincronizadas com o script existente. A remoção prévia
em `skills/frontend-skill` foi preservada e não integra o commit desta entrega.

## Testes

| Teste                                                 | Tipo               | O que cobre                                                        |
| ----------------------------------------------------- | ------------------ | ------------------------------------------------------------------ |
| `src/shared/ui/tests/UI.test.tsx`                     | Componente         | Labels, erro associado, seleção, cancelamento e retorno de foco    |
| Suítes existentes de xadrez, partidas, acesso e notas | Unidade/componente | Regras e fluxos preservados após migração do kit                   |
| `scripts/check-styleguide.test.mjs`                   | Contrato           | Tokens locais, cores, componentes, ícones e rejeição do kit antigo |
| `e2e/design.spec.ts`                                  | Chromium           | Três resoluções, ausência de rolagem, histórico longo e teclado    |
| `e2e/styleguide.spec.ts`                              | Chromium           | Tema, cores computadas, modal e referência visual nova             |
| `e2e/app.spec.ts`                                     | Chromium           | Jogada, retomada, promoção offline, encerramento e concorrência    |

Saída real das execuções finais:

```text
Test Files  16 passed (16)
     Tests  93 passed (93)
Statements : 95.48% (571/598)
Branches   : 94.81% (512/540)
Functions  : 94.79% (182/192)
Lines      : 95.66% (508/531)
ℹ tests 47
ℹ pass 47
ℹ fail 0
11 passed (13.6s)
```

## Validações executadas

| Comando            | Resultado                                                           |
| ------------------ | ------------------------------------------------------------------- |
| `npm run validate` | Verde, incluindo checagem visual estrita, tipos, build e smoke HTTP |
| `npm run test:e2e` | 11 testes passaram no Chromium; referências macOS comparadas        |
| `git diff --check` | Sem problemas                                                       |

Trechos reais da validação:

```text
Verificação arquitetural OK.
Validação da documentação OK.
Verificação do styleguide OK.
All matched files use Prettier code style!
Smoke test do bundle OK.
```

Execução com Node 24.18.0 e npm 10.6.0. Os testes HTTP exigiram permissão para
abrir uma porta local; a execução inicial no sandbox falhou por EPERM e a
execução autorizada passou. A revisão do diff verificou escopo, remoção completa
dos imports anteriores, preservação do domínio e acessibilidade dos controles.

## Fora do escopo

Peças 3D, tema claro, mobile, novas regras, relógio, desfazer movimentos, novos
modelos de IA, alteração de dados/backend e publicação.

## Limitações e pendências conhecidas

- Em janelas abaixo de 620 px de altura, a página permite rolagem para preservar a legibilidade.
- As referências visuais são macOS; outra plataforma precisa gerar e revisar suas referências.
- Vidro depende de backdrop-filter; superfícies opacas funcionam sem ele.
- O bundle Firebase continua gerando aviso acima de 500 kB; não bloqueia o build.
- Firebase real, modelos e permissões de backend continuam em validação; esta entrega não os comprova.
- CI e pull request não foram executados/criados nesta tarefa; validação e commit são locais.

## Como verificar manualmente

1. Rode `npm run dev` e abra a página inicial. Entre em Jogar localmente.
2. Escolha uma cor, crie a partida e confirme tabuleiro/controles inteiros nas três resoluções.
3. Selecione uma peça, veja os destinos, jogue e consulte o histórico em colunas.
4. Abra Desistir, cancele com Esc e confirme o retorno do foco. Teste também uma promoção.
5. Abra a ajuda recolhível e navegue pelo tabuleiro com setas e Enter.
6. Consulte `/styleguide` para ver campos, mensagens, ações e diálogos do sistema local.
