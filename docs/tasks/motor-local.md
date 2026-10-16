# Motor local com três dificuldades

## Objetivo e autorização

Solicitação de 2026-10-16: planejar e implementar em worktree separada um motor
simples com três níveis, controlando o computador em partidas locais. O pedido
autoriza a execução deste plano, apresentado na conversa antes da implementação.

## Requisitos e suposições

- Fácil, Médio (padrão) e Difícil selecionados na criação e fixos por partida.
- Busca minimax com alfa-beta, avaliação de material/posição e profundidades de
  1, 2 e 3 meios-lances; sem promessa de Elo.
- Busca limitada, cooperativa e cancelável para preservar resposta da interface.
- Mesmas regras clássicas, validação independente e gravações por revisão.
- Preservar histórico antigo: jogos sem dificuldade recebem Fácil; origem
  `random` continua legível, novos lances usam `engine`.
- Modo local isolado, sem login, rede, Firebase ou dependências novas.
- Negociação de empate mantém a política probabilística existente.

## Não escopo

Stockfish, modelos conectados, Elo, análise pós-jogo, relógio, desfazer, deploy,
alterações nas partidas remotas ou mudança de dificuldade durante o jogo.

## Sequência

1. Implementar motor e testes táticos, legalidade, término e cancelamento.
2. Persistir dificuldade e migrar catálogo legado sem perder histórico.
3. Integrar busca cancelável ao turno local e seleção pelo Select existente.
4. Cobrir jornada, retomada e resultados antigos; atualizar E2E e referências.
5. Atualizar PRD, arquitetura, README e regra do modo local; validar, revisar,
   registrar evidência e commit na branch codex/local-chess-engine.

## Riscos

A árvore cresce rapidamente: profundidade, nós e tempo limitados; somente uma
iteração completa define a escolha. Cancelamento e revisão impedem aplicação de
resposta antiga. Não usar regras de empate reivindicável como término obrigatório
na busca. Migração preserva a chave existente e rejeita formatos desconhecidos.

## Critérios de aceite

- Três níveis visíveis, persistidos e restaurados; legado recebe Fácil.
- Computador joga legalmente nas duas cores e encontra mates simples.
- Nível Médio evita captura imediatamente refutada que Fácil não antecipa.
- Interface continua operável durante busca; cancelamento não grava lance antigo.
- Nenhum acesso externo no fluxo local; sem duplicação após retomar/entre abas.
- Testes e npm run validate verdes; documentação e evidência registradas.
