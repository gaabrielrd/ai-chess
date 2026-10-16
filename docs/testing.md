# Testes

## Filosofia

Testamos o **comportamento observável** da aplicação: o que o usuário vê e faz. Não testamos detalhes internos de implementação. Um bom teste continua passando mesmo que você reorganize o código por dentro, desde que o comportamento continue o mesmo.

## Tipos de teste

- **Unidade**: funções e lógica isoladas (ex.: cálculo, formatação).
- **Componente**: renderização e interação de componentes, com Vitest + React Testing Library.
- **Contrato local**: setup transacional, regras arquiteturais, links da documentação e artefato de build.
- **E2E**: fluxo crítico no Chromium contra o bundle de produção, com
  Playwright, e regressão de workers no servidor Vite de desenvolvimento.
- **Identidade visual**: contrato de estilo (valores computados dos tokens) e
  regressão visual da página `/styleguide`.

## Localização

Os testes ficam dentro da feature, na pasta `tests/`:

```
features/minha-feature/
├── components/
├── model/
├── services/
└── tests/        # os testes desta feature
```

## Comandos

```bash
npm run test          # roda os testes uma vez, com limites de cobertura
npm run test:unit     # roda apenas Vitest, sem cobertura (mais rápido)
npm run test:coverage # roda Vitest aplicando os limites de cobertura
npm run test:setup    # testa setup e regras arquiteturais em projetos temporários
npm run test:e2e      # testa o fluxo crítico em um navegador Chromium real
npm run test:e2e:update # regera as imagens de referência do styleguide
npm run test:watch    # roda em modo contínuo enquanto você edita
```

Antes da primeira execução local do E2E, instale o navegador compatível com a
versão do Playwright:

```bash
npx playwright install chromium
```

O E2E escolhe uma porta efêmera, gera o bundle e serve a aplicação localmente.

## Identidade visual

`e2e/styleguide.spec.ts` verifica tema escuro, cores computadas dos componentes,
mensagem de erro e modalidade de diálogo, incluindo foco contido, Esc e retorno
ao botão de origem. O teste de fonte não depende mais de TheMix ou Archivo.

`e2e/design.spec.ts` verifica a partida em 1280 × 720, 1366 × 768 e 1440 × 900:
tabuleiro quadrado e dominante, sem rolagem vertical, controles visíveis,
histórico e navegação nas bordas. As referências visuais são novas, por plataforma,
para a partida e `/styleguide`, e não reutilizam a identidade anterior. Gere
com `npm run test:e2e:update`, inspecione as imagens antes de aceitá-las e mantenha
os testes de geometria independentemente das capturas.

Os testes de `shared/ui` cobrem associação de erros aos campos e cancelamento de
diálogo. jsdom recebe somente uma implementação mínima de showModal/close;
modalidade e foco são verificados no Chromium real. O modo local continua testado
sem rede externa, incluindo promoção, retomada, negociação e concorrência.

## Cobertura

`npm run test` aplica limites mínimos definidos em `vitest.config.ts`: 85% de instruções e linhas, 75% de ramos e 90% de funções. Uma queda abaixo disso falha o `validate` e o CI.

Os limites existem para impedir regressão, não para virar meta. Não escreva teste de caso impossível só para subir o número — se um trecho é difícil de cobrir, normalmente ele está pedindo para ser simplificado. O relatório HTML fica em `coverage/` após rodar `npm run test:coverage`.

## Exemplo curto

```tsx
import { render, screen } from '../../../test/render';
import { Saudacao } from '../components/Saudacao';

test('mostra o nome informado', () => {
  render(<Saudacao nome="Ana" />);
  expect(screen.getByText('Olá, Ana')).toBeInTheDocument();
});
```

### Injeção de Dependências em Testes

Para componentes que dependem de estado global, providers de roteamento, ou clientes de API, o ambiente de testes deve fornecer instâncias ou mocks desses contextos (Dependency Injection via Context).

- Em vez de importar o `render` do `@testing-library/react` em cada arquivo, centralizamos essa configuração em um utilitário próprio, como um `renderWithProviders`.
- No nosso template, a importação customizada de `../../../test/render` (mostrada acima) se encarrega de envelopar o componente com todos os Providers necessários, garantindo que a árvore de componentes em teste tenha o mesmo contexto que a aplicação real.

