# Controle de tempo nas partidas

Plano preparado em 2026-10-16. Esta tarefa cobre controle de tempo opcional na
criação, relógios independentes e encerramento automático por tempo esgotado.

## Contexto e objetivo

A documentação atual descreve partidas sem relógio. O modo local está
implementado e existe uma implementação de partidas Firebase em andamento no
workspace. O plano contempla ambos; a integração conectada depende da conclusão
desse fluxo e deve ser ajustada ao contrato final, sem sobrescrever seu trabalho.

## Controles de tempo

Oferecer presets fixos agrupados por categoria:

| Categoria             | Opções             |
| --------------------- | ------------------ |
| Sem controle de tempo | Padrão             |
| Bullet                | 1+0, 2+1           |
| Blitz                 | 3+0, 3+2, 5+0, 5+3 |
| Rapid                 | 10+0, 10+5, 15+10  |
| Clássico              | 30+0, 30+20, 60+0  |

`3+2` significa três minutos por jogador, mais dois segundos após cada lance
válido, conforme a [convenção explicada pelo Chess.com](https://support.chess.com/en/articles/8584509-how-do-time-controls-work-on-chess-com).

As categorias variam entre plataformas. Adotar a
[classificação do Lichess](https://lichess.org/faq#time-controls), que considera
tempo inicial mais 40 incrementos. A tabela é uma seleção inicial de presets
usuais, sem pretensão de ordenar popularidade. Fontes consultadas em 2026-10-16.

## Requisitos e suposições

- Cada criação começa em **Sem controle de tempo**, independentemente da escolha
  anterior.
- O controle escolhido não pode mudar depois da criação.
- O relógio das brancas começa quando a criação é confirmada; não haverá primeiro
  lance gratuito.
- Apenas o lado que tem a vez consome tempo.
- Um lance válido desconta o tempo gasto, aplica o incremento uma única vez e
  inicia o relógio adversário.
- Lances inválidos não trocam o turno nem geram incremento.
- Promoção, diálogos, propostas de empate e erros não suspendem a contagem. Uma
  proposta de empate não transfere o relógio para o destinatário.
- Sair da tela, atualizar, trocar de aba ou fechar o navegador não pausa a partida.
- Ao atingir zero, o lado ativo perde, seja humano ou computador. Nenhuma jogada
  posterior pode alterar o resultado.
- Partidas encerradas congelam os dois relógios.

Seguir a regra solicitada de derrota por tempo. Isso difere da
[regra FIDE 6.9](https://handbook.fide.com/chapter/E012023), que prevê empate quando
o adversário não pode produzir mate por qualquer sequência legal. Registrar essa
decisão explicitamente na documentação do produto.

## Proposta técnica

Concentrar catálogo, estado e cálculos do relógio em `games`, preservando as
interfaces públicas das features.

Persistir configuração, saldo de cada cor e instante de início do turno. Calcular
o tempo por diferença entre instantes; o temporizador da interface apenas
atualiza a exibição, evitando depender de callbacks que o navegador pode atrasar.

### Modo local

- Integrar criação, jogadas, encerramento e retomada ao repositório existente.
- Conferir tempo e revisão dentro do Web Lock antes de confirmar alterações.
- Reconciliar expiração ao abrir a lista, retomar a partida e retornar à aba.
- Migrar partidas antigas para sem controle de tempo, preservando dados inválidos.
- Preservar isolamento do modo local, sem inicializar Firebase.

### Firebase

- Usar horário do servidor e transações como autoridade.
- Receber somente o identificador do preset; nunca confiar em saldos enviados pelo
  cliente.
- Conferir expiração antes das ações e depois da geração da IA.
- Descartar respostas tardias e impedir resultado ou incremento duplicado.
- Persistir o prazo para reconciliar partidas mesmo sem cliente conectado. A
  perda vale no instante do prazo; a gravação pode ocorrer na próxima
  reconciliação.
- Manter identidade, aprovação e propriedade verificadas no backend.

### Interface

Adicionar o `Select` local com label de controle de tempo na criação. Exibir os
relógios nas faixas dos jogadores, identificar o turno ativo e apresentar o
resultado Tempo esgotado. Seguir tokens, CSS Modules e acessibilidade existentes,
mantendo o tabuleiro prioritário e a rolagem do histórico dentro do painel.

## Tarefas sequenciais

1. Atualizar o escopo documental que hoje exclui relógios e registrar as decisões
   sobre contagem e derrota. Atualizar `AGENTS.md` se uma regra for criada ou
   revogada.
2. Criar catálogo e funções puras de cálculo, troca de turno e expiração, com
   tempo injetável para testes.
3. Evoluir persistência e migração local.
4. Integrar o relógio ao fluxo local e ao oponente aleatório.
5. Integrar comandos e persistência conectados após estabilizar a implementação
   Firebase em andamento.
6. Adicionar seleção e relógios à interface, preservando os estados de dados,
   teclado, foco e contraste.
7. Executar testes, `npm run validate` e E2E; revisar o diff e registrar a entrega
   em `docs/entregas`. Executar também `npm run test:rules` se regras ou
   configuração Firebase forem alteradas, somente no projeto `demo-ai-chess`.

## Critérios de aceite e testes

- Todas as opções criam partidas com configuração correta; o padrão permanece sem
  relógio.
- Somente o jogador ativo perde tempo; incremento ocorre uma vez por lance.
- Jogada recebida no prazo ou depois dele perde para a expiração; mate confirmado
  antes do prazo permanece definitivo.
- Fechar ou recarregar não recupera tempo nem reinicia saldos.
- Promoção, empate, falhas e respostas tardias do computador não permitem pausa.
- Abas concorrentes não duplicam jogadas, incrementos ou encerramentos.
- Partidas antigas continuam funcionando sem controle de tempo.
- Relógios mantêm acessibilidade e o tabuleiro prioritário nas três resoluções já
  testadas: 1280 × 720, 1366 × 768 e 1440 × 900.
- Chamadas diretas ao backend não conseguem alterar saldos, contornar expiração ou
  operar partidas sem autorização.

Cobrir cálculos e limites com tempo controlado nos testes; complementar com
testes de persistência/migração, componentes, concorrência e E2E no Chromium.
Preservar os limites de cobertura existentes.

## Não escopo

- Controles personalizados.
- Correspondência.
- Delay Bronstein e controles por etapas.
- Novos modelos de IA, multiplayer ou reformulação visual.
- Publicação remota automática.

## Riscos e pontos de atenção

- O modo local depende do relógio e armazenamento do dispositivo; proteção contra
  manipulação exige autoridade do backend.
- Timers em segundo plano podem atrasar: os instantes persistidos devem determinar
  a expiração, e não a quantidade de ticks recebidos.
- Fechar a tela interrompe a execução local do oponente, mas não pode interromper
  sua contagem; a retomada precisa conferir expiração antes de jogar.
- A latência, as tentativas e as falhas da IA consomem o tempo do lado ativo.
- Falhas de persistência devem manter feedback de erro sem confirmar resultado
  salvo nem conceder tempo adicional.
- A implementação Firebase em andamento pode alterar os pontos de integração;
  conferir seus contratos antes de iniciar este incremento.

## Estado deste documento

Implementado em 2026-10-16. Decisões registradas na
[ADR 0023](../decisions/0023-controle-de-tempo.md). A evidência de funcionalidades,
testes e validações fica na [entrega](../entregas/2026-10-16-controle-de-tempo.md).
