# ADR 0025 — Avaliação progressiva em Web Worker

- Status: aceita pela solicitação na conversa
- Data: 2026-10-16

## Contexto

A avaliação fazia busca curta de até dois meios-lances e parava. O usuário pediu
continuar aprofundando a árvore enquanto não houver um novo movimento, mantendo
a interface utilizável e as regras do adversário local.

## Decisão

Reutilizar a busca negamax/alfa-beta em worker dedicado por posição lógica.
Publicar cada profundidade completa de 1 a 64 meios-lances e parar antes em
mate comprovado ou posição terminal. Os orçamentos antigos continuam valendo
para engineMove e analyzePosition; somente deepenPosition no worker usa a busca
estendida. Contadores de repetição descartam entradas de ramos desfeitos cuja
contagem chegou a zero.

O cliente termina o worker ao cancelar, sair ou encerrar a partida, confere
AbortSignal e rejeita respostas antigas. visibilitychange suspende e retoma a
mesma busca em checkpoints cooperativos. Falhas mantêm o último nível completo
com indicação de indisponibilidade. A barra informa profundidade no tooltip/texto
acessível, mantendo escala, animação e continuidade existentes.

## Consequências

A análise não bloqueia a thread da interface nem produz jogadas, gravações ou
chamadas remotas. Consome CPU enquanto a aba está visível; níveis profundos podem
demorar e não há promessa de chegar a 64 ou de precisão certificada. Worker
indisponível é erro explícito, sem mudar adversário ou integração. Não inclui
novo motor, dependências, cache de transposições ou variantes de análise.