O foco é no que aparece na tela, não em como o componente foi escrito por dentro.

### O que já vem testado

A composição da aplicação tem smoke test em `src/app/tests/`: a rota raiz monta com layout e página inicial, um endereço desconhecido cai na tela de "não encontrada" sem derrubar o layout, e uma rota que lança erro é substituída pelo `errorElement`. Se você mexer em rotas ou no layout, esses testes são a primeira rede.

O setup também é comportamento público do template. Seus testes executam dry-run, personalização, repetição idempotente e rollback em pastas temporárias. A persistência testa migração, backup de dados inválidos, conflitos de revisão e sincronização entre abas. O smoke test serve `dist/` em uma porta efêmera e acessa o HTML e seus assets como um navegador faria.

O smoke E2E complementa essas redes executando o React no Chromium: adiciona e
remove uma nota usando nomes acessíveis e confirma a rota de fallback. Ele fica
em um gate separado de `npm run validate` para que a validação local não baixe
binários de navegador implicitamente.

## O que NÃO testar

- Estado interno ou nomes de variáveis do componente.
- Detalhes de implementação de bibliotecas de terceiros.
- Estilos puramente visuais sem impacto no comportamento.
- Casos impossíveis só para "aumentar cobertura".

## Investigar falhas

1. Leia a mensagem de erro: ela costuma indicar o que era esperado e o que aconteceu.
2. Rode em modo contínuo (`npm run test:watch`) e ajuste até passar.
3. Se um teste falha após uma mudança de comportamento intencional, atualize o teste para o novo comportamento esperado.
4. Se a falha for inesperada, corrija o código, não o teste.

## Ambiente IA local

Os testes de configuração cobrem debug somente em desenvolvimento ai-local,
configuração parcial e flags inválidas. Os testes de App Check simulam o SDK e
verificam opt-in, inicialização única, provider e recusa de debug fora de
localhost. Os testes do diagnóstico verificam campos, projeto e toolchain sem
rede. Esses testes não comprovam atestação real, login, aprovação ou inferência.
`npm run ai:check` retorna pendências enquanto a configuração do console não for
fornecida; não integra o validate, pois este continua independente de credenciais.

## Regras Firestore

Execute também `npm run test:rules` ao alterar regras ou a configuração Firebase.
Requer Firebase CLI e Java 21 disponíveis no PATH; não exige login. No macOS com
OpenJDK 21 do Homebrew, use `PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH" npm run test:rules`.
A primeira execução da CLI pode baixar o emulador. O teste usa somente o projeto
fictício `demo-ai-chess`, database `ai-chess` e loopback na porta 8085.

`scripts/firebase/firestore.rules.test.mjs` exercita a autorização real do emulador
por REST, com identidades simuladas: membro próprio, aprovação ausente ou inválida,
autoaprovação negada, jogos próprios, isolamento entre contas, consultas sem filtro,
revogação e escritas negadas. Não adiciona dependências. O teste recusa execução
sem o endereço local exato do emulador e não usa credenciais reais.

Esse gate é separado de `validate`, como o E2E, para evitar download de binários
implicitamente. Não comprova App Check, índices remotos ou regras publicadas.

O mesmo gate executa `scripts/firebase/seed.test.mjs`: chama o CLI administrativo
real no emulador, comprova criação de membro, aprovação, repetição idempotente e
preservação dos demais campos. `scripts/seed.test.mjs`, incluído em `test:setup`,
cobre argumentos, normalização, rejeição de e-mails inválidos, ajuda sem conexão,
recusa de emulador externo e falhas sem exposição de credenciais.

## Backend de IA

`npm run test:backend` executa os testes Node de functions/tests e integra o
validate. Cobre autorização, revogação durante a geração, corpo fixo, legalidade,
JSON inválido e falhas sem retry/fallback. Dependências de Auth, aprovação e
geração são injetadas; esses testes não consultam o projeto real nem comprovam
validação criptográfica dos tokens pela plataforma.

