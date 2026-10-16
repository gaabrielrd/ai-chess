# Home com apresentação do AI Chess e escolha dos modos

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: plano apresentado na conversa, após o usuário escolher
  apresentar o AI Chess e destacar jogar localmente ou com Gemini.

## Objetivo

Apresentar o produto e orientar a escolha entre os dois modos na home pública,
atualizando os textos para a integração Gemini já disponível.

## Funcionalidades entregues

- Marca AI Chess em destaque e apresentação direta do produto.
- Jogar localmente e Jogar com Gemini com o mesmo destaque e áreas inteiras clicáveis.
- Informação de três dificuldades locais e armazenamento no navegador; login Google
  e armazenamento na conta para Gemini.
- Orientação de solicitação de acesso e análise pelo administrador.
- Remoção dos textos de integração em validação, jogos Firebase e sem relógio.
- Navegação por teclado, descrições acessíveis e movimento reduzido preservados.

## Critérios de aceite

- [x] Identificar o AI Chess e permitir escolher os dois modos sem ambiguidade.
- [x] Manter /local e /firebase como destinos.
- [x] Explicar login e solicitação de acesso ao Gemini.
- [x] Não inicializar Firebase ao simplesmente abrir a home.
- [x] Preservar tokens, fontes, Lucide, foco e identidade visual local.
- [x] Caber no primeiro viewport nas três resoluções contratadas.
- [x] Validação completa e jornadas Chromium verdes; diff e captura revisados.
- [x] Publicar a atualização no mesmo site e verificar o conteúdo servido.

## Arquivos alterados

| Arquivo                                          | Mudança                                                  |
| ------------------------------------------------ | -------------------------------------------------------- |
| src/features/home/components/HomePage.tsx        | Apresentação, links completos e orientação de acesso.    |
| src/features/home/components/HomePage.module.css | Hierarquia, estados e espaçamento.                       |
| src/features/home/tests/HomePage.test.tsx        | Conteúdo, destinos e navegação por teclado.              |
| e2e/home.spec.ts                                 | Geometria, foco e isolamento de rede em três resoluções. |
| docs/styleguide.md e docs/testing.md             | Referência da home e cobertura.                          |
| docs/entregas/2026-10-16-home-ai-chess.md        | Evidência da entrega.                                    |

## Testes e validações executados

| Comando                                 | Resultado                                                               |
| --------------------------------------- | ----------------------------------------------------------------------- |
| VITEST_MAX_WORKERS=1 npm run validate   | Verde: 231 testes frontend, 60 setup, 38 backend, tipos, build e smoke. |
| npm run test:e2e                        | Verde: 39 testes Chromium, incluindo três cenários da home.             |
| npm run build no snapshot de publicação | Verde, com configuração pública de produção e App Check debug false.    |
| git diff --check                        | Sem erros de whitespace.                                                |

Saída real:

```text
 Test Files  33 passed (33)
      Tests  231 passed (231)
All files          |   95.51 |    93.48 |   95.04 |   96.51 |
ℹ tests 60
ℹ pass 60
ℹ tests 38
ℹ pass 38
Smoke test do bundle OK.
  39 passed (33.8s)
```

A primeira execução do validate parou no smoke por EPERM ao abrir loopback na
sandbox; a repetição com permissão para o servidor local passou integralmente.
Não houve alteração de testes ou redução de cobertura para resolver essa falha.
A revisão final não encontrou bloqueadores. A captura confirmou hierarquia,
leitura, foco e as duas opções visíveis em 1280 × 720. Os avisos conhecidos de
PostCSS e tamanho de chunk permanecem sem falha dos gates.

## Publicação

A atualização foi publicada no [site existente](https://roda-chess.web.app),
projeto timekeeper-d9a0a, somente com Hosting. Para preservar a release anterior,
o build usou a base já publicada 8f8fe7d com os arquivos atualizados da home.
O controle de tempo, já commitado na branch, não entrou nesta publicação.
A validação local foi executada contra a branch completa.

```bash
firebase deploy --only hosting --project timekeeper-d9a0a --non-interactive
```

```text
i  hosting[roda-chess]: found 13 files in dist
✔  hosting[roda-chess]: release complete
✔  Deploy complete!
Hosting URL: https://roda-chess.web.app
```

A verificação Chromium anônima de produção confirmou HTTP 200, o HTML exato da
release, os dois destinos e a orientação de acesso, sem erros não tratados e sem
requisições externas na abertura da home. SHA256 do index.html publicado:

```text
95cd17ac880e48fa5ea4806148d9f64bb53d48cdffad734332bf3f7d5d9529b1
```

## Fora do escopo

Dashboard pessoal, mudanças em partidas, novas permissões, modelos, regras,
funções, dependências ou alterações na identidade visual.

## Limitações e pendências conhecidas

- Não houve login real ou execução Gemini nesta verificação da home.
- PR e CI remoto não foram executados; esse item da definição de concluído
  permanece pendente. Implementação e publicação foram validadas localmente.

## Como verificar manualmente

1. Abrir https://roda-chess.web.app e conferir apresentação e escolhas.
2. Usar Tab e Enter para abrir Jogar localmente ou Jogar com Gemini.
3. Conferir o texto de login Google e solicitação de acesso.
