# Pré-movimentos

Plano aprovado na conversa em 2026-10-16, com implementação autorizada.

## Objetivo e requisitos

Permitir uma fila de intenções nos modos local e Gemini, incluindo recapturas
antecipadas e sequências do rei. Aceitar geometria de movimentos ainda ilegais:
destinos ocupados, caminhos bloqueados e casas atacadas. Cada item corresponde
ao próximo turno humano; não aguarda uma condição indefinidamente.

Projetar somente para entrada e identificação das peças. Nunca usar a projeção
como histórico legal, avaliação ou fonte de capturas. Promoção exige escolha.
Executar no máximo um item por turno humano, na posição confirmada, pelo mesmo
comando de uma jogada manual. Se o primeiro item for ilegal, cancelar toda a fila.

Esc limpa seleção e fila em qualquer foco, inclusive dentro de diálogo, sem
desfazer comandos já enviados. Ofertas, diálogos e aba oculta suspendem execução.
Falhas, término, perda de acesso e divergência cancelam a fila. Recarregar, sair
e trocar partida/conta descartam as intenções. Relógios continuam correndo.

## Tarefas sequenciais

1. Criar projeção pura em chess, com identidade e geometria das peças.
2. Adaptar ChessBoard para planejar, promover e identificar a fila.
3. Criar coordenação em games e integrar persistência local.
4. Expor posição confirmada e integrar a partida Gemini.
5. Testar ordem, recaptura, rei, cancelamento e concorrência.
6. Verificar Chromium, acessibilidade, temas e geometria.
7. Executar validate, revisar diff e registrar a entrega.

## Riscos e mitigação

- Projeção confundida com posição real: indicadores numerados e texto separado.
- Confirmações duplicadas: reservar item antes do envio e conferir histórico.
- Peça diferente na mesma casa: conferir identidade original na execução.
- HTTP perdido: aguardar reconciliação; não reenviar automaticamente.
- Relógio expirado: manter conferência de prazo sob lock/transação existente.

## Critérios de aceite

- Recapturar uma peça cuja captura adversária ainda não aconteceu.
- Enfileirar várias jogadas da mesma peça a partir de seus destinos projetados.
- Aceitar fuga de rei atualmente ilegal, exigindo legalidade na execução.
- Executar somente um item por turno e cancelar a sequência inválida.
- Esc impedir todos os envios ainda não iniciados.
- Preservar confirmação remota, revisões, relógios e isolamento local.
- Não gravar projeções nem alterar avaliação, capturas ou histórico.
- Preservar teclado, diálogos, temas e as três resoluções de computador.

## Não escopo

Ramificações condicionais, edição individual, persistência da fila e arrastar peças.
Sem dependências, alteração do backend, regras Firebase ou publicação remota.

## Integração com drag to move aprovada em 2026-10-16

Pedido: enviar para master conciliando com drag to move. Preservar os dois
históricos e unificar tentativa de clique/teclado/arraste. Arraste na vez adversária
enfileira pela geometria; na vez humana mantém legalidade. Incluir a projeção na
chave de cancelamento do gesto e usar peças projetadas no arraste sucessivo.
Atualizar os testes da espera remota para enfileirar sem gravar e cobrir promoção,
recaptura, orientações e Esc. Executar validate e a suíte Chromium antes de enviar
master, sem deploy de Firebase ou alteração de dependências.