Os testes de ai-player cobrem catálogo sem inferência no boot, carregamento,
sucesso, erro recuperável e validação da resposta. Os de access verificam sessão compartilhada, menu da conta, criação em modal
e remoção da biblioteca na revogação, sem painel de testes. O teste real depende de secret e publicação da função;
o fluxo está em [ambiente local](ai-local.md).

## Partidas conectadas

functions/tests/games.test.mjs cobre criação idempotente, turnos, revisões,
três tentativas, respostas inválidas, reserva concorrente, expiração, resposta
atrasada após desistência, empates e regras clássicas. O gate test:rules inclui
scripts/firebase/games.test.mjs, que usa transações reais no emulador para
verificar isolamento, revogação e concorrência sem chamar Gemini.

Os testes de games cobrem criação sem confirmação otimista, retry com o mesmo
identificador, observação/cache/erro, histórico inválido, jogada humana provisória e confirmação, retomada
após expiração, recuperação explícita e ações de encerramento/empate. SDKs e
serviços são simulados nos testes React. Uma partida real com a função publicada
continua sendo validação separada, sem confundir esses testes com acesso real.

## Motor local

Os testes de `ai-player` verificam jogadas legais nas duas cores e três níveis,
mates em um, promoção, fuga de xeque, captura refutada, posições encerradas,
cancelamento e prazo da busca. Os de `games` cobrem migração do catálogo v1,
nível inválido, origem `engine`, seleção/persistência/retomada e descarte de busca
cancelada. O E2E confirma os três níveis, retomada, funcionamento sem rede e
concorrência entre abas. Não estabelece Elo ou força de jogo certificada.

A barra de avaliação tem testes de perspectiva independente do turno, vantagem
material, equilíbrio, mate, empate, orientação, carregamento, erro e descarte de
resposta antiga. Chromium verifica retomada da pontuação, orientação com pretas
e altura/alinhamento da barra nas três resoluções, sem retirar espaço do histórico.

Os testes de sincronização conectada simulam listener atrasado, resposta HTTP
perdida, lance recusado, gravação pendente, cache com revisão antiga, consulta
periódica da resposta da IA e retorno à janela. A confirmação libera a espera
antes de a chamada HTTP terminar; nenhuma consulta gera outra jogada humana.

## Catálogo e escolha de IA

Os testes de modelos com gerador simulado percorrem os 13 pares documentados,
verificam paridade frontend/backend, nível incompatível, evidência inválida,
catálogo sem inferência, envio exato de thinkingLevel e ausência de fallback.
Não comprovam acesso real a esses pares. Os testes de jogo cobrem bloqueio de par
não validado, revisão de configuração, concorrência e troca durante geração sem
perder a escolha nova ou os metadados históricos.

AiCatalog.test.tsx cobre pares validados para criação, catálogo indisponível
e recuperação. A tela de jogo testa mudança durante geração
e retomada de histórico com modelos diferentes. O gate test:rules executa também
scripts/firebase/models.test.mjs: evidências concorrentes preservadas, isolamento
por membro e revogação durante abertura legal, sem chamar o provedor real.

Os testes de RemoteGamePage verificam a barra real com as duas cores, atualização
da posição recebida, resultado de empate e remoção após acesso negado. A avaliação
não gera comandos extras para o backend; Firebase é simulado nesses testes.

## Bibliotecas e conta no header

AccessProvider testa ativação sob demanda, assinatura única e descarte após
unmount. A página cobre login, perfil/foto/fallback, menu por teclado, saída,
erros, revogação e criação em modal sem fechamento durante salvamento. A jornada
local cobre abertura/cancelamento, preservação dos jogos, falhas, exclusão e bloqueio
durante criação. Chromium cobre o picker personalizado acima do Dialog, Esc,
retorno de foco, modo offline e geometria do tabuleiro.

seed-models testa confirmação explícita, 13 pares, leitura após gravação e limpeza.
O emulador cobre catálogo global para outro membro aprovado e negação após revogar,
sem consultar Gemini ou o projeto real.

