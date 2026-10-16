# AI Chess

Aplicação pessoal de xadrez em português para navegador de computador e celular, construída
com React, TypeScript e Vite. Interface escura, tabuleiro em destaque e controles
compactos. O modo local funciona sem login ou conexão com modelos.

## Objetivo

Jogar xadrez clássico, salvar partidas e retomá-las. O modo local usa um oponente
com três dificuldades: Fácil, Médio e Difícil. O modo Firebase integra login Google, membros
aprovados e partidas privadas contra Gemini, com modelo e raciocínio validados, após publicar as
funções de backend e configurar o secret conforme o guia local.
O [PRD](docs/prd.md) descreve o produto e os limites aprovados.

## Quando usar

- Jogar contra um motor local simples em três dificuldades.
- Criar, retomar e excluir partidas salvas neste navegador.
- Consultar o histórico e jogar com cliques ou teclado.

## Quando NÃO usar

- Multiplayer, desfazer movimentos ou análise pós-jogo.
- Aplicativo nativo ou operação em serviços de alta criticidade.
- Uso de combinações de modelo/raciocínio sem evidência de validação no backend.

## Pré-requisitos

- Node.js 24, mínimo 24.12.0 e anterior a 25; veja `.nvmrc`.
- npm 10.6.0, conforme `packageManager`.
- Git e Chromium atualizado com suporte a Web Locks.

## Instalação

```bash
npm ci
```

## Execução

```bash
npm run dev
```

Abra o endereço informado pelo Vite e selecione **Jogar localmente**. Escolha sua
cor e a dificuldade para criar uma partida (Médio por padrão). Nenhuma variável de ambiente é necessária nesse modo.
As rotas são `/local` e `/local/:gameId`. O nível fica fixo por partida e é
restaurado ao reabrir. Partidas antigas recebem Fácil sem perder o histórico.
O motor usa material e posição das peças para buscar 1, 2 ou 3 meios-lances,
com limite de 10.000 nós/1,2 s nas buscas adicionais e pausas cooperativas.
É um adversário simples, sem classificação Elo.
Nas partidas locais e contra IA, a barra ao lado do tabuleiro estima a vantagem da posição em peões: valores
positivos favorecem brancas e negativos favorecem pretas. A faixa clara acompanha
a orientação das brancas. Passe o ponteiro sobre a barra para identificar quem
está em vantagem. A análise local aprofunda a árvore enquanto a posição não muda, em um Web Worker
independente da dificuldade do adversário. A barra conserva o último nível
completo e mostra a profundidade abaixo da pontuação e no tooltip. A busca suspende em aba oculta e
é cancelada após novo lance ou término. Continua sendo uma estimativa limitada,
não uma probabilidade de vitória.

Ao criar uma partida local ou Gemini, escolha o controle de tempo: sem relógio
(padrão), Bullet, Blitz, Rapid ou Clássico. `3+2` significa três minutos por lado
mais dois segundos após cada lance válido. O controle fica fixo por partida.
Os relógios aparecem junto aos jogadores; promoção, diálogos e saída da página
não pausam a contagem. Quem fica sem tempo perde, inclusive o computador.
Partidas antigas continuam sem relógio. No Firebase, o servidor decide a
expiração; a exibição usa o relógio do dispositivo e pode divergir se ele estiver
incorreto. Sem a página aberta, o resultado é gravado na próxima reconciliação.

Durante a vez do adversário, arraste ou selecione origem e destino para enfileirar
pré-movimentos, inclusive recapturas antecipadas e sequências da mesma peça.
Os números identificam a fila e as peças mostram sua posição projetada; histórico,
capturas e avaliação continuam na posição real. Um item é executado por turno,
somente se for legal; previsão inválida cancela a fila. Esc ou **Limpar fila**
cancelam intenções ainda não enviadas. A fila não sobrevive à saída ou recarga.

No celular, toque na origem e no destino; arraste por toque fica desativado para preservar a rolagem. Na sua vez, com mouse, arraste uma peça própria até uma casa legal, selecione origem e destino
com cliques ou use setas, Enter e Esc. Soltar fora do tabuleiro ou em destino
inválido cancela o arraste; Esc também cancela a fila. Promoção exige
escolha explícita; desistência e exclusão exigem confirmação. Jogos ficam somente
neste navegador. O modo local não inicializa Firebase nem funciona como fallback
para falhas de IA. Decisões de empate são sorteadas: 10% de chance de oferta por
turno do computador e 50% de aceitação das ofertas do jogador.

Escolha **Personalização** no header ou no menu da conta para trocar peças,
cores do site e do tabuleiro. Toda opção tem prévia; **Aplicar** salva somente
neste navegador. **Cancelar** descarta o rascunho e **Restaurar padrão** também
exige aplicar. As escolhas funcionam no modo local e Gemini, sem mudar partidas
nem pausar relógios. Não há sincronização entre dispositivos.

## Validação

```bash
npm run validate
```

Executa integridade das skills, arquitetura, documentação, contrato visual estrito,
formatação, lint, testes com cobertura, tipos, build e smoke HTTP. Para verificar
os fluxos e a interface no Chromium, execute também:

