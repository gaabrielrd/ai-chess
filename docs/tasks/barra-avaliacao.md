# Barra de avaliação local

## Objetivo e autorização

Pedido de 2026-10-16 autoriza planejar e implementar a barra na worktree do motor.
Mostrar quem tem vantagem na posição atual, sem consultas externas.

## Requisitos, suposições e solução

- Barra vertical ao lado do tabuleiro, com brancas/pretas orientadas como as peças.
- Pontuação sempre da perspectiva das brancas, em peões; texto identifica humano
  e computador. Estimativa heurística, sem probabilidade de vitória ou Elo.
- Reutilizar a busca do motor com até dois meios-lances, independente do nível.
- Cancelar resultados antigos, mostrar analisando/erro e distinguir mate e empate.
- Resultado encerrado por acordo/desistência prevalece sobre estimativa do tabuleiro.
- Avaliação derivada, sem alterar formato persistido, jogadas ou serviços remotos.

## Sequência e arquivos

1. Extrair resultado da busca em localEngine.ts e expor análise por ai-player/index.ts.
2. Criar EvaluationBar.tsx e CSS Module com tokens existentes e sem controles novos.
3. Integrar em LocalGamesPage.tsx e CSS sem reduzir prioridade do tabuleiro.
4. Testar pontuação, sinais, término, cancelamento, reanálise/retomada e orientação.
5. Atualizar documentação, validar, revisar, registrar entrega e commit.

## Riscos e não escopo

Busca curta tem horizonte limitado; orçamento e pausas existentes restringem custo.
Análises canceladas não podem sobrescrever a posição nova. Não inclui Stockfish,
linhas de variantes, análise histórica, rede, jogos conectados ou configuração nova.

## Critérios de aceite

- Posição atual, jogadas e retomada produzem avaliação atualizada sem gravar lances.
- Pontuação positiva favorece brancas; negativa, pretas; indicação textual acessível.
- Barra acompanha orientação e trata carregamento, erro, empate e mate.
- Layout nas três resoluções, testes e npm run validate passam.
