# Solicitações de acesso e painel administrativo

## Contexto

O fluxo atual verifica aprovação em `members/<e-mail em minúsculas>`, mas não
permite solicitar acesso nem administrar pedidos pelo aplicativo. O PRD e a
arquitetura ainda descrevem aprovação pelo console e deixam essas capacidades
fora do escopo original. Esta demanda amplia esse escopo, preservando o contrato
de aprovação existente.

## Objetivo

Permitir que usuários solicitem acesso à plataforma e que administradores
consultem, aprovem ou rejeitem os pedidos em um painel administrativo.

## Escopo e requisitos

- Exigir login Google com e-mail verificado para solicitar acesso.
- Criar a solicitação somente por ação explícita do usuário.
- Mostrar os estados pendente, aprovado e rejeitado ao solicitante.
- Identificar administradores por `role: "admin"` no Firestore.
- Disponibilizar painel em `/admin`, com pedidos pendentes por padrão, filtro
  por situação e paginação.
- Exibir e-mail, data e situação do pedido; permitir aprovar ou rejeitar somente
  pedidos pendentes.
- Validar identidade, App Check e autorização no backend, inclusive em chamadas
  diretas e com sessão já aberta.
- Preservar membros existentes, isolamento dos jogos e modo local.

## Suposições

- A role fica no próprio documento `members/<e-mail em minúsculas>`, aproveitando
  a coleção existente. Essa localização é uma premissa do plano.
- `role: "admin"` concede acesso ao painel; jogar continua exigindo
  `approved: true`.
- Atribuição e remoção de administradores permanecem operações administrativas
  externas ao painel.
- Uma solicitação rejeitada não pode ser reenviada nesta primeira versão.
- Membros já aprovados não precisam criar solicitação.

## Não escopo

- Notificações por e-mail.
- Gestão de roles e revogação de membros pelo painel.
- Aprovação em lote e reenvio após rejeição.
- Acesso administrativo a jogos de outras pessoas.
- Alterações no comportamento das partidas ou no modo local.
- Publicação de funções, regras ou frontend nesta etapa de planejamento.

## Proposta de solução

### Dados

Manter `members` como fonte da aprovação e criar
`accessRequests/<e-mail em minúsculas>` exclusivamente na database `ai-chess`.

| Campo           | Finalidade                                           |
| --------------- | ---------------------------------------------------- |
| `uid`, `email`  | Identidade obtida da autenticação no backend         |
| `status`        | `pending`, `approved` ou `rejected`                  |
| `createdAt`     | Data da solicitação, gerada pelo servidor            |
| `reviewedAt`    | Data da decisão; ausente enquanto pendente           |
| `reviewedByUid` | Administrador responsável; ausente enquanto pendente |

Um documento por e-mail impede pedidos duplicados. Validar os formatos na
fronteira de leitura e usar datas geradas pelo servidor.

### Backend e autorização

Criar uma callable dedicada, proposta como `aiChessAccess`, com operações de
solicitar acesso, consultar o próprio pedido, listar pedidos e decidir.

- Validar identidade Google, conta ativa, e-mail verificado e App Check.
- Permitir solicitação sem exigir aprovação prévia.
- Derivar UID e e-mail da identidade autenticada; não confiar nesses campos
  enviados pelo navegador.
- Consultar `role` no Firestore em cada operação administrativa; não confiar na
  role informada pelo cliente.
- Negar consulta a pedidos alheios para usuários comuns.
- Manter escritas diretas em `members` e `accessRequests` bloqueadas para clientes.
- Aprovar em transação: registrar a decisão e definir `members.approved: true`,
  preservando os demais campos, inclusive `role`.
- Rejeitar somente pedidos pendentes, sem alterar permissões de um membro
  aprovado por outro caminho. Tratar esse conflito explicitamente.
- Revalidar a role dentro da transação e impedir decisões concorrentes
  contraditórias. Repetir a mesma decisão deve ser idempotente.
- Preservar a leitura do próprio documento de membro para acompanhar aprovação
  e role. Acesso aos jogos continua limitado ao proprietário aprovado.
- Reutilizar as dependências existentes, sem adicionar bibliotecas por padrão.

### Interface e fronteiras

- Ampliar `access` com os estados da solicitação e o botão **Solicitar acesso**
  na entrada conectada.
- Criar `src/features/admin` para o painel, consumindo somente exportações
  públicas de `access`.
- Concentrar chamadas Firebase em serviços; componentes não acessam SDKs
  diretamente.
- Acrescentar `/admin` em `app/routes`, mantendo a curinga por último e imports
  de `react-router`.
- Ocultar navegação administrativa para usuários comuns e bloquear também o
  acesso direto à rota. O backend é a fronteira efetiva de autorização.
- Revalidar a permissão durante a sessão; ao perder a role, limpar os dados
  administrativos e bloquear novas ações.
- Atualizar a situação do solicitante após a decisão sem exigir novo login.
- Usar confirmação com `Dialog`, componentes de `shared/ui`, CSS Modules,
  tokens locais e ícones Lucide. Preservar teclado, foco e contraste AA.
