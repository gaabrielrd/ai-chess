# ADR 0022 — Solicitações de acesso e painel administrativo

- **Data:** 2026-10-16
- **Status:** Aceita

## Contexto

O usuário solicitou implementar o plano de solicitações e revisão administrativa,
antes fora do escopo do PRD. A aprovação existente é vinculada a e-mail em members,
e partidas/IA precisam continuar limitadas a membros aprovados e jogos próprios.

## Decisão

Usar `role: "admin"` em `members/<e-mail em minúsculas>` como autorização do painel,
independente de `approved`. Atribuição/revogação de role permanece externa ao app.
Acrescentar `accessRequests/<e-mail>` com UID, e-mail, status pending/approved/rejected,
createdAt e, após decisão, reviewedAt/reviewedByUid, com datas ISO do servidor.

A callable `aiChessAccess` valida identidade Google ativa/verificada e App Check.
Solicitação e consulta própria não exigem aprovação. Listagem e decisão exigem role
admin consultada na transação. Aprovar atualiza pedido e somente approved do membro
atomicamente, preservando campos existentes. Repetições são idempotentes; decisões
opostas geram conflito. Rejeitar um membro aprovado externamente também gera conflito.
Um pedido decidido não pode ser reenviado e a conta deve corresponder ao UID/e-mail
armazenados ao consultar o próprio pedido.

Regras permitem get do próprio pedido com identidade correspondente, e negam list
ou escritas diretas por qualquer cliente. Admin SDK tem autorização explícita no
serviço. Listagem usa status, createdAt descendente e ID ascendente, páginas de 20
mais um registro para detectar próxima página e cursor composto. O índice é restrito
à database ai-chess. A role não permite consultar jogos alheios ou dispensar aprovação.

`access` acompanha pedido, aprovação e role; `admin` contém painel e serviço de revisão,
consumindo exports públicos de access. A sessão inicializa Firebase somente nas rotas
conectadas/admin ou login explícito. Role em cache não libera o painel; saída, erro,
troca de conta ou perda de role descartam a lista e respostas atrasadas.

## Consequências

- Não exige dependência, provedor ou secret novo.
- Requer publicação seletiva da função aiChessAccess e de regras/índice da database
  ai-chess em tarefa separada, além de configuração confiável do primeiro admin.
- Mantém aprovação por e-mail compatível com membros existentes.
- Não inclui gestão de roles, revogação pelo painel, e-mail, reenvio ou ações em lote.
- Datas e responsável permitem identificar a decisão, sem prometer histórico de
  auditoria imutável contra administradores externos do projeto.
- Testes Chromium usam serviços injetados em entrada exclusiva do build E2E;
  produção não contém a fixture nem mecanismos para simular autenticação.
