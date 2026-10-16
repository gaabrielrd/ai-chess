# Partidas privadas com Gemini e Firebase

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [partidas IA Firebase](../tasks/partidas-ia-firebase.md),
  autorizado pelo usuário após teste real de abertura.

## Objetivo

Integrar criação, jogo e retomada privados contra Gemini 3.5 Flash-Lite, com
validação no backend e persistência sem duplicar movimentos.

## Funcionalidades entregues

- Criação com brancas, pretas ou aleatório e abertura da partida após confirmação.
- Lista com links para retomar ou consultar jogos próprios.
- Tabuleiro existente, promoção, teclado e painel compacto, preservando layout.
- Movimentos confirmados no servidor, histórico com modelo, raciocínio padrão e
  explicação curta por lance da IA.
- Até três tentativas por ciclo, falha explícita e Tentar novamente.
- Retomada por observação Firestore e reserva temporária do turno da IA.
- Desistência, exclusão com confirmação, ofertas/respostas e reivindicação de empate.
- Cliente continua sem permissão de escrita direta; comandos passam pela função
  aiChessGame com autenticação, App Check, aprovação e propriedade verificadas.

## Critérios de aceite

- [x] Cor escolhida ou sorteada; IA começa quando humano tem pretas.
- [x] Servidor rejeita jogada ilegal, fora de turno e revisão antiga.
- [x] Transações e identificadores idempotentes impedem duplicação.
- [x] Respostas antigas após expiração, desistência ou exclusão não salvam.
- [x] Revogação de aprovação impede persistir a resposta do modelo.
- [x] Falha preserva posição confirmada e permite recuperar sem fallback local.
- [x] Encerramento e empate são validados no backend.
- [x] Modo local e interface anterior permanecem válidos.

## Arquivos alterados

| Grupo                                                             | Mudança                                                    |
| ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `functions/src/access.mjs`, `gameStore.mjs`                       | Identidade e acesso transacional privado                   |
| `functions/src/gameRules.mjs`, `games.mjs`                        | Regras e orquestração com revisão/reserva                  |
| `functions/src/gemini.mjs`, `index.mjs`, `probe.mjs`              | Gerador reutilizado e callable de jogo                     |
| `src/features/games`                                              | Serviço, leitura validada, criação, hook e tela de partida |
| `src/features/access`, `src/app/routes`                           | Lista e rota privada /firebase/:gameId                     |
| `functions/tests`, `scripts/firebase`, `src/features/games/tests` | Testes de autorização, concorrência e UI                   |
| `scripts/check-ai-environment.mjs`                                | Diagnóstico cita a nova função                             |
| `AGENTS.md`, `README.md`, `docs/`                                 | Contratos, publicação, testes e ADR 0019                   |

Não foram adicionadas dependências nem alteradas as regras Firestore de escrita.

## Testes

Saída real do validate:

```text
Test Files  23 passed (23)
     Tests  120 passed (120)
Statements   : 95.72% ( 829/866 )
Branches     : 94.66% ( 852/900 )
Functions    : 94.55% ( 243/257 )
Lines        : 96.27% ( 749/778 )
ℹ tests 57
ℹ pass 57
ℹ tests 17
ℹ pass 17
Smoke test do bundle OK.
```

O teste de transações reais comprovou isolamento entre contas, recusa após
revogação, criação/movimento idempotentes e duas chamadas concorrentes com uma
única execução do gerador. O gerador foi simulado, sem chamada real ao Gemini.

```text
ℹ tests 14
ℹ pass 14
ℹ fail 0
✔ Script exited successfully (code 0)
11 passed (15.8s)
```

## Validações executadas

| Comando                          | Resultado                      |
| -------------------------------- | ------------------------------ |
| `npm run validate`               | Verde                          |
| `npm run test:rules` com Java 21 | 14 testes no emulador passaram |
| `npm run test:e2e`               | 11 testes Chromium passaram    |
| `git diff --check`               | Sem erros                      |

## Fora do escopo

Outros modelos, seletor de raciocínio, publicação automática, alterações IAM e
partida real nesta sessão. O secret existente é reutilizado.

## Limitações e pendências conhecidas

- Publicar aiChessGame e validar uma partida real com a conta aprovada.
- Conta do runtime precisa escrever jogos exclusivamente na database ai-chess.
- Reserva abandonada só libera nova geração após 270 segundos. Não há promessa
  de execução contínua enquanto o navegador está fechado.
- Histórico usa documento Firestore; limites de tamanho do provedor geram falha
  explícita, sem truncamento silencioso.
- Testes de lógica/contexto não comprovam a verificação criptográfica da plataforma.
- CI remoto não executado. Build mantém aviso de chunk Firebase maior que 500 kB;
  composição CSS também emite aviso do PostCSS sobre opção from, sem assets externos.
- Exclusões preexistentes em skills/frontend-skill foram preservadas fora da entrega.

## Como verificar manualmente

1. Publique aiChessGame conforme [o guia local](../ai-local.md).
2. Em /firebase, crie uma partida com cada cor e confirme que brancas começam.
3. Jogue, observe a explicação, saia e retome; confira posição e histórico.
4. Abra em duas abas para conferir atualização e ausência de lances duplicados.
5. Teste desistência/exclusão, empate e revogação administrativa da aprovação.
