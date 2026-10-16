# Barra de avaliação nas partidas com IA

## Objetivo e autorização

Pedido de 2026-10-16: adicionar a barra existente ao jogo com IA na branch ativa.
O pedido autoriza executar o plano apresentado na conversa.

## Requisitos e solução

- Reutilizar EvaluationBar e análise local de dois meios-lances, sem chamadas IA.
- Compor withEvaluation e boardWithEvaluation do layout existente no jogo remoto.
- Identificar adversário como IA e preservar rótulo computador no modo local.
- Avaliar a posição exibida, inclusive lance provisório e reconciliação; cancelar
  análises antigas e respeitar resultado encerrado e remoção por acesso negado.
- Sem mudança de dados, persistência, autorização, geração ou configuração de IA.

## Tarefas e arquivos

1. Integrar EvaluationBar em RemoteGamePage.tsx e compor classes em seu CSS Module.
2. Parametrizar somente o rótulo do adversário em EvaluationBar.tsx.
3. Testar orientação, atualização do servidor, resultado e acesso negado.
4. Atualizar documentação, executar validate e E2E existente, revisar e registrar.

## Critérios de aceite

- Barra aparece nas partidas IA, com rótulo IA e orientação correta.
- Atualizações da posição e término são refletidos; acesso negado remove a barra.
- Análise não envia comandos adicionais nem altera jogo/configuração.
- Fluxo local preservado e npm run validate verde.

## Riscos e não escopo

A estimativa mantém as limitações do motor simples. A interface remota já exibe
lance provisório: a barra acompanha também a eventual reversão. Não inclui
Stockfish, deploy, chamadas reais, novos modelos, novas configurações ou regras.