```bash
npm run test:e2e
```

Na primeira execução, instale o navegador compatível com `npx playwright install chromium`.
O E2E cobre toque e layout móvel em 360, 390, 430, 768 e 844 px, além da partida em 1280 × 720, 1366 × 768 e 1440 × 900, e a
avaliação nos modos local/Gemini em servidor Vite de desenvolvimento. Detalhes em
[testes](docs/testing.md).

## Verificação automática

| Onde       | O que roda                             |
| ---------- | -------------------------------------- |
| pre-commit | lint-staged com ESLint e Prettier      |
| commit-msg | Convenção de mensagem de commit        |
| pre-push   | Tipos e testes unitários               |
| CI         | Validação, auditoria e E2E no Chromium |

## Comandos

| Comando                                              | O que faz                                                             |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| `npm run dev:ai`                                     | Iniciar localhost:5174 com configuração ai-local e App Check debug    |
| `npm run ai:check`                                   | Verificar configuração e SDK sem chamar IA                            |
| `npm run seed:models -- --confirmed-by-owner`        | Registrar o catálogo de modelos confirmado pelo proprietário          |
| `npm run seed -- --approve-email pessoa@exemplo.com` | Aprova membro com credenciais administrativas locais                  |
| `npm run dev`                                        | Sobe o servidor de desenvolvimento com recarga automática             |
| `npm run build`                                      | Gera a versão de produção                                             |
| `npm run lint`                                       | Verifica problemas de código com ESLint                               |
| `npm run check:architecture`                         | Impede imports que atravessam as fronteiras das features              |
| `npm run check:docs`                                 | Valida links, comandos e referências da documentação                  |
| `npm run check:toolchain`                            | Confere a versão do npm declarada pelo projeto                        |
| `npm run format`                                     | Formata os arquivos com Prettier                                      |
| `npm run format:check`                               | Confere se os arquivos estão formatados                               |
| `npm run typecheck`                                  | Verifica os tipos do TypeScript                                       |
| `npm run test`                                       | Roda testes de unidade, componente, arquitetura e setup               |
| `npm run test:unit`                                  | Roda apenas os testes Vitest, sem cobertura                           |
| `npm run test:coverage`                              | Roda os testes Vitest aplicando os limites de cobertura               |
| `npm run test:setup`                                 | Roda os testes black-box do setup e da arquitetura                    |
| `npm run test:rules`                                 | Testa permissões Firestore no emulador local (Java 21 e Firebase CLI) |
| `npm run test:e2e`                                   | Executa o fluxo crítico no Chromium com Playwright                    |
| `npm run test:e2e:update`                            | Regera as imagens de referência do styleguide                         |
| `npm run test:watch`                                 | Roda os testes em modo contínuo                                       |
| `npm run setup`                                      | Personaliza identificadores, apresentação e demonstração do projeto   |
| `npm run update:template`                            | Aplica migrações locais conhecidas do template                        |
| `npm run generate:feature -- --name="clientes"`      | Gera a estrutura inicial de uma feature                               |
| `npm run smoke:build`                                | Serve e verifica o conteúdo gerado em `dist/`                         |
| `npm run sync:skills`                                | Gera as cópias das skills em `.claude/skills` e `.agents/skills`      |
| `npm run check:skills`                               | Verifica se as cópias das skills estão sincronizadas                  |
| `npm run check:styleguide`                           | Verifica tokens locais, cores, componentes e ícones do tema escuro    |
| `npm run validate`                                   | Roda skills, arquitetura, formato, lint, tipos, testes e bundle       |

## Estrutura resumida

```text
src/
├── app/             # layout, rotas, erros e referência visual
├── features/
│   ├── access/      # sessão Google, solicitações e biblioteca Gemini
│   ├── admin/       # revisão de solicitações de acesso
│   ├── ai-player/   # motor local e integração de IA
│   ├── chess/       # regras, tabuleiro e peças SVG
│   ├── customization/ # preferências visuais locais e previews
│   ├── games/       # partidas e persistência local
│   ├── home/        # entrada do produto
│   └── notes/       # exemplo herdado, fora da navegação principal
├── shared/ui/       # componentes neutros locais
├── styles/          # tokens e base global do tema escuro
└── test/            # utilitários de teste
```

Arquitetura por features em [docs/architecture.md](docs/architecture.md). A
referência visual fica em `/styleguide`, com regras em
[docs/styleguide.md](docs/styleguide.md). Não há dependência do kit Vitru nem de
fontes externas. Os scripts de setup e migração permanecem herdados da base;
não são necessários para usar o produto e devem preservar a identidade local.

## Como usar agentes

Leia `AGENTS.md` e `CLAUDE.md`. As skills canônicas ficam em `skills/`; os comandos
de sincronização geram as cópias dos agentes. Veja [docs/agents.md](docs/agents.md).

## Como criar uma feature

1. Planeje com `plan-feature` e revise os critérios de aceite.
2. Implemente com `implement-feature` dentro das fronteiras existentes.
3. Execute `npm run validate` e testes de navegador quando aplicável.
4. Revise o diff e registre a entrega em `docs/entregas`.

