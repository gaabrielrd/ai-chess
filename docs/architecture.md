# Arquitetura

Este documento descreve como o código do `web-project-template` é organizado e as regras que mantêm o projeto simples e sustentável.

## Princípios

- Organização por funcionalidades (features), não por camadas técnicas.
- Cada parte tem uma responsabilidade clara.
- Simplicidade primeiro: só adicione abstração quando houver necessidade real.
- Regra de negócio fica nas features; a base (`app` e `shared`) permanece neutra.

## Documentos de produto e arquitetura

Ao iniciar um aplicativo a partir do template, use a skill `plan-app` para conduzir a descoberta antes de implementar. Ela cria `docs/prd.md` com o problema, os usuários, o escopo, o não escopo, os requisitos e os critérios de aceite aprovados.

Este arquivo continua sendo a fonte das decisões técnicas. A `plan-app` deve preservar as regras do template e acrescentar uma seção `Decisões do produto` com o limite do sistema, o mapa de features, o fluxo de dados, a persistência, as integrações e os trade-offs definidos para o aplicativo. O PRD explica **o que e por que** construir; a arquitetura explica **como o sistema será organizado**.

## Árvore de pastas

```
src/
├── app/          # composição geral: providers, rotas, layout — sem regra de negócio
│   ├── components/  # telas de erro e não encontrado usadas pelas rotas
│   ├── routes/      # definição das rotas e o router
│   └── tests/       # smoke test da composição
├── features/     # cada capacidade do produto em sua própria pasta
│   └── notes/    # demonstração canônica; removida por --remove-example
├── shared/       # reutilizável e neutro: config, hooks, lib, types
├── test/         # setup.ts e render.tsx (utilidades de teste)
└── main.tsx      # ponto de entrada da aplicação
```

Uma feature típica:

```
features/minha-feature/
├── components/   # componentes de tela desta feature
├── model/        # tipos e lógica de negócio
├── services/     # acesso a APIs e persistência
├── tests/        # testes desta feature
└── index.ts      # interface pública da feature
```

## Responsabilidades