Os testes de serviço incluem dados da identidade sem confundir perfil com
aprovação. O catálogo global é testado também com versão/estrutura inválida,
sem liberar pares adicionais. Referências visuais atualizadas são inspecionadas
antes de aceitação; nenhuma chamada real de modelo é feita nesses testes.

## Experiência da partida Gemini

RemoteGamePage.test.tsx preserva os cenários de reconciliação e cobre criação e
cancelamento dos modais, bloqueio durante envio, falhas recuperáveis, rascunho de
configuração, justificativa por foco/hover/clique/Esc e oferta pendente reabrível.
Apenas showPopover/hidePopover são simulados no jsdom.

O build E2E usa vite.e2e.config.ts, incluindo e2e/fixtures/game.html com serviço
injetado. O build normal não inclui essa entrada. game-experience.spec.ts verifica
foco real, teclado, top layer da tooltip, metadados, encerramento do SVG após
resposta e movimento reduzido, sem autenticação ou inferência reais.

## Solicitações e painel administrativo

Os testes de access/admin cobrem envio explícito, espera, erro e recuperação,
decisão acompanhada pelo solicitante, limpeza após revogação, respostas antigas,
filtro, paginação, confirmação e bloqueio de submissão duplicada. Serviços validam
respostas externas e não tratam snapshots em cache como confirmação administrativa.

functions/tests/accessRequests.test.mjs cobre identidade, App Check, argumentos
forjados, role independente da aprovação, idempotência, estados, conflitos,
privacidade e paginação. scripts/firebase/accessRequests.test.mjs executa transações
reais no emulador: criação concorrente, decisões opostas, aprovação atômica,
preservação de campos, revogação após identidade e cursor com datas iguais.
O teste de regras também recusa leitura alheia, UID diferente, listagem e escritas
diretas, inclusive por admin. Usa somente demo-ai-chess e database ai-chess.

e2e/access-admin.spec.ts exercita solicitação, aprovação/rejeição, teclado,
modalidade, foco e perda de role no Chromium com serviços injetados. A fixture
é incluída somente por vite.e2e.config.ts no build do Playwright;
o build E2E ignora arquivos .env locais com envDir: false;
`npm run build` não publica essa entrada. Ela valida a interface, não autenticação
real ou implantação. App Check e o projeto real exigem validação separada.

## Controle de tempo

`games/tests/timeControl.test.ts` cobre presets, incremento, troca de turno,
limite exato de expiração, empate/desistência, mate anterior ao prazo e validação
de relógios. A persistência cobre migração v1/v2 para v3, conferência de prazo
sob lock, reconciliação concorrente e falhas de escrita sem confirmar sucesso.
Os testes de componentes cobrem seleção padrão, reinício do formulário,
promoção sem pausa e resultado remoto somente após confirmação do servidor.

`functions/tests/games.test.mjs` compara os catálogos e cálculos frontend/backend,
recusa saldos e controles forjados, impede mudar o preset, valida incremento único
e expiração durante geração, retries e respostas tardias da IA.

`e2e/time-control.spec.ts` usa o relógio controlado do Playwright para verificar
expiração enquanto um diálogo está aberto, fechar e retomar em outra aba sem
recuperar tempo, e a geometria com relógios nas três resoluções. Não espera
minutos reais nem consulta serviços externos. A suíte completa preserva os testes
anteriores de layout, promoção, isolamento local e concorrência.

## Home pública

HomePage.test.tsx cobre apresentação dos dois modos, destinos, orientação de
acesso e navegação por Enter. e2e/home.spec.ts confirma a home em 1280 × 720,
1366 × 768 e 1440 × 900: opções visíveis sem rolagem, ordem de foco e ausência
de solicitações externas antes da escolha. A captura de 1280 × 720 foi
inspecionada. A verificação Chromium em produção também confere links, conteúdo
e ausência de pageerror/requests externos ao abrir a home.

## Prévias de partidas

`GamePreviewLink.test.tsx` cobre hover/foco, posição após lance, orientação das
pretas, Esc, blur, rolagem externa, resize, passagem do ponteiro para a tooltip,
erros, jogo ausente, histórico inválido e descarte de respostas atrasadas.
Os testes de LocalGamesPage e FirebasePage verificam integração, ausência de
mutações/comandos, consulta remota somente ao abrir com o proprietário atual e
remoção da prévia ao perder acesso. `e2e/game-preview.spec.ts` cobre hover,
teclado, navegação, ausência de alteração no armazenamento e limites da tooltip
nas três resoluções de referência. Não usa Firebase nem serviços externos.

