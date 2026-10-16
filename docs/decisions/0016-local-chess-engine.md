# 0016 - Regras e persistência do modo local

- **Status**: Aceito no plano autorizado
- **Data**: 2026-10-16

## Contexto

O usuário solicitou um modo local sem IA conectada, com movimentos aleatórios legais. Ele deve permitir testar a aplicação sem credenciais e reutilizar as regras do produto.

## Decisão

Adicionar `chess.js` 1.4.0, dependência com tipos próprios, para validação, geração legal e reconstrução da posição. A base existente não tem motor de xadrez; reimplementar roque, en passant e legalidade aumentaria o risco sem benefício para o produto. Não adicionar biblioteca de tabuleiro: componentes do kit não representam as 64 casas e a seleção acessível de peças, então o tabuleiro específico usa botões nativos e CSS Modules com tokens. Controles e estados usam o kit.

Distinguir na camada de domínio os empates reivindicáveis por repetição tripla/50 movimentos dos automáticos por repetição quíntupla/75 movimentos; mate tem precedência. Não usar `isGameOver` da dependência como decisão completa, pois mistura condições reivindicáveis e automáticas.

Persistir somente dados locais no catálogo versionado `ai-chess:local:v1`, atrás de um serviço. Usar Web Locks e revisões para serializar gravações entre abas. Sem suporte a bloqueio, recusar gravação em vez de prometer proteção inexistente. Não apagar dados inválidos ou incompatíveis. O modo local é identificado e não autentica nem chama Firebase.

## Consequências

Novos testes de regras, interface, falhas de armazenamento e concorrência acompanham a implementação. O oponente aleatório é substituível por contrato de serviço; sua explicação é factual, sem simular análise de modelo. O modo local não sincroniza dados com a versão Firebase e não contorna suas regras de autorização.
