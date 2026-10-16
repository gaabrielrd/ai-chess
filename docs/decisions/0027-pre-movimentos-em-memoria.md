# ADR 0027: Pré-movimentos em memória

- Status: aceita
- Data: 2026-10-16

## Contexto

O jogador precisa antecipar recapturas e sequências que não são legais na posição
atual. ChessBoard aceitava somente movimentos legais e ficava bloqueado durante
o turno adversário. O plano foi aprovado na conversa.

## Decisão

Separar projeção de entrada e posição legal. chess projeta intenções por geometria,
preservando identidade de peças desde a posição inicial, incluindo en passant,
roque e promoção reais. A projeção não é Position, não alimenta avaliação nem
capturas e não é persistida. Seu desenho usa as peças existentes e números.

games mantém fila em memória por partida/conta. Cada item ocupa um turno humano;
se for ilegal quando chegar sua vez, cancelar toda a sequência. Reservar um item
antes de enviar e aguardar confirmação do histórico para consumir outro. Uma
jogada humana externa ou divergência de histórico cancela a fila. Metadados de
configuração não são mudança de posição.

No Gemini, a coordenação usa confirmedGame, separado da posição provisória
exibida. Comandos continuam passando por revisão, autorização, legalidade e prazo
transacionais existentes. No local, preservar Web Locks e revisão. Sem contrato
novo de backend ou compensação de latência nos relógios.

Esc limpa fila e seleção em qualquer foco, mantendo comportamento modal. Um
comando enviado continua sujeito à confirmação. Diálogo, oferta e aba oculta
suspendem execução; erro, término ou perda de acesso cancelam. Sair/recarregar
descarta intenções. Não há sincronização da fila entre abas ou dispositivos.

## Consequências

Há uma única coordenação para os dois modos, sem dependência nova. A geometria
permite antecipar destinos atualmente ocupados ou atacados, mas não garante que
a sequência acontecerá. Alterações de posição por outra aba são reconciliadas e
não autorizam duplicar uma jogada. A fila não inclui condições ou variantes.

Plano: [pré-movimentos](../tasks/pre-movimentos.md).

## Integração com arraste

A conciliação solicitada em 2026-10-16 usa a tentativa de movimento existente para
clique, teclado e arraste. No planejamento, origem, peça flutuante e destinos usam
a projeção; na vez humana, consultar movimentos legais. A chave de cancelamento
do gesto inclui a fila. Esc limpa intenções e gesto sem cancelar comando enviado.