- **app/**: monta a aplicação. Providers, rotas e layout. Não contém regra de negócio.
- **features/**: cada capacidade do produto (ex.: "cadastro de clientes"). Reúne tudo que aquela funcionalidade precisa.
- **shared/**: peças reutilizáveis e neutras (botões, hooks genéricos, utilitários, estilos, tipos). Não conhece nenhuma feature específica.
- **test/**: configuração e utilitários compartilhados de teste.

## Regras de dependência

1. Cada funcionalidade tem sua própria pasta em `features/`.
2. Uma feature não importa arquivos internos de outra feature.
3. Uma feature expõe sua interface pública pelo `index.ts`.
4. Chamadas HTTP ficam em serviços/clientes, não nos componentes.
5. Acesso a `localStorage` fica em adaptadores/repositórios.
6. Componentes de apresentação não conhecem detalhes de persistência.
7. `shared` é neutro: não depende de nenhuma feature.
8. Não crie abstrações sem necessidade concreta.
9. Sem gerenciador global de estado por padrão.
10. Sem biblioteca de requisições se `fetch` já resolve.
11. Nenhuma credencial no código.
12. Estados de tela explícitos: carregando, vazio, sucesso e erro.
13. Toda mudança de comportamento considera os testes.
14. Toda decisão relevante atualiza a documentação ou gera um ADR.
15. Imports externos usam apenas o `index.ts` da feature; a exceção específica
    `chess/worker/index.ts` expõe regras/tipos puros para workers, sem UI/CSS.
    `npm run check:architecture` verifica essas fronteiras.
16. `fetch` e armazenamento do navegador só aparecem em `services/`,
    `adapters/` ou `repositories/`, dentro de uma feature ou de `shared`.
17. `import.meta.env` só aparece em `shared/config/env.ts`.

## Acesso a APIs

Todo acesso a APIs passa por `services/`, `adapters/` ou `repositories/` dentro
da feature. Uma infraestrutura neutra e realmente compartilhada pode usar as
mesmas pastas dentro de `shared`. Os componentes chamam essa fronteira; nunca
fazem `fetch` diretamente. Isso concentra o tratamento de erros e facilita
substituir a fonte por dados fake nos testes. Veja [integrations.md](integrations.md).

## Armazenamento

Persistência local (ex.: `localStorage`) fica isolada em `services/`,
`adapters/` ou `repositories/`. Dados lidos na fronteira são validados antes de
entrar no modelo. O exemplo de notas grava um envelope versionado com revisão
monotônica, migra automaticamente o array legado, preserva dados inválidos em
uma chave de backup e rejeita gravações feitas sobre uma revisão antiga. Eventos
de `storage` sincronizam abas abertas. Falhas de leitura, conflito e escrita têm
códigos estáveis e são apresentadas pela interface; uma operação nunca confirma
sucesso antes da persistência terminar.

A orquestração da lista demonstrativa fica em um hook interno da feature. O
componente `NoteList` cuida da composição visual e semântica, enquanto o hook
coordena validação, revisões e sincronização sem expor detalhes pela interface
pública da feature.

Novas versões do formato persistido devem ter migração explícita e teste do formato anterior. Nunca apague silenciosamente dados que não puderem ser interpretados.

## Rotas e falhas

As rotas ficam em `app/routes`, que exporta `routes` (a árvore, montável com `createMemoryRouter` nos testes) e `router` (o router de produção). Importe sempre de `react-router`.

A rota raiz registra um `errorElement`, então um erro de renderização no layout ou em qualquer rota filha vira uma tela de falha, nunca tela branca. Uma rota curinga (`path: '*'`) atende endereços desconhecidos dentro do layout — mantenha-a como último filho ao acrescentar rotas.

O `<Outlet />` permanece sem ErrorBoundary adicional, para preservar o `errorElement` das rotas.

## Configuração de ambiente

Toda leitura de `import.meta.env` passa por `shared/config/env.ts`. As variáveis são declaradas em `ImportMetaEnv` (`src/vite-env.d.ts`) e validadas no boot: ausência ou formato inválido falha imediatamente, nomeando a variável. Nada que chegue ao browser é secreto.

## Estilo e identidade visual

A interface usa tokens próprios em `src/styles/tokens.css`, reset e tipografia
em `src/styles/global.css` e componentes neutros em `shared/ui`. A página local
`app/components/StyleguidePage.tsx` compõe a referência `/styleguide`. O tema
escuro e compacto substitui o pacote visual anterior; decisão na
[ADR 0016](decisions/0016-interface-escura-local.md).

As features consomem o entrypoint `@/shared/ui`; o kit não conhece xadrez,
Firebase ou persistência. Diálogos usam a modalidade nativa do navegador com
retorno de foco. CSS Modules consomem os tokens locais, ícones são Lucide e fontes
são de sistema. Superfícies de vidro têm alternativa opaca sem backdrop-filter.

`chess/components/Piece.tsx` contém as seis silhuetas SVG locais, coloridas por
tokens. `ChessBoard` continua baseado em botões acessíveis. O painel de `games`
organiza histórico em pares de lances, com rolagem própria e último lance visível.
A composição usa a altura útil da janela para priorizar o tabuleiro, mantendo
regras, persistência, fluxos de acesso e fronteiras das features.

Consulte [styleguide](styleguide.md) para medidas e estados. O verificador de
estilo aplica o novo contrato local; não reduzimos limites de cobertura.

## Estado

O estado é local aos componentes ou às features. Não usamos gerenciador global de estado por padrão. Se, no futuro, a complexidade justificar, a decisão deve ser registrada em um ADR.

## Testes

Os testes ficam colocalizados dentro da feature, na pasta `tests/`. Testam o
comportamento observável da funcionalidade. Os scripts de arquitetura usam a AST
do TypeScript para cobrir imports estáticos, reexports, imports dinâmicos e o uso
de `fetch`, `localStorage` e `import.meta.env` fora das fronteiras permitidas.
Detalhes em [testing.md](testing.md).

## Evolução incremental

O template começa simples de propósito. Adicione estrutura, bibliotecas ou camadas apenas quando um problema real aparecer, e registre a mudança em um ADR (`docs/decisions/`).

## Decisões do produto

Escopo aprovado em 2026-10-16: [PRD do AI Chess](prd.md). Esta seção descreve a arquitetura do produto. O modo local está implementado; Firebase e o adaptador de IA real permanecem planejados. A exceção aos limites originais está registrada na [ADR 0015](decisions/0015-firebase-ai-chess.md).

### Limite e interfaces

SPA React + TypeScript + Vite, em português, para navegador de computador e celular. A composição apresenta entrada com Google, lista privada de partidas, criação e tela de jogo com tabuleiro à esquerda e painel à direita. Chromium é o alvo inicial dos testes E2E. O suporte mobile amplia a primeira versão conforme ADR 0028; PWA e multiplayer humano continuam fora do escopo.

A ampliação aprovada inclui autenticação real, persistência remota e autorização no Firebase. As fronteiras de features, interfaces públicas, configuração centralizada, kit visual e verificações de qualidade do template continuam válidas. A demonstração `notes` não é removida nesta entrega documental.

### Mapa das capacidades

| Feature planejada | Responsabilidade                                                                                   | Interface pública                             |
| ----------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `access`          | Sessão Google, condição de membro aprovado e saída                                                 | Estado de acesso e ações de sessão            |
| `games`           | Lista privada, criação, carregamento, exclusão e persistência das partidas                         | Casos de uso de partidas e respectivos tipos  |
| `chess`           | Posição, legalidade, turno, promoção, condições de término e reivindicações de empate              | Operações de regras e componente de tabuleiro |
| `ai-player`       | Catálogo de modelos, configuração, chamadas, tentativas, explicações e ofertas/respostas de empate | Operações do agente e estados observáveis     |

Esse mapa não cria pastas nem dependências agora. `app/routes` compõe as interfaces públicas e mantém o fallback por último. Não haverá imports de arquivos internos entre features. Tipos que dependam do xadrez permanecem no domínio, sem transformar `shared` em depósito de lógica do produto.

- `model/`: regras puras, tipos, estados e validação dos dados do domínio.
- `services/`, `adapters/` e `repositories/`: autenticação, Firebase, persistência e chamadas do agente; componentes não acessam SDKs diretamente.
- `components/`: apresentação, teclado, foco, controles e feedback com o kit visual existente.
- Hooks internos coordenam os casos de uso e expõem estados aos componentes. Não se adota gerenciador global de estado; sessão pode usar o mecanismo de contexto do React já disponível, sem nova biblioteca.
- `shared/config/env.ts` continua sendo o único ponto de leitura de `import.meta.env`. Apenas configuração pública chega ao navegador; credenciais e segredos nunca são incorporados ao bundle.

### Dados e fluxo

1. Firebase Authentication fornece identidade Google. Uma fronteira confiável verifica aprovação pelo e-mail autenticado e propriedade pelo UID antes de operações protegidas.
2. O membro consulta registros próprios de partidas, ordenados pelo horário do último movimento. O registro inclui posição, cor, turno, revisão, resultado, configuração atual e eventual proposta de empate.
3. A interface envia intenção de movimento como origem, destino e promoção opcional. O domínio valida regras clássicas e produz posição resultante e registro de movimento. A persistência confirma a revisão antes de a operação ser anunciada como concluída.
4. Na vez da IA, a orquestração captura posição/revisão e configuração da chamada. A callable aiChessGame reserva o turno e solicita jogada estruturada e explicação curta em português via Gemini Developer API no backend, conforme ADR 0018.
5. A resposta é tratada como dado não confiável: validar formato, movimento e posição de origem antes de persistir. Modelo e raciocínio efetivamente usados ficam associados à jogada; não guardar cadeia interna de raciocínio.
6. Cada ciclo de jogada tem até três tentativas no total. Respostas ilegais ou falhas transitórias não alteram o tabuleiro. Esgotado o ciclo, exigir ação “Tentar novamente”. Modelo indisponível gera erro explícito e seleção manual de outro.
7. Mudança de configuração é persistida para chamadas futuras; uma chamada já iniciada mantém a configuração capturada. Revisões e gravação condicional devem impedir aplicação de resposta antiga e duplicação de movimento na retomada ou entre abas. Não há promessa de execução contínua enquanto o site está fechado.
8. Propostas de empate são explícitas e persistidas. Resposta válida aceita ou recusa sem gerar movimento fictício; falhas não contam como decisão de empate. Condições regulamentares e desistência registram o resultado e encerram a edição do tabuleiro.

Os formatos externos serão registros estruturados, com limites e validação definidos no plano da integração, e não texto livre interpretado como comando. A posição deve ter representação verificável pelo validador de xadrez; os identificadores e a sequência de movimentos devem permitir reconstruir a partida. Não há importação/exportação de arquivos nesta versão.

### Persistência, acesso e privacidade

O Firebase armazena jogos, histórico, explicações, configuração e lista de membros, conforme o contrato de dados do PRD. A aprovação é administrada por contas com role admin pelo painel; atribuição de roles permanece externa. O cliente não pode aprovar a si mesmo. Regras/operações de backend devem exigir membro aprovado e proprietário da partida, inclusive em acessos diretos e após revogação. Uma proteção visual de rota não satisfaz esse requisito.

As chamadas de IA também precisam de autorização efetiva para membros aprovados. Antes de implementar, demonstrar como essa restrição é aplicada com a integração escolhida. Não presumir que regras do armazenamento protegem Firebase AI Logic, nem que autenticação ou proteção contra abuso isoladamente implementam a lista de membros. Se o SDK/serviço não permitir esse contrato diretamente, documentar a incompatibilidade e resolver a fronteira de execução confiável antes de liberar a funcionalidade; não substituir silenciosamente `firebase/ai` nem o provedor aprovado.

A implementação deve testar autorização e concorrência, além de validar o xadrez no cliente. A escolha concreta de serviço de armazenamento Firebase e mecanismo de orquestração será justificada no plano técnico, sem afirmar que já existem ou adicionar dependências nesta etapa. O projeto Firebase existente não foi inspecionado e nenhuma credencial foi solicitada ou criada.

Somente dados necessários à partida são enviados ao modelo. Lista de membros e credenciais não entram no prompt. A exclusão retira os dados associados do acesso pela aplicação, sem prometer apagamento imediato dos backups geridos pelo provedor. Revogação impede novos acessos, mas não desfaz informação já visualizada.

### Modelos e verificações de viabilidade

Identificadores solicitados pelo usuário: `gemini-3.5-flash-lite`, `gemini-3.8-flash` e `gemini-4-argon`; o primeiro é o padrão desejado. A documentação oficial consultada em 2026-10-16 confirma os três identificadores. O acesso e as cotas no projeto Firebase ainda exigem teste real; a consulta inicial anterior havia retornado HTTP 403.

Antes de disponibilizar o seletor, verificar os identificadores e níveis de raciocínio suportados no Gemini Developer API via Firebase AI Logic. Não inventar níveis nem tratar os identificadores como modelos já disponíveis. Ausência de suporte deve ser relatada como incompatibilidade, sem substituição automática. Esse teste de viabilidade, juntamente com autorização das chamadas, precede a implementação do agente.

### Distribuição, operação e qualidade

O frontend continua gerando bundle estático Vite para acesso pelo navegador, conectado aos serviços Firebase. Não se escolheu outro framework, SSR, container ou hospedagem específica. A publicação depende de tarefa e autorização próprias; este planejamento não faz deploy nem altera permissões persistentes.

O tabuleiro oferece cliques e teclado, destinos legais, promoção acessível e foco visível. As partidas Gemini e local apresentam turno e processamento na faixa superior do tabuleiro e salvamento na inferior, com GameActivity e GameSaveState compartilhados. Esses componentes apenas apresentam os estados dos hooks; não criam chamadas nem modificam a persistência. A sidebar dos dois modos contém navegação, histórico e ações; o modo local mantém motor, dificuldade fixa e isolamento do navegador. As operações locais retornam sucesso ou falha ao componente para que os modais aguardem a persistência antes de fechar e a exclusão pelo painel retorne à biblioteca apenas após sucesso. GameAiSettings abre modal pelo nome do modelo e preserva a configuração da chamada em curso. Justificativas curtas ficam no popover do lance da IA com seus metadados históricos; não representam acesso ao raciocínio interno do modelo. Ofertas de empate usam modal e continuam pendentes ao fechar uma oferta recebida. Os estados de carregamento, vazio, erro, sucesso e acesso negado estão definidos no PRD. O layout preserva as duas colunas em computador e empilha tabuleiro/painel até 1000 px, conforme ADR 0028.

Sem conexão, não confirmar gravações nem simular respostas da IA. Manter a última posição confirmada e permitir recuperação após reconexão. Não há meta numérica específica de latência, prazo ou teto financeiro. As tentativas automáticas podem gerar cobrança; um limite de gastos implementado pelo aplicativo está fora do escopo.

`npm run validate` permanece obrigatório. Testes futuros devem cobrir autorização (incluindo chamadas diretas), isolamento dos jogos, regras clássicas, empates, tentativas, configuração por chamada, persistência e retomada sem duplicação. O E2E deve exercitar a jornada no Chromium com falhas controladas; chamadas reais e disponibilidade de modelos exigem validação de integração separada. Os testes atuais do template não demonstram que Firebase ou xadrez já funcionam.

### Modo local de testes aprovado

Ampliação autorizada em 2026-10-16: modo explícito sem login, Firebase ou IA real, com armazenamento local versionado e motor simples com três dificuldades atrás de serviços. Reutiliza regras e tabuleiro, identifica a simulação no painel e isola dados locais dos remotos. A fonte de aleatoriedade é injetável nos testes. Não inicializar SDKs Firebase nesse modo nem usá-lo como fallback para falhas da integração. Essa exceção de uso offline não altera a autorização da versão conectada. Plano: [desenvolvimento completo](tasks/desenvolvimento-ai-chess.md).

### Implementação do primeiro incremento

As regras e o tabuleiro vivem em `chess`, com `chess.js` 1.4.0 para legalidade e
camada própria para diferenciar empates reivindicáveis e automáticos. O motor
local fica em `ai-player`; o fluxo local, catálogo versionado e controles ficam
em `games`. As rotas `/local` e `/local/:gameId` permitem criar e retomar jogos.

O catálogo `ai-chess:local:v1` guarda posições reconstruíveis pelo histórico,
revisão e metadados. Gravações usam Web Locks e comparação de revisão; conflitos
pedem recarregar, sem sobrescrever. Dados inválidos permanecem intactos. Eventos
`storage` atualizam outras abas; cada resposta do computador exige uma revisão
vigente. Sem Web Locks o modo recusa gravações e orienta usar Chromium atualizado.

A negociação local oferece empate com probabilidade de 10% por turno do
computador e aceita ofertas com probabilidade de 50%. Uma oferta recusada não se
repete no mesmo turno do computador. Essas escolhas são simulações explícitas.
Reivindicações por repetição ou 50 movimentos também permitem declarar o lance
legal que produziria a condição, sem executá-lo após o encerramento.

Não há SDK Firebase inicializado nem serviço externo usado no modo local. A
configuração pública do app Web e a viabilidade/autorização da integração real
continuam necessárias para o próximo incremento.

### Preparação da integração Firebase e Node 24

O usuário forneceu configuração pública e autorizou Node 24 em 2026-10-16.
Usar Node >=24.12.0 e <25, npm 10.6.0 e Firebase JS SDK 13.0.0. A linha 13
exige Node >=24.12.0 por meio do SDK de IA; não desabilitar engine-strict.
Atualizar CI, .nvmrc, engines, lockfile e setup do ambiente juntos.

`shared/services/firebaseClient.ts` cria/reutiliza somente o app nomeado
`ai-chess` e solicita `getFirestore(app, 'ai-chess')`. O projeto compartilhado
é `timekeeper-d9a0a` e o site informado é `roda-chess`. Nenhuma operação usa
(default), Realtime Database, Storage ou Analytics. A configuração pública fica
no arquivo local ignorado, com nomes documentados em .env.example.

A feature `access` carrega apenas na rota `/firebase`. O observador de sessão
Google acompanha a aprovação em `members/<e-mail em minúsculas>`; revogação
limpa os dados na interface e encerra o observador de jogos. A consulta de
`games` exige filtro por ownerUid e ordem decrescente de lastMoveAt; registros
incompatíveis são rejeitados sem alterar dados. Nenhuma escrita de partidas ou membros foi
implementada antes de validar a autorização e o esquema. Os registros esperados
para o resumo contêm ownerUid, lastMoveAt ISO e status active/finished.

Os testes do cliente comprovam app/database explícitos, limpeza por revogação,
tratamento de erros e consulta limitada ao proprietário usando SDK simulado.
Eles não comprovam regras do backend. O serviço real continua sem validação:
requisições de leitura para Firestore, Authentication e AI Logic receberam
HTTP 403 do ambiente. A política restrita permanece sem expansão.

A inspeção do SDK mostra suporte ao envio de token de autenticação nas chamadas
de IA; isso não comprova avaliação da lista de membros pelo serviço. A
verificação desse contrato, dos modelos e do projeto remoto continua bloqueada.

### Preparação local de AI Logic

`npm run dev:ai` usa modo Vite `ai-local`, porta fixa 5174 e bind localhost.
`npm run ai:check` verifica configuração pública, SDK e toolchain sem realizar
inferência ou consultar recursos remotos. As variáveis novas são lidas somente
por `shared/config/env.ts`; App Check é opcional no modo normal e configurado por
chave pública de site do reCAPTCHA Enterprise. Debug exige DEV, modo ai-local e hostname loopback; em
produção ou outro modo a configuração é recusada.

`shared/services/firebaseAppCheck.ts` inicializa o provider antes dos demais
serviços da rota conectada, uma vez por app. A flag de debug não é um token:
o próprio SDK gera o token no navegador para registro manual no console.
O modo local de jogo continua sem inicializar Firebase. Nenhuma chamada
getAI/generateContent foi liberada antes da autorização de membros no backend.

A documentação oficial consultada em 2026-10-16 agora confirma os três modelos
solicitados; acesso e cotas no projeto permanecem pendentes. App Check e login
não comprovam aprovação. Hooks novos são preview, têm escopo de projeto e não
cobrem streaming/Live. A proteção efetiva precisa ser desenhada e validada antes
de expor a geração. Procedimento e fontes: [ambiente IA local](ai-local.md).

### Regras de leitura do Firestore

`firebase.json` associa somente `ai-chess` a `firebase/firestore.rules` e ao
índice composto de `games` (`ownerUid` ascendente, `lastMoveAt` descendente).
As regras exigem e-mail verificado, normalizam o e-mail em minúsculas e permitem
apenas obter o próprio documento `members`; não permitem listar membros.
Jogos exigem aprovação booleana verdadeira e propriedade pelo UID da sessão.
Consultas precisam restringir `ownerUid`; regras não filtram resultados.
Nenhum cliente pode escrever membros ou jogos nesta etapa. Aprovação e revogação
são administrativas. Subcoleções e demais caminhos permanecem negados.

`npm run test:rules` testa a política no emulador com projeto fictício, sem acesso
remoto. Publicação e índice pronto no projeto compartilhado exigem verificação
separada. Esta política não protege AI Logic nem habilita partidas conectadas.

### Aprovação administrativa por CLI

`npm run seed -- --approve-email pessoa@exemplo.com` executa `scripts/seed.mjs`
somente no Node. `firebase-admin` é dependência de desenvolvimento e não entra
no bundle do navegador. Usa ADC com IAM para escrever `approved: true` com merge
em `members/<email normalizado>`, exclusivamente no projeto timekeeper-d9a0a,
database ai-chess. Essa ferramenta administrativa não concede escrita ao app.
No emulador local 127.0.0.1:8085, o destino passa ao projeto fictício demo-ai-chess;
o comando recusa outros endereços de emulador. Não lê configuração Vite nem
inicializa outros serviços Firebase.

### Geração no backend (substitui a previsão de firebase/ai no cliente)

Decisão aprovada na [ADR 0018](decisions/0018-geracao-gemini-no-backend.md).
O workspace functions usa Node 24, firebase-functions, firebase-admin,
@google/genai e chess.js. npm ci da raiz instala os dois pacotes; test:backend
integra test/validate. O frontend chama aiChessProbe por firebase/functions,
carregado sob demanda no serviço ai-player. Nenhum SDK administrativo ou secret
entra no navegador. O modo local não inicializa Firebase.

A função testa uma abertura legal com um par do catálogo fechado. App Check,
identidade Google ativa/verificada e aprovação atual em ai-chess são exigidos
antes da geração e revalidados antes da resposta. JSON e xadrez são validados no
servidor e a abertura é conferida novamente no cliente. Sem gravação de jogos,
retry automático ou liberação de pares sem teste válido. As evidências de teste
são privadas por membro, conforme a ADR 0020.

### Partidas conectadas

A [ADR 0019](decisions/0019-partidas-transacionais.md) define a callable aiChessGame,
gravações transacionais e reserva do turno. A feature games observa o documento
privado na rota /firebase/:gameId; access mantém sessão/aprovação e compõe lista,
criação e partida sem dependências internas entre features.

Backend separa identidade, acesso transacional ao Firestore, regras de jogo e
geração. O cliente envia somente intenção e revisão. O histórico é reconstruído
e validado no servidor; comandos antigos e respostas de outra reserva não salvam.
JSON e histórico também são conferidos no cliente antes de renderizar.

A partida
remota compõe o CSS do layout existente e reutiliza ChessBoard, promoção e kit
local. O frontend carrega SDKs Firebase sob demanda, sem inicializar no modo local.

### Motor local com três dificuldades

Solicitado em 2026-10-16; plano em [motor local](tasks/motor-local.md).
`ai-player/services/localEngine.ts` usa a API pública de `chess` e chess.js já
instalado, com minimax negamax, alfa-beta e avaliação de material/posição.
Fácil busca 1 meio-lance, Médio 2 e Difícil 3. Aprofundamento iterativo mantém a
última iteração completa ao atingir 10.000 nós ou 1,2 s; a primeira iteração
sempre termina. Pausas a cada 64 nós e AbortSignal permitem cancelar buscas.
Não há promessa de Elo ou latência rígida em máquinas lentas.

`games` escolhe Médio por padrão e persiste o nível na criação, exibindo-o na
lista e na partida. O catálogo mantém a chave `ai-chess:local:v1`, agora com
envelope versão 2. A migração de versão 1 é em memória e só é gravada na próxima
mutação válida, com revisão e Web Locks preservados. Registros antigos sem nível
recebem Fácil; origens `random` do histórico permanecem e novos lances usam
`engine`. Versões desconhecidas e níveis inválidos são recusados sem apagar dados.
O hook cancela a busca ao sair, atualizar a posição ou encerrar a partida; a
persistência ainda rejeita revisão antiga. A política de empate permanece igual.

### Avaliação da posição local

A [barra de avaliação](tasks/barra-avaliacao.md) reutiliza searchPosition do motor,
em um worker dedicado, publicando profundidades completas de 1 a 64 meios-lances
enquanto a posição permanece igual. analyzePosition preserva a API curta de até
dois meios-lances para consumidores existentes. A conversão compartilhada retorna
pontuação em peões na perspectiva das brancas, mate ou empate. EvaluationBar
cancela buscas por AbortSignal e mantém o último valor durante a atualização; nenhuma
avaliação é persistida ou usada para mover peças. Resultado encerrado prevalece
sobre a estimativa. A barra é um meter acessível, orientado conforme a cor humana,
com carregamento, erro e anúncio textual. Escala visual satura em ±10 peões sem
alterar o número informado. Não representa probabilidade ou análise certificada.

O layout base de partidas continua compartilhado com a tela conectada. A classe
`withEvaluation` reserva a largura da barra e alinha os jogadores. As telas local
e conectada usam a mesma composição com EvaluationBar; no jogo conectado o
rótulo do adversário é IA. A análise acompanha a posição exibida, inclusive lance
provisório e eventual reconciliação, sem emitir comandos ou chamar o Gemini.

### Feedback e reconciliação das partidas IA

O hook de partidas conectadas mantém a posição salva e um lance humano
provisório validado localmente. A interface mostra salvamento e bloqueia ações
até a confirmação; a revisão do servidor substitui o lance provisório. Recusas
revertem a previsão. A IA só inicia a partir da posição confirmada.

Além de onSnapshot, o serviço usa getDocFromServer após operações, inclusive
quando a resposta HTTP falha, e ao voltar à janela/conexão. Durante espera da IA
ou salvamento, consulta a cada cinco segundos com a aba visível, sem sobrepor
consultas periódicas. Revisões anteriores são ignoradas. Uma revisão nova libera
a espera da operação antiga mesmo que sua chamada HTTP ainda esteja aberta.
Esse caminho só lê Firestore e preserva autorização, legalidade, revisões e
idempotência no backend; não exige nova publicação de funções ou regras.

### Catálogo de modelos e configuração por chamada

A [ADR 0020](decisions/0020-catalogo-validado-e-configuracao-da-ia.md) define o catálogo
fechado de três modelos e níveis documentados. aiChessProbe consulta o catálogo
sem gerar ou testa um par com abertura fixa. As evidências incluem o catálogo
compartilhado em settings/ai-models e registros individuais anteriores, conforme
a ADR 0021. Criação/configuração exigem validação
no backend para novos pares; o padrão já validado continua compatível.

ai-player exporta o provider, seletores, tipos e rótulos públicos. access monta o
provider somente após aprovação. games seleciona pares validados e persiste a
escolha com settingsRevision independente da posição. A chamada ativa guarda o
par original e o histórico guarda o par efetivamente utilizado, preservando
alterações feitas enquanto a geração ocorre. O modo local permanece isolado.

### Sessão e bibliotecas simplificadas

A [ADR 0021](decisions/0021-sessao-e-catalogo-compartilhado.md) complementa a ADR 0020:
settings/ai-models fornece evidências globais dos 13 pares confirmados, somadas às
individuais. modelStore valida aprovação e catálogo; clientes não leem/escrevem
settings diretamente. seed:models registra a confirmação via ADC e confirma leitura.

AccessProvider compartilha uma assinatura de sessão pela interface pública de
access. Ativa o SDK por rota Gemini, rota administrativa ou login explícito. A navegação local inicial
continua sem Firebase; depois da ativação, a sessão permanece no header entre rotas.
As bibliotecas local/Gemini usam linhas compactas e criação em modal. Teste de IA
não aparece na biblioteca; o endpoint de probe permanece disponível.

### Continuidade visual da avaliação

A barra permanece montada entre jogadas, mantendo a última avaliação e opacidade
até chegar o resultado novo. A transição de altura existente anima a mudança;
movimento reduzido continua sem animação. aria-busy e texto acessível distinguem
valor anterior em atualização. Falhas conservam a última estimativa com indicação
de indisponibilidade. A chave lógica usa somente FEN inicial e lances, evitando
reanálise por revisões/mensagens/configuração. AbortSignal segue impedindo respostas
antigas de sobrescrever o valor ou o resultado encerrado.
Plano: [barra sem piscada](tasks/barra-avaliacao-sem-piscada.md).

### Solicitações de acesso e administração

A [ADR 0022](decisions/0022-solicitacoes-acesso-admin.md) estende `access` com o
pedido próprio e cria `admin` para o painel. `AccessProvider` acompanha aprovação
e role em `members/<e-mail em minúsculas>`; `isAdmin` exige snapshot confirmado
pelo servidor. Falha, saída, troca de conta ou perda de role desmontam o painel
e descartam respostas atrasadas. O modo local continua sem ativar Firebase.

A callable `aiChessAccess` reutiliza a validação de identidade de `access.mjs`,
sem exigir aprovação para solicitar ou administrar. Valida App Check, conta Google
ativa e e-mail verificado. Operações `request` e `own` derivam a identidade no
servidor; `list` e `decide` exigem role admin lida dentro da transação. O Admin SDK
não depende das regras para autorizar essas operações.

`accessRequests/<e-mail>` guarda UID, e-mail, status, criação e, após decisão, data
e UID do administrador. Datas ISO são geradas no backend. As transações impedem
pedidos duplicados e decisões contraditórias; aprovação faz merge somente de
`approved: true` no membro e grava a decisão atomicamente. Rejeição de membro já
aprovado externamente gera conflito. Uma decisão repetida não reaplica aprovação
nem modifica as datas. Estados decididos não permitem reenvio.

O solicitante observa apenas seu pedido, com UID/e-mail conferidos e snapshots
em cache ignorados. Regras permitem somente get do pedido próprio, negando list
e todas as escritas do navegador, inclusive de administradores. O painel lista
pela callable com filtro por status, ordem createdAt descendente e ID ascendente,
cursor composto e páginas de 20; índice está versionado na database ai-chess.

`admin` usa apenas a interface pública de `access` e mantém o serviço de listagem
e decisão em services. Controles e confirmações usam shared/ui. A role não amplia
permissões sobre jogos ou modelos. Nenhuma dependência nova foi adicionada.

### Controle de tempo opcional

Implementação do [plano de controle de tempo](tasks/controle-de-tempo.md), conforme
[ADR 0023](decisions/0023-controle-de-tempo.md). A feature `games` concentra o
catálogo de presets e cálculos puros em `model/timeControl.ts`, a seleção local e
Gemini, os relógios por jogador e a reconciliação dos prazos.

O estado persistido contém preset, saldos de brancas/pretas em milissegundos,
cor ativa e instante de início do turno. `clock: null` identifica partida sem
relógio; o frontend normaliza registros remotos legados sem esse campo. O catálogo
local mantém a chave ai-chess:local:v1, agora com envelope versão 3; migra versões
1/2 para sem relógio, preservando dificuldade e histórico. A leitura não grava;
a próxima gravação confirmada persiste a versão atual. Dados inválidos permanecem
intactos.

No modo local, Web Locks e revisão protegem a expiração e a atualização de saldos
no momento da gravação. Um prazo persistido sobrevive à saída da página; lista,
retomada e retorno à aba reconciliam a expiração. O motor local não executa com o
site fechado, mas seu relógio continua logicamente correndo.

No backend, `functions/src/timeControl.mjs` mantém os cálculos sem importar código
de navegador; testes de contrato comparam catálogo e transições com o frontend.
O comando create aceita apenas o identificador timeControl e calcula os saldos
no servidor. Todas as ações conferem expiração na transação; reconcile permite
registrar o resultado ao retornar ou vencer o prazo, sem iniciar uma geração.
Revisão, autorização e propriedade continuam protegidas. Respostas da IA são
validadas e aplicadas dentro da transação final, após conferir tempo, token e
revisão; a geração segue fora da transação.

Não há agendador remoto adicional: sem cliente aberto, a perda vale no prazo
persistido e sua gravação ocorre na próxima reconciliação ou ação. O navegador
atualiza somente a exibição a cada 100 ms, sem gravar ticks nem decidir o resultado
remoto. Erros de operação não concedem tempo adicional. Datas do dispositivo
podem afetar a exibição remota, mas não a autoridade do servidor; no modo local,
a integridade depende do dispositivo e armazenamento do usuário.

## Prévias nas bibliotecas

`chess/BoardPreview` renderiza a posição legal como imagem acessível, sem controles.
`games/GamePreviewLink` mantém o link de navegação e apresenta a prévia em popover
na top layer por hover ou foco. Esc, saída, blur, resize e rolagem externa fecham.
O modo local usa a partida já lida pelo repositório. Gemini consulta `read` do
serviço público de games somente ao abrir, validando proprietário e histórico;
não executa comandos, reconciliação, geração nem gravações. Cada abertura consulta
novamente o servidor; respostas de aberturas encerradas são descartadas. Durante
a consulta há carregamento; falhas ou ausência de jogo preservam o link e mostram
prévia indisponível. A posição é uma fotografia da consulta, sem listener adicional.

### Personalização local

A feature `customization` concentra catálogo fechado, validação, rascunho do
modal e repositório versionado de aparência. `app` monta CustomizationProvider
acima de AccessProvider; `access` consome sua API pública para abrir o modal e
oferece uma ação equivalente sem login. Não há dependência de personalização em
`chess`: o domínio exporta PieceAppearanceProvider e Piece, consumidos pela
composição e pelos previews. As regras do jogo não recebem preferências visuais.

A chave `ai-chess:appearance:v1` guarda envelope versão 1 com IDs de site, board
e peças. A leitura valida catálogo e versão. Falhas usam a aparência padrão e
aviso ao abrir o modal, sem apagar o registro. Uma substituição explícita de
registro inválido exige backup local antes da gravação; falha no backup também
impede confirmação. O evento storage sincroniza abas. O último Aplicar confirmado
prevalece; não há transação com dados das partidas nem sincronização de conta.

Tokens locais usam data-theme para site e data-board para board. As paletas
completas também podem ser aplicadas a contêineres de preview, sem mudar a raiz.
O provider aplica preferências em useLayoutEffect antes do paint React, sem
consulta remota. O HTML estático mantém o padrão até executar JavaScript.
`Piece` utiliza o contexto de aparência tanto em ChessBoard como CapturedPieces,
promoção e BoardPreview. Os vetores locais não usam fontes nem downloads.
Decisão: [ADR 0024](decisions/0024-personalizacao-local.md).

### Aprofundamento progressivo da avaliação

Conforme o [plano](tasks/avaliacao-progressiva.md) e a
[ADR 0025](decisions/0025-avaliacao-progressiva-worker.md), EvaluationBar usa o serviço
progressiveEvaluation para criar um Web Worker por posição lógica. O worker
reutiliza searchPosition com callbacks somente após iteração completa e orçamento
estendido exclusivo da análise, até 64 meios-lances ou mate comprovado. A busca
curta analyzePosition e o contrato de engineMove mantêm os limites anteriores.

O entrypoint evaluation.worker.ts monta o protocolo de evaluationWorker.ts.
Mensagens incluem início, suspensão por visibilidade, resultado com profundidade,
conclusão e falha. O cancelamento termina o worker, remove os listeners e rejeita
a operação; o componente também confere AbortSignal antes de aceitar respostas.
Um nível parcial nunca chega à interface. Checkpoints cooperativos a cada 64 nós
suspendem a mesma árvore em aba oculta; retornar à aba retoma, sem reconstruir a
busca. Mensagem completa que já estava em trânsito é preservada pelo cliente.
O contador de repetições descarta posições com contagem zero ao desfazer ramos,
limitando esse mapa ao histórico e caminho ativo mesmo em buscas prolongadas.

A primeira profundidade concluída libera aria-busy; data-deepening identifica a
continuação; a linha Prof. N abaixo da pontuação e o tooltip/texto acessível
informam o nível concluído da posição atual. A barra mantém a última
pontuação durante níveis adicionais e enquanto recebe outra posição. Somente
posição e término reiniciam a operação; tema/configuração/metadados não entram
na chave. Resultado encerrado sempre prevalece. A análise não grava dados nem
emite comandos, inclusive no modo Gemini. Sem suporte/falha de worker, a barra
informa indisponibilidade e conserva a última estimativa, quando existente.

### Entrada de domínio para workers

A [ADR 0026](decisions/0026-entrada-publica-chess-worker.md) corrige a falha da
avaliação no Vite de desenvolvimento: importar o index principal de chess também
carregava UI/CSS e o cliente HMR, que usa document e não pode executar no worker.
O build de produção removia essas dependências e ocultava o problema nos E2E.

`chess/worker/index.ts` é uma segunda entrada pública específica e pura, que
reexporta replay e os tipos consumidos pelo motor. localEngine usa essa entrada
sem duplicar regras nem acessar arquivos internos. O index principal preserva
sua API. O verificador autoriza somente essa exceção, inclusive o caminho relativo
para seu index, e mantém a proibição de internos e dependências de shared em
features. A entrada pura não deve importar UI, CSS ou setup do navegador.

Playwright inclui o projeto chromium-dev com servidor Vite real, configuração
e2e sem variáveis locais e fixtures de transporte injetado. Seus testes usam
o worker real nos modos local/Gemini, verificam profundidade e troca de posição
e recusam erros ou recursos de UI/CSS/HMR no worker. O projeto chromium continua
usando build/preview e as referências visuais existentes.

### Arrastar peças

ChessBoard compartilha a tentativa de movimento entre clique, teclado e arraste.
O hook interno usePieceDrag usa Pointer Events, captura o ponteiro na casa de origem para preservar cliques e acompanhar saídas;
inicia o arraste após 5 px e calcula o destino pelos limites reais do board e orientação humana.
Posição lógica, orientação e bloqueios invalidam gestos antigos. O estado do
ponteiro é transitório; a peça flutuante usa Piece e não é persistida. O callback
onMove continua encaminhando a intenção para o fluxo local/remoto existente,
com legalidade, promoção, revisões e relógios preservados. Não há dependência nova.

### Pré-movimentos

Conforme a [ADR 0027](decisions/0027-pre-movimentos-em-memoria.md), chess oferece
projectPremoves e premoveDestinations: um mapa de peças projetadas e geometria
para entrada de intenções. A identidade vem da casa inicial e acompanha movimentos
legais, roque, en passant e promoção; outro ocupante não substitui a peça prevista.
ChessBoard diferencia jogar agora de planejar, com destinos e sequência numerada.

usePremoves em games coordena a fila local/remota em memória, por partida/conta.
Reserva um item antes de enviá-lo e reconhece sua confirmação pelo histórico.
No Gemini usa confirmedGame de useRemoteGame, separado de game provisório, e
aguarda ready/synced. Os comandos existentes continuam validando prazo, revisão,
propriedade e legalidade; não há alteração de contrato ou armazenamento.

Diálogos, ofertas e visibilidade suspendem consumo. Esc cancela a fila em qualquer
foco. Falhas, término, acesso perdido ou histórico divergente cancelam a sequência;
metadados não consomem itens. A projeção não alimenta EvaluationBar nem capturas.

Na integração com arraste, attemptMove recebe tanto clique/teclado quanto soltura:
na vez humana consulta legalMoves; no planejamento consulta a geometria da peça
projetada e envia para enqueue. A chave do gesto inclui a fila, cancelando arraste
antigo ao limpar intenções ou mudar a projeção. A peça flutuante usa a mesma
projeção do tabuleiro, permitindo arrastar novamente da casa futura.

### Navegador móvel

A [ADR 0028](decisions/0028-suporte-mobile.md) amplia o produto para larguras a
partir de 360 px. CSS Modules adaptam composição até 1000 px sem duplicar páginas,
hooks ou persistência. O header mantém marca e conta e quebra a navegação para
a linha seguinte. A área do tabuleiro é um contêiner CSS; sua largura define
`--board-size` com unidades cqw, compartilhada pelo board e avaliação. O painel
fica abaixo, com histórico limitado a 240 px e rolagem própria.

usePieceDrag ignora ponteiros touch antes de capturar; cliques sintetizados pelo
navegador seguem o mesmo caminho de seleção, legalidade, promoção e pré-movimentos.
Mouse e caneta mantêm arraste. Diálogos locais usam altura dinâmica e corpo rolável
no layout compacto, acompanhando resize/scroll de visualViewport enquanto abertos. Controles e campos recebem tokens de toque; o tabuleiro conserva
suas oito colunas. Não há dependência nova, mudança de contrato remoto ou formato salvo.