- Exibir carregamento, vazio, erro, sucesso e acesso negado. Não confirmar
  operações antes da persistência; impedir submissões repetidas durante espera.
- Preservar o modo local sem inicialização de Firebase.

## Tarefas sequenciais

1. [x] Atualizar PRD e arquitetura para incluir solicitação de acesso e painel,
       substituindo as restrições anteriores sobre essas capacidades.
2. [x] Documentar o contrato de dados, transições e autorização administrativa
       em ADR. Atualizar o `AGENTS.md` para permitir explicitamente o destino
       da nova função, preservando as restrições dos demais serviços.
3. [x] Implementar o serviço de backend e as transações, com testes de identidade,
       autorização, idempotência e concorrência.
4. [x] Ajustar regras e, se necessário, índices somente da database `ai-chess`.
       Manter as escritas do cliente negadas e testar acesso direto.
5. [x] Implementar solicitação e acompanhamento na feature `access`, preservando
       login, aprovação existente e revogação.
6. [x] Implementar a feature `admin`, rota, navegação, listagem paginada e ações
       de decisão com confirmação e tratamento de conflitos.
7. [x] Cobrir os fluxos com testes de componentes, regras e navegador, incluindo
       perda de role com painel aberto e atualização sem novo login.
8. [x] Executar `npm run validate`, `npm run test:rules` e `npm run test:e2e`.
       Usar somente `demo-ai-chess` nos testes do emulador.
9. [ ] Revisar o diff, atualizar documentação afetada, registrar resultados reais
       em `docs/entregas` e cumprir a definição de concluído de
       `docs/development-process.md`.

## Critérios de aceite

- [x] Usuário autenticado, com e-mail verificado e não aprovado, consegue criar
      exatamente um pedido e consultar a própria situação.
- [x] Repetir a solicitação ou perder a resposta de rede não cria duplicatas nem
      reinicia um pedido já decidido.
- [x] Pedidos pendentes ou rejeitados não liberam jogos nem chamadas de IA.
- [x] Somente contas com `role: "admin"` conseguem listar e decidir pedidos,
      inclusive por chamadas diretas.
- [x] Usuários comuns não conseguem consultar pedidos alheios nem alterar a
      própria role, aprovação ou decisão.
- [x] O painel lista pendentes por padrão, permite filtrar situações e navegar
      pelas páginas, com estados de carregamento, vazio e erro.
- [x] Aprovar registra responsável e data e libera o acesso conectado sem exigir
      novo login; rejeitar registra a decisão e mantém o bloqueio.
- [x] Aprovar preserva campos existentes do membro, incluindo a role.
- [x] Decisões simultâneas não produzem estados contraditórios; repetição da
      mesma decisão é idempotente e decisão oposta retorna conflito.
- [x] Remover a role impede novas operações administrativas mesmo com o painel
      aberto, que limpa os dados e apresenta acesso negado.
- [x] A role administrativa não permite acesso aos jogos de outras pessoas nem
      dispensa aprovação para jogar.
- [x] Membros existentes e modo local continuam funcionando; o modo local não
      inicializa Firebase.
- [x] Falhas de rede e persistência não exibem sucesso indevido; ações e diálogos
      funcionam por teclado com foco visível.
- [x] Validações obrigatórias passam e os resultados reais constam da entrega.

## Riscos e pontos de atenção

- O PRD e a arquitetura ainda excluem o painel e a solicitação pelo site; devem
  ser realinhados durante a implementação.
- O `AGENTS.md` atualmente restringe deploy de IA a `aiChessProbe`. A nova função
  precisa de destino explícito documentado antes de qualquer futura publicação.
  Isso não autoriza deploy como parte deste planejamento.
- Há alterações de partidas Firebase em andamento no workspace. Coordenar pontos
  compartilhados, especialmente `functions/src/index.mjs` e autorização, sem
  sobrescrever trabalho existente.
- A identidade usa UID, mas a aprovação existente é vinculada ao e-mail. Preservar
  esse contrato e rejeitar operações cuja identidade não corresponda ao pedido.
- O primeiro administrador deve ser configurado por meio administrativo confiável;
  o navegador nunca pode conceder roles.
- Leituras feitas pelo Admin SDK não são protegidas pelas regras do Firestore;
  cada operação da callable deve aplicar sua própria autorização.
- Testes locais não comprovam App Check, permissões ou índices publicados no
  projeto real. Uma futura publicação exige validação de integração separada.

## Estado do planejamento

Implementado e validado localmente em 2026-10-16 na branch
`codex/solicitacoes-acesso-admin`, em worktree própria. A revisão, documentação e
registro de evidência estão concluídos. O item 9 permanece aberto somente pelo
critério de CI verde no Pull Request: PR e CI remoto não foram executados nesta
solicitação. O commit local registra a implementação.

Validação completa com `VITEST_MAX_WORKERS=1 npm run validate`, regras no emulador
e 20 testes Chromium passaram. O limite de workers evita contenção no teste
existente do motor local, sem alterar testes ou cobertura. Nenhuma publicação,
configuração de role ou credencial remota foi realizada.

Evidência: [entrega de acesso administrativo](../entregas/2026-10-16-solicitacoes-acesso-admin.md).