## Personalização visual

`customization/tests/preferencesRepository.test.ts` cobre catálogo, envelope,
leitura/gravação, indisponibilidade, backup de dados inválidos e eventos entre
abas. `Customization.test.tsx` verifica prévias por opção e combinada, rascunho,
aplicar/cancelar/fechar/Esc/restaurar, recuperação de falhas, retomada, alterações
externas, modo local sem inicialização Firebase, menu da conta e peças na promoção
ou capturas. Não há geração de assets em runtime nem acesso a serviços reais.

`e2e/customization.spec.ts` verifica no Chromium as 36 combinações e contraste de
texto de cada tema, foco/modalidade/retorno, movimento reduzido, falha de
persistência, funcionamento offline, sincronização real entre abas e geometria
preservada em 1280 × 720, 1366 × 768 e 1440 × 900. O menu autenticado usa a fixture
administrativa com sessão injetada. As referências visuais incluem partida
personalizada nas três resoluções; capturas do modal são inspecionadas. Os testes
anteriores de layout e styleguide continuam ativos. O verificador de estilo testa
a ausência de declarações obrigatórias nas paletas oferecidas.

## Avaliação progressiva

localEngine testa níveis completos consecutivos, cancelamento, preservação da
posição e término por mate/empate. Os testes anteriores de engineMove preservam
as três dificuldades e seu orçamento. evaluationWorker testa publicação,
suspensão/retomada da mesma busca, início único e erro. progressiveEvaluation
simula Worker para conferir mensagens, visibilidade, término, cancelamento,
respostas antigas e falhas de criação/execução/decodificação.

EvaluationBar cobre progresso crescente, descarte de nível antigo, preservação do
valor, posição nova, resultado e erro. RemoteGamePage usa um worker simulado com
a análise curta real na fronteira de navegador do jsdom; os testes Chromium usam
o bundle do worker real. e2e/progressive-evaluation.spec.ts verifica profundidades
acima de dois sem gravar movimentos, suspensão/retomada, continuidade do elemento,
encerramento e reinício no modo Gemini. A simulação de visibilitychange é explícita
porque abas automatizadas não garantem a mesma política de ocultação do navegador.
A suíte anterior mantém continuidade, redução de movimento e geometria.

## Workers no servidor de desenvolvimento

`npm run test:e2e` inicia dois servidores em portas locais efêmeras: build/preview
para o projeto chromium e Vite real para chromium-dev. Somente
`e2e/worker-development.spec.ts` executa em chromium-dev; os demais testes e as
referências visuais continuam no projeto de produção. Ambos usam a configuração
e2e sem ler arquivos .env locais, sem autenticação ou chamadas de IA reais.

Os dois casos de desenvolvimento exercitam o worker real no modo local e na
fixture Gemini: primeira avaliação, profundidade acima de dois, nova posição,
ausência de erros e de recursos UI/CSS/@vite/client no worker. A regressão original
era document is not defined em @vite/client, causada pelo import do index visual
de chess. O build de produção não demonstrava funcionamento em desenvolvimento.

`check-architecture.test.mjs` aceita a entrada pública específica chess/worker e
recusa seus internos, outras entradas worker não autorizadas e dependência de
shared em domínio. A entrada reexporta o domínio existente, sem duplicar lógica.

## Profundidade visível da avaliação

EvaluationBar.test.tsx verifica Prof. N atualizando com os níveis completos,
Prof. … ao iniciar outra posição, Prof. — em falha sem resultado, último nível
mantido após falha parcial e remoção no encerramento. A linha usa o mesmo estado
da avaliação, sem nova busca. Os E2E de progressão e desenvolvimento verificam
visibilidade sem hover; design.spec.ts confirma que fica abaixo da barra e no
viewport nas três resoluções, preservando tamanho, posição e ausência de rolagem.

