# Correção da avaliação indisponível em desenvolvimento

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: diagnóstico e correção apresentados na conversa após o relato do usuário

## Objetivo

Restaurar a avaliação progressiva nos modos local e Gemini ao executar o site
com Vite de desenvolvimento, incluindo regressão nesse ambiente.

## Diagnóstico e funcionalidades entregues

O erro foi reproduzido no Chromium contra `npm run dev`. O motor importava replay
pelo index principal de chess, que também exporta UI/CSS. No desenvolvimento,
essa cadeia carregava @vite/client no worker e falhava por ausência de document.
Os testes anteriores usavam build/preview, onde tree shaking eliminava a cadeia.

- **Entrada pública pura** — `chess/worker/index.ts` reexporta replay e tipos do
  mesmo domínio, sem duplicação ou import interno entre features. localEngine
  passa a consumir essa entrada; algoritmo e ciclo de vida do worker permanecem.
- **Fronteira estrita** — o verificador permite somente essa entrada adicional;
  internos, entradas worker de outras features e domínio dentro de shared
  continuam recusados.
- **Regressão em desenvolvimento** — a suíte E2E agora inicia Vite real para o
  projeto chromium-dev, além de manter build/preview para o projeto chromium.
  Os dois casos novos exercitam os modos local/Gemini, profundidade acima de dois,
  nova posição, ausência de erros e de módulos UI/CSS/HMR no worker.

## Critérios de aceite

- [x] Falha relatada reproduzida e causa identificada.
- [x] Avaliação funciona e aprofunda no Vite de desenvolvimento nos dois modos.
- [x] Mudança de posição continua criando análise válida.
- [x] Entrada do worker permanece independente de DOM, CSS e HMR.
- [x] Fronteiras das features continuam verificadas, com exceção pública específica.
- [x] Validação local completa e suíte Chromium de produção/desenvolvimento verdes.

## Arquivos alterados

| Arquivo                                                             | Mudança                                            |
| ------------------------------------------------------------------- | -------------------------------------------------- |
| `src/features/chess/worker/index.ts`                                | Entrada pública pura para worker                   |
| `src/features/ai-player/services/localEngine.ts`                    | Import de replay pela entrada pura                 |
| `scripts/check-architecture.mjs`                                    | Permissão específica da entrada pública            |
| `scripts/check-architecture.test.mjs`                               | Aceitação da entrada e recusa de acessos indevidos |
| `playwright.config.ts`                                              | Projeto chromium-dev e servidor Vite isolado       |
| `e2e/worker-development.spec.ts`                                    | Regressão real do worker em desenvolvimento        |
| `AGENTS.md`, `README.md`, `docs/architecture.md`, `docs/testing.md` | Fronteiras, uso e validação nos dois ambientes     |
| `docs/decisions/0026-entrada-publica-chess-worker.md`               | Decisão e motivo da entrada adicional              |

## Testes

A reprodução antes da correção produziu:

```text
CONSOLE WORKER ERROR: Uncaught ReferenceError: document is not defined http://127.0.0.1:5196/@vite/client 1205
EVALUATION Avaliação indisponível
```

No mesmo servidor, após a correção:

```text
EVALUATION Posição equilibrada; avaliação 0.0 peões na perspectiva das brancas; profundidade 4 meios-lances; aprofundando análise
```

`check-architecture.test.mjs` passou em 10 casos, incluindo import pela entrada
pública pura e bloqueio de seus internos. Os testes novos de desenvolvimento
usam worker real. Na fixture Gemini, somente o transporte/autorização são
injetados: não houve chamada real de modelo ou autenticação.

## Validações executadas

| Comando            | Resultado                                     |
| ------------------ | --------------------------------------------- |
| `npm run validate` | Verde com Node 24.18.0 e npm 10.6.0           |
| `npm run test:e2e` | 53 testes passaram nos dois projetos Chromium |
| `git diff --check` | Sem erros                                     |

Saída real da validação:

```text
 Test Files  38 passed (38)
      Tests  272 passed (272)
All files          |   95.62 |    93.66 |    95.4 |   96.49 |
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
53 passed (50.4s)
```

As referências visuais anteriores permaneceram ativas, sem atualização de imagens.

## Fora do escopo

Mudanças do algoritmo, dificuldade, persistência, regras de xadrez, autorização,
backend, dependências e deploy.

## Limitações e pendências conhecidas

A página que já exibiu erro deve ser recarregada para iniciar o worker corrigido.
Os testes Gemini simulam transporte; não comprovam inferência ou autenticação real.
Validações registradas são locais, sem CI/PR ou publicação. A suíte usa duas portas
locais efêmeras e mantém os avisos anteriores de PostCSS/Vite/tamanho de chunks.

## Como verificar manualmente

1. Execute `npm run dev` ou `npm run dev:ai` e recarregue a página.
2. Abra uma partida e passe o ponteiro sobre a barra: a avaliação deve aparecer
   com profundidade crescente, sem Avaliação indisponível.
3. Faça um lance: a avaliação deve ser atualizada para a nova posição. Em posição
   equilibrada, a pontuação pode continuar próxima de zero mesmo com a análise ativa.
