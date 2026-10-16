# Experiência de jogo Gemini

Plano aprovado na conversa em 2026-10-16. Escopo: partida Gemini no desktop.

## Objetivo e requisitos

Dar destaque ao tabuleiro e ao histórico, com estados compactos perto dos jogadores.
Processamento usa animação SVG funcional no ícone do modelo; salvamento é separado
do turno e só confirma sucesso após resposta do servidor. Falhas mantêm recuperação.
Configuração abre ao clicar no modelo acima do tabuleiro. Justificativas aparecem
em tooltip no lance da IA, com metadados históricos. Ofertas de empate usam modal;
fechar uma oferta recebida não a recusa. Remover Teclado e conexão da lateral.

## Sequência

1. Separar apresentação de turno/processamento e salvamento dos dados já reconciliados.
2. Mover GameAiSettings para Dialog, com rascunho cancelável e falhas recuperáveis.
3. Substituir detalhes de justificativas por tooltip acessível e sem corte no scroll.
4. Confirmar ofertas e responder às recebidas via Dialog, sem duplicação ou empilhamento.
5. Limpar a lateral, verificar geometria, teclado, animação e movimento reduzido.
6. Executar validate, E2E, revisão do diff e registrar a entrega.

## Suposições e não escopo

Reutilizar estados, catálogo e comandos existentes. Nenhuma dependência, alteração
de regras, schema Firestore, novo modelo, chamada de IA ou publicação é necessária.
O modo local e os atalhos existentes permanecem. Reivindicar empate por regra é
uma ação distinta de oferecer empate.

## Critérios de aceite

- Status não mantém processamento após posição confirmada, mesmo com HTTP pendente.
- Salvo exige sincronização confirmada e ausência de operação pendente/falha.
- Configuração cancelável; aplicação preserva a geração em andamento e o histórico.
- Tooltip por hover, foco e clique, fechável por Esc, com dados do lance correto.
- Oferta cancelável sem envio; oferta recebida pode ser fechada e reaberta.
- Não há detalhes de justificativas, configuração ou ajuda permanente na lateral.
- Animações cessam com movimento reduzido; foco/atalhos e geometria preservados.

## Riscos e validação

Evitar confundir geração com gravação; manter os testes de reconciliação existentes.
Evitar tooltip recortada, inacessível ou coberta por modal: usar popover na top layer
e testar no Chromium. Evitar empilhar oferta recebida e configuração. Testes React
cobrem falhas e comandos; fixture E2E usa serviço injetado e fica fora do build normal.
