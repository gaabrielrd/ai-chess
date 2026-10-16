# Modo local jogável do AI Chess

- **Data**: 2026-10-16
- **Branch**: `work`
- **Plano de origem**: [desenvolvimento completo](../tasks/desenvolvimento-ai-chess.md), autorizado na conversa

## Objetivo

Permitir jogar e testar xadrez no computador sem autenticação, Firebase, credenciais ou modelo conectado, antes de integrar os serviços remotos.

## Funcionalidades entregues

- Lista de jogos locais ordenada pelo último movimento, criação com brancas, pretas ou aleatório, retomada por rota e exclusão confirmada.
- Tabuleiro com cliques, teclado, destaque legal, orientação pela cor e escolha explícita da promoção.
- Oponente que sorteia movimentos legais, com identificação de simulação no painel.
- Regras clássicas com roque, en passant, mate, afogamento, material insuficiente, empates por repetição/contagem e reivindicação com lance declarado.
- Propostas de empate em ambos os sentidos, desistência confirmada e consulta de jogos encerrados.
- Persistência local versionada com revisão e Web Locks, atualização entre abas e preservação de dados inválidos.
- Falhas de leitura/gravação em português e bloqueio de ações até recuperação.
- Página inicial do produto e referência visual preservada em `/styleguide`.

## Critérios de aceite

- [x] Jogar sem credenciais ou chamadas externas.
- [x] O computador só produz movimentos legais e a fonte aleatória é controlável nos testes.
- [x] Retomar posição e histórico após recarregar sem duplicar a resposta do computador.
- [x] Verificar promoção sem rede, teclado, desistência, exclusão e negociação de empate.
- [x] Não sobrescrever revisões antigas ou apagar dados corrompidos silenciosamente.
- [x] Preservar os controles de qualidade e limites de cobertura do template.

## Arquivos alterados

| Área                                            | Mudança                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------ |
| `src/features/chess/`                           | Domínio, tabuleiro e testes                                              |
| `src/features/ai-player/`                       | Serviço aleatório e testes                                               |
| `src/features/games/`                           | Partida local, repositório, fluxo, tela e testes                         |
| `src/app/`, `src/features/home/`, `index.html`  | Rotas, layout e entrada do produto                                       |
| `package.json`, `package-lock.json`             | chess.js 1.4.0 com integridade no lockfile                               |
| `e2e/app.spec.ts`                               | Jornada local, teclado, abas e promoção offline                          |
| `eslint.config.js`                              | Ignorar relatórios gerados, evitando corrida de varredura com Playwright |
| README, AGENTS, arquitetura, ADR 0016 e backlog | Instruções, decisões e progresso                                         |

## Testes

| Arquivo                   | Cobertura de comportamento                                                             |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `position.test.ts`        | Movimentos especiais e distinção entre reivindicação e empate automático               |
| `ChessBoard.test.tsx`     | Seleção, teclado, bloqueio de turno e promoção                                         |
| `randomPlayer.test.ts`    | Sorteio legal, fonte inválida e decisões de empate                                     |
| `localGame.test.ts`       | Turnos, imutabilidade, desistência e negociação/reivindicação                          |
| `localRepository.test.ts` | Retomada, ordenação, revisão antiga, corrupção, quota, permissão e Web Locks           |
| `LocalGamesPage.test.tsx` | Jornada, falhas, atualizações externas e controles de encerramento                     |
| `e2e/app.spec.ts`         | Fluxo real Chromium sem serviços externos, retomada, teclado, abas e promoção sem rede |

Saída real da validação:

```text
Test Files  11 passed (11)
Tests  72 passed (72)
Statements   : 96.46%
Branches     : 93.73%
Functions    : 98.54%
Lines        : 96.94%
# tests 47
# pass 47
# fail 0
Smoke test do bundle OK.
```

Saída real do E2E:

```text
Running 6 tests using 1 worker
1 skipped
5 passed (17.7s)
```

## Validações executadas

- `npm run validate`: código de saída 0, com Node 22.23.3 e npm 10.6.0.
- Arquitetura, documentação, formatação, lint, tipos, cobertura, testes de setup, build e smoke HTTP passaram.
- `npm run check:styleguide -- --strict`: passou.
- E2E executado com `npm run test:e2e -- --config=/workspace/.cloud-ai-chess/playwright.config.ts`, usando Chromium 154 instalado. A versão de navegador gerenciada pelo Playwright continua sem download por restrição de rede.
- Um E2E visual foi pulado por ausência de baseline Linux; não foi criada imagem de referência para ocultar essa condição.
- Revisão visual encontrou e corrigiu sobreposição da promoção em janela menor; o E2E de promoção passou após a correção.
- Nenhum teste foi desabilitado, nenhum limite de cobertura foi reduzido. Não houve execução de CI ou publicação.

## Fora do escopo desta entrega

Login real, jogos Firebase, catálogo/modelos e raciocínio reais, chamadas e tentativas de IA, emuladores Firebase e publicação. A demonstração de notas permanece no código e nos testes da base, sem ocupar a página inicial.

## Limitações e bloqueio da continuação

O modo local depende de armazenamento permitido e Web Locks em Chromium atualizado; sem esse suporte, recusa gravações. A escolha aleatória não oferece análise estratégica. Empates locais usam chance de oferta de 10% por turno do computador e de aceitação de 50%.

A integração remota está bloqueada pela ausência de configuração pública do app Web Firebase: não há configuração no checkout ou variáveis Firebase injetadas no ambiente. Foi solicitada ao usuário a identificação/configuração pública do app, sem pedir segredos. Não foram criadas credenciais ou reutilizadas identidades de outros projetos.

Os três identificadores de modelos e os níveis de raciocínio ainda precisam de verificação oficial; a consulta anterior ao domínio oficial retornou HTTP 403. Também é preciso comprovar autorização de chamadas de IA para membros aprovados: regras de armazenamento não bastam. Não houve ampliação de permissões de rede ou substituição silenciosa do SDK/provedor.

## Como verificar manualmente

1. Usar Node 22 e npm 10.6.0; executar `npm ci` e `npm run dev`.
2. Selecionar **Jogar localmente**, escolher a cor e começar.
3. Selecionar peça e destino legal; conferir resposta aleatória e histórico no painel direito.
4. Recarregar e conferir a posição preservada; abrir a mesma rota em outra aba para acompanhar alterações.
5. Oferecer empate ou desistir; voltar à lista e excluir com confirmação.

## Continuação em 2026-10-16

Após este incremento o usuário forneceu a configuração pública e autorizou Node 24.
O bloqueio deixou de ser identificação do projeto e passou a ser acesso de rede
aos serviços. A preparação do acesso e a validação atual estão na
[entrega Firebase/Node 24](2026-10-16-firebase-node24.md). Os resultados acima
continuam sendo a evidência histórica do modo local no commit original.
