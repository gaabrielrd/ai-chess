# Peças capturadas ao lado dos jogadores

Solicitação de 2026-10-16: listar, ao lado dos nomes, as peças que cada jogador
capturou. Aplicar às partidas Gemini e locais, preservando a geometria do tabuleiro.

## Plano

1. Derivar as capturas ao reproduzir o histórico legal, separadas pela cor de quem capturou.
2. Criar apresentação compacta com os SVGs existentes e labels acessíveis.
3. Inserir nas faixas dos dois jogadores, agrupando por tipo de peça.
4. Testar retomada, orientação, en passant, promoção e atualização da posição.
5. Executar validate, Chromium, revisão e registrar evidências.

## Critérios e limites

A faixa de Você mostra peças adversárias capturadas por você; a do adversário
mostra as capturadas por ele. Sem captura, não há ícone ou espaço extra.
Promoções e en passant vêm do resultado real dos lances; peças ausentes de um FEN
inicial não contam como capturas. Nenhuma nova persistência, dependência, API ou
mudança das regras. Não acrescentar pontuação material ou controles.