## Como registrar uma decisão

Registre decisões relevantes em `docs/decisions`. A reconstrução visual está na
[ADR 0016](docs/decisions/0016-interface-escura-local.md).

## Variáveis de ambiente

O modo local não exige configuração. Para preparar a rota `/firebase`, copie
`.env.example` para `.env.local` e preencha os quatro campos públicos:
`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` e
`VITE_FIREBASE_APP_ID`. A leitura ocorre somente em `shared/config/env.ts`.
Tudo que chega ao navegador é público; nunca inclua segredos de servidor.

O cliente usa o app nomeado `ai-chess` e exclusivamente a database `ai-chess` no
projeto compartilhado `timekeeper-d9a0a`. Não inicializa a database `(default)`,
Analytics, Realtime Database ou Storage. O site de destino informado é
`roda-chess`; nenhuma publicação faz parte desta entrega.

## Preparar testes com IA

O [passo a passo local](docs/ai-local.md) orienta configurar o app Web, AI Logic,
App Check e login. Use `npm run ai:check` para listar pendências e `npm run dev:ai`
para abrir o ambiente `ai-local` em localhost:5174. O SDK já está instalado;
a configuração de debug fica somente em `.env.ai-local.local`.

O diagnóstico não faz chamadas de IA. Em **Jogar com Gemini**, entre com Google
pelo header ou pela tela de login. A conta aprovada abre **Meus jogos**; use
**Nova partida** para escolher modelo, raciocínio e cor no modal. O perfil do header
mostra foto/nome, e seu menu contém e-mail e saída. O modo local abre sem inicializar
Firebase; a conexão é ativada ao entrar em Gemini ou por login explícito.

O catálogo inclui Gemini 3.5 Flash-Lite, 3.8 Flash e 4 Argon nos níveis documentados.
Após confirmação dos testes pelo proprietário, o registro administrativo fica em
`settings/ai-models`, exclusivamente na database `ai-chess`. O backend exige
aprovação e evidência válida do par. O painel de testes saiu da página de jogos.
Para registrar uma confirmação já obtida, com ADC administrativo:

```bash
npm run seed:models -- --confirmed-by-owner
```

O comando registra e relê as 13 combinações; não executa inferência. Durante uma
partida, clique no nome ou ícone do modelo acima do tabuleiro para abrir
**Configurar IA** em modal. A escolha vale para a próxima chamada e preserva o
modelo usado em cada lance. Justificativas aparecem ao passar o ponteiro ou focar
um lance da IA no histórico; ofertas de empate usam modal. Turno e processamento
ficam acima do tabuleiro, com salvamento separado na faixa inferior. A geração ocorre no backend, conforme a
[ADR 0018](docs/decisions/0018-geracao-gemini-no-backend.md); a sessão e o catálogo
compartilhado estão na [ADR 0021](docs/decisions/0021-sessao-e-catalogo-compartilhado.md).
As funções aiChessProbe e aiChessGame devem estar publicadas conforme o guia local.

Contas ainda não aprovadas podem usar **Solicitar acesso** em `/firebase` e
acompanhar a decisão. Contas com `role: "admin"` no documento
`members/<e-mail em minúsculas>` veem **Administração** e revisam pedidos em
`/admin`, com filtro e paginação. A role não dispensa `approved: true` para jogar.
Pedidos rejeitados não permitem reenvio. O primeiro administrador deve ser
configurado externamente por um administrador confiável do projeto.
A publicação de `aiChessAccess`, regras e índice está registrada na
[evidência da entrega](docs/entregas/2026-10-16-solicitacoes-acesso-admin.md).
O [guia local](docs/ai-local.md) descreve os destinos seletivos para futuras atualizações.

## Limitações conhecidas

- A interface se adapta a celulares a partir de 360 px, tablets e computador; sem aplicativo nativo, PWA ou tema claro.
- O modo local depende de Web Locks para evitar gravações concorrentes e não
  sincroniza seus dados com outros dispositivos.
- A rota `/firebase` lê aprovação em `members/<e-mail em minúsculas>` e jogos por
  `ownerUid`, ordenados por `lastMoveAt`. Escritas de jogos passam pelo backend;
  o navegador não escreve diretamente; decisões administrativas passam pelo backend.
- Regras e índices estão versionados e publicados; o índice de solicitações está
  pronto, conforme a evidência da entrega. `npm run test:rules` verifica permissões
  no emulador; o fluxo com Google, App Check e role real exige validação funcional.
- Os três modelos e seus níveis constam da documentação oficial. Novos pares
  exigem evidência de teste real no backend antes de uso; a data de sucesso não garante
  disponibilidade futura. A aplicação não substitui modelos silenciosamente.
  Publicar as duas funções atualizadas é necessário para usar o novo catálogo.
- Em janelas com altura inferior a 620 px, a partida permite rolagem para manter
  o tabuleiro legível. Em partidas longas, o histórico tem rolagem própria.

O suporte mobile é verificado por emulação Chromium com toque. Login Google,
App Check e comportamento ao bloquear a tela precisam de validação em aparelhos
Android/Chrome e iPhone/Safari reais antes de declarar compatibilidade certificada.