## Equivalência da partida local

LocalGamesPage cobre o mesmo fluxo de oferta em modal do Gemini: cancelamento
sem gravação, oferta recebida que fecha e reabre, envio bloqueado contra duplicação
e erro de armazenamento recuperável no próprio modal. Também verifica status de
processamento separado do salvamento e exclusão pelo painel com retorno à biblioteca.
Os E2E locais exercitam oferta enviada/recebida, Esc e retorno de foco, status nas
faixas do tabuleiro, exclusão e layout nas três resoluções de computador.

## Arrastar para mover

ChessBoard.drag.test.tsx cobre limiar entre clique e arraste, um único envio,
destinos inválidos, limites externos, origem, Esc, perda de foco, aba oculta,
cancelamento/captura do ponteiro, mudança de posição/orientação/bloqueio,
peça adversária, botão secundário, pretas, promoção, captura, en passant e roque.
A captura de ponteiros no jsdom é simulada; Chromium verifica o gesto real.
A peça flutuante também é verificada nos três conjuntos. O teste de avaliação
em RemoteGamePage aguarda até 3 s: o analisador curto já admite 1,2 s, acima da
espera padrão de 1 s da Testing Library. As asserções permanecem iguais.

`e2e/drag-to-move.spec.ts` usa mouse down/move/up em partidas locais nas duas
orientações, retomada, cliques e teclado após cancelamento, promoção com Esc e
retorno de foco, captura, en passant e roque. A fixture Gemini aplica movimentos
legais pelo serviço injetado e comprova um único lance e fila durante a espera.
Os testes não acessam Firebase nem Gemini reais. A suíte de design preserva as
três resoluções contratadas e as referências visuais existentes.

## Pré-movimentos

premove.test.ts verifica projeção sem mutação da posição, geometria, identidade,
en passant, roque e promoção. ChessBoard.test.tsx cobre sequência da mesma peça
por clique/teclado, seleção cancelada e promoção antecipada sem emitir jogada.
usePremoves.test.tsx cobre ordem por turnos, recaptura, fuga do rei, posição
confirmada, duplicação, Esc, diálogo, visibilidade, oferta, erro e divergência.
Os testes das páginas cobrem gravação local e confirmação remota com cache,
listener repetido e HTTP pendente.

e2e/premoves.spec.ts verifica fila Gemini nas três resoluções, consumo por turno,
Esc dentro do modal com retorno de foco e fila local por teclado sem serviços
externos. Fixtures simulam somente transporte; o board e regras são reais.

A integração com arraste cobre fila nas duas orientações, recaptura sobre peça
própria, promoção antecipada e cancelamento do gesto quando a fila muda.
O Chromium exercita arrastes sucessivos a partir da peça projetada e consumo por
turno no Gemini, além de Esc durante arraste local limpando gesto e fila sem gravar.

## Suporte mobile

`e2e/mobile.spec.ts` ativa isMobile/hasTouch no Chromium e verifica 360 × 800,
390 × 844, 430 × 932, 768 × 1024 e 844 × 390. Cobre ausência de overflow
horizontal, board quadrado e avaliação alinhada, profundidade sem sobrepor
relógio, criação/retomada local, confirmação cancelada, promoção, personalização,
justificativa e fila Gemini com as duas orientações, biblioteca conectada e
administração por toque. A fixture de acesso tem viewport igual ao produto e
um cenário de biblioteca com serviço injetado. Nenhuma chamada real de IA.

Um gesto CDP de touchStart/move/end verifica rolagem nativa iniciada no board
sem arrastar peças. A redução simulada da visualViewport verifica posição e
altura do Dialog; os testes de UI cobrem listeners, atualização e limpeza.
Isso não representa teclado virtual real. ChessBoard.drag testa que ponteiros
touch não iniciam arraste e que a seleção continua produzindo uma única intenção.

A suíte desktop e suas imagens continuam obrigatórias. Emulação não comprova
login Google/App Check, descarte de abas, bloqueio de tela ou teclado virtual
em aparelhos. Validar manualmente Android/Chrome e iPhone/Safari antes de
certificar esses ambientes, registrando navegador, versão e resultado real.
