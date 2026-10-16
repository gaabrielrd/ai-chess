# PRD — AI Chess

**Status:** Aprovado pelo usuário em 2026-10-16  
**Última atualização:** 2026-10-16

## 1. Visão do produto

### Problema

O proprietário quer jogar xadrez contra modelos de IA em uma interface própria, comparar modelos e configurações durante a partida e continuar jogos anteriores. O uso será pessoal, com acesso também para membros que ele aprovar. Não foi relatado um fluxo anterior a substituir.

### Proposta de valor

Reunir tabuleiro, histórico, explicações das jogadas e controle do modelo em um aplicativo privado, sem exigir que o jogador descreva posições manualmente em um chat.

### Objetivo da primeira versão

Permitir que um membro aprovado entre com Google, crie uma partida de xadrez clássico contra IA, jogue movimentos legais e retome a partida salva, em português no computador e no navegador móvel.

## 2. Usuários

### Usuário principal

O proprietário do projeto, jogando por interesse pessoal no computador ou celular.

### Usuários secundários

Membros aprovados por administradores pelo painel `/admin`. Usuários com login Google e e-mail verificado podem solicitar acesso. A role administrativa é atribuída por meio confiável fora do aplicativo.

### Usuários não atendidos nesta versão

Visitantes não aprovados não podem jogar com IA; podem solicitar acesso. Pessoas procurando partidas contra outros humanos.

## 3. Jornada principal

1. O usuário abre o site e escolhe entrar com Google.
2. O aplicativo verifica a sessão e a aprovação. Quem não tem acesso vê “Acesso não autorizado”, pode solicitar acesso e acompanhar o pedido, além de sair.
3. O membro vê apenas seus jogos, do último movimento mais recente ao mais antigo, ou uma lista vazia com ação para começar.
4. Ao criar um jogo, escolhe brancas, pretas ou aleatório, um modelo e uma opção de raciocínio suportada. O padrão é `gemini-3.5-flash-lite` com raciocínio padrão do modelo.
5. O tabuleiro aparece à esquerda e o painel de controle/status à direita. Se o usuário joga com pretas, a IA começa.
6. O usuário seleciona uma peça e um destino legal por clique ou teclado. O movimento é validado e salvo; na vez da IA, o painel informa sua atividade.
7. O aplicativo obtém e valida a jogada da IA, salva o movimento com sua explicação e configuração e devolve a vez ao usuário.
8. O usuário pode trocar modelo e raciocínio para a próxima chamada, oferecer/responder a empate, desistir ou sair e retomar mais tarde.
9. Ao terminar, o resultado fica salvo e a partida pode ser consultada. O proprietário da partida também pode excluí-la.

## 4. Escopo da primeira versão

| Capacidade           | Benefício para o usuário      | Limites                                             |
| -------------------- | ----------------------------- | --------------------------------------------------- |
| Login e aprovação    | Acesso privado                | Google; solicitações decididas por administradores  |
| Lista e persistência | Retomar os próprios jogos     | Sem acesso a jogos de outros membros                |
| Xadrez clássico      | Jogar uma partida válida      | Controle de tempo opcional; sem desfazer movimentos |
| Agente configurável  | Escolher modelo e raciocínio  | Somente opções suportadas pela integração           |
| Painel               | Acompanhar execução e jogadas | Explicação curta; sem raciocínio interno            |
| Encerramento         | Registrar resultado           | Regras clássicas, desistência e empate acordado     |

## 5. Requisitos funcionais

### RF-01 — Autenticação e autorização

- **Quem:** visitante ou membro.
- **Interface/gatilho:** entrada no site, login Google e operações protegidas.
- **Entrada:** identidade autenticada e lista de e-mails aprovados no Firebase.
- **Comportamento:** validar identidade, aprovação e propriedade dos dados no backend; proteger também operações de IA.
- **Saída:** lista privada de jogos ou aviso de acesso não autorizado com opção de sair.
- **Exceções:** login cancelado ou falho permite nova tentativa. Revogação de aprovação bloqueia operações protegidas posteriores, inclusive com sessão ainda aberta. Dados já exibidos não podem ser apagados da memória de quem os viu.

### RF-02 — Listar, criar e excluir partidas

- **Quem:** membro aprovado.
- **Interface/gatilho:** lista de jogos, novo jogo e exclusão.
- **Entrada:** cor, modelo e raciocínio; identificador da partida na exclusão.
- **Comportamento:** listar somente jogos próprios em ordem decrescente do último movimento; criar partida com posição inicial; excluir somente partida própria.
- **Saída:** lista atualizada ou tabuleiro da nova partida.
- **Exceções:** lista vazia mantém ação de criação; falha de gravação ou exclusão mostra erro e não confirma sucesso. Partida inexistente ou alheia não expõe conteúdo.

### RF-03 — Operar o tabuleiro

- **Quem:** jogador na própria vez.
- **Interface/gatilho:** seleção de peça e casa por clique, teclado ou arraste com mouse/trackpad.
- **Entrada:** origem, destino e peça escolhida na promoção.
- **Comportamento:** destacar destinos legais e validar a jogada conforme xadrez clássico, incluindo roque, en passant e promoção.
- **Saída:** posição e histórico atualizados após persistência confirmada.
- **Exceções:** movimento ilegal, fora de turno ou em partida encerrada não altera a posição. A promoção oferece dama, torre, bispo e cavalo.

### RF-04 — Executar a vez da IA

- **Quem:** agente do jogo.
- **Interface/gatilho:** turno da IA ou botão “Tentar novamente”.
- **Entrada:** posição, histórico necessário, modelo e raciocínio vigentes para a chamada.
- **Comportamento:** solicitar jogada e explicação curta; validar resposta e legalidade antes de aplicar; fazer até três tentativas automáticas no total por ciclo, inclusive a primeira.
- **Saída:** um único movimento válido e sua explicação, ou erro recuperável com botão de nova tentativa.
- **Exceções:** resposta malformada, movimento ilegal ou falha transitória consome uma tentativa sem modificar o tabuleiro. Após três falhas, aguardar ação do usuário; o botão inicia novo ciclo de até três tentativas. Modelo indisponível gera aviso e permite escolha de outro, sem substituição automática. Acesso revogado interrompe operações protegidas.

### RF-05 — Consultar painel e configurar agente

- **Quem:** membro proprietário do jogo.
- **Interface/gatilho:** abertura da partida e alteração de modelo/raciocínio.
- **Entrada:** seleção dentre modelos configurados e opções suportadas.
- **Comportamento:** mostrar estados “Preparando posição”, “Aguardando modelo”, “Validando movimento” e “Concluído”, tentativas/falhas, histórico, explicações e configuração. Alterações valem para a próxima chamada; a chamada em andamento mantém sua configuração original.
- **Saída:** configuração visível e histórico que identifica o modelo e raciocínio usados em cada jogada da IA.
- **Exceções:** opções não suportadas não são oferecidas. Indisponibilidade não deve ser mascarada. Não exibir raciocínio interno nem apresentar estados locais como telemetria interna do provedor.

### RF-06 — Salvar, retomar e consultar

- **Quem:** membro proprietário do jogo.
- **Interface/gatilho:** movimento, mudança de configuração ou reabertura de partida.
- **Entrada:** estado salvo e revisão atual do jogo.
- **Comportamento:** salvar automaticamente cada movimento e configuração; restaurar posição, turno, histórico, explicações, resultado e eventual proposta de empate. Se fechar na vez da IA, retomar essa vez sem duplicar movimentos.
- **Saída:** partida em andamento utilizável ou partida encerrada em consulta.
- **Exceções:** falha de rede não confirma gravação; respostas antigas ou concorrentes não acrescentam movimentos duplicados nem sobrescrevem posição mais recente.

### RF-07 — Encerrar e negociar empate

- **Quem:** jogador, IA ou regras do jogo.
- **Interface/gatilho:** fim regulamentar, desistência, oferta ou resposta de empate.
- **Entrada:** posição, histórico e decisão de aceitar/recusar.
- **Comportamento:** aplicar regras clássicas completas, registrar resultado e impedir novos movimentos após término. O jogador pode oferecer empate na própria vez; a IA aceita ou recusa. A IA também pode oferecer empate, com botões “Aceitar” e “Recusar”.
- **Saída:** partida encerrada quando houver acordo ou outra condição de término; na recusa à oferta do jogador, continua sendo sua vez de jogar.
- **Exceções:** falha na resposta da IA não equivale a aceitação ou recusa; preservar a proposta e permitir recuperação. Não permitir ofertas ou respostas em partida já encerrada.

## 6. Regras de negócio

- **RN-01:** autenticação Google não implica aprovação. Somente membros aprovados acessam operações protegidas, sempre limitadas aos próprios jogos.
- **RN-02:** cada partida tem um humano e uma IA, cores opostas e brancas começando; aleatório escolhe uma das duas cores.
- **RN-03:** o aplicativo valida as regras independentemente da opinião do modelo. Nenhuma resposta de IA autoriza movimento ilegal.
- **RN-04:** controle de tempo opcional, sem relógio por padrão, e sem desfazer movimentos; ações ficam indisponíveis fora do turno aplicável ou após encerramento.
- **RN-05:** três tentativas automáticas significam três chamadas no total por ciclo, não uma chamada inicial mais três repetições.
- **RN-06:** troca de configuração não altera movimentos anteriores nem uma chamada já iniciada. Respostas para uma revisão superada não podem ser aplicadas.
- **RN-07:** empate por afogamento e posição morta encerra automaticamente; repetição tripla e regra dos 50 movimentos permitem reivindicação pela parte elegível; repetição quíntupla e 75 movimentos encerram automaticamente, respeitada a precedência do mate. Empate acordado exige aceitação explícita.
- **RN-08:** exclusão remove a partida do acesso pelo aplicativo, incluindo histórico e explicações associados; não promete apagar imediatamente backups internos do provedor.
- **RN-09:** os identificadores escolhidos pelo usuário constam da documentação oficial consultada em 2026-10-16; o acesso no projeto e as opções de raciocínio precisam de validação real. A implementação deve verificar disponibilidade e níveis de raciocínio antes de oferecê-los como utilizáveis.

## 7. Dados e arquivos

| Dado/arquivo          | Formato                                                                                        | Origem                         | Obrigatório        | Armazenamento e prazo                                           | Alteração/exclusão                                              | Sensível                               |
| --------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------ | ------------------ | --------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------- |
| Identidade            | UID e e-mail verificado                                                                        | Google/Firebase Authentication | Sim                | Serviço de autenticação durante a existência da conta           | Gestão pelo proprietário no Firebase                            | Dados pessoais; acesso restrito        |
| Aprovação             | E-mail e condição de aprovado                                                                  | Administradores pelo painel    | Sim                | Firebase enquanto autorizada                                    | Administradores aprovam; proprietário pode revogar externamente | Lista privada; sem escrita pelo membro |
| Partida               | Registro estruturado com proprietário, cor, posição, turno, revisão, datas, estado e resultado | Aplicativo                     | Sim                | Firebase até exclusão pelo proprietário da partida              | Atualização autorizada e exclusão                               | Histórico privado                      |
| Movimento             | Sequência, origem/destino, promoção, posição resultante e horário                              | Jogador ou IA validada         | Sim                | Associado à partida                                             | Acrescentado durante o jogo; removido com a partida             | Privado                                |
| Configuração          | Identificador do modelo e raciocínio suportado                                                 | Seleção do usuário             | Sim                | Partida e registro da chamada/jogada                            | Próximas chamadas usam seleção atual                            | Sem segredos                           |
| Explicação e execução | Texto curto, estados, tentativa e erro recuperável                                             | Aplicativo e IA                | Para jogadas da IA | Explicações e estado necessário à retomada associados à partida | Removidos com a partida                                         | Sem cadeia interna de raciocínio       |
| Proposta de empate    | Proponente e estado da resposta                                                                | Jogador ou IA                  | Quando existir     | Associada à partida                                             | Aceitar/recusar; removida com a partida                         | Privada                                |

Importação, exportação e upload de arquivos não fazem parte da primeira versão. A posição e o histórico enviados ao provedor devem conter somente os dados necessários ao jogo, sem lista de membros ou credenciais.

## 8. Integrações e dependências

| Integração/dependência                                    | Finalidade                                    | Comportamento em falha                                                  |
| --------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------- |
| Firebase Authentication com Google                        | Identificação                                 | Aviso e nova tentativa; sem conceder acesso                             |
| Armazenamento e autorização Firebase                      | Jogos privados e lista de aprovação           | Não confirmar operações não persistidas; bloquear acesso não autorizado |
| Firebase AI Logic via `firebase/ai`, Gemini Developer API | Jogada, explicação e decisões de empate da IA | Preservar posição, respeitar tentativas e informar indisponibilidade    |

Modelos solicitados: `gemini-3.5-flash-lite`, `gemini-3.8-flash` e `gemini-4-argon`. Modelo inicial: `gemini-3.5-flash-lite`, com raciocínio padrão. Os três identificadores foram confirmados na documentação oficial em 2026-10-16. Não há lista de níveis inventada nem garantia de acesso no projeto. A configuração pública e o provider App Check Enterprise foram fornecidos; geração real, cotas, regras e proteção de membros continuam pendentes de verificação.

## 9. Interface e estados

| Tela ou componente | Carregando                     | Vazio                            | Sucesso                               | Erro                                  | Sem permissão                  | Navegação por teclado                              |
| ------------------ | ------------------------------ | -------------------------------- | ------------------------------------- | ------------------------------------- | ------------------------------ | -------------------------------------------------- |
| Entrada            | Verificando sessão/aprovação   | Sem sessão: entrar com Google    | Abrir lista                           | Aviso e repetir login                 | Acesso não autorizado e sair   | Botões com foco visível                            |
| Lista              | Buscando jogos                 | Nenhum jogo e ação de criar      | Jogos ordenados                       | Mensagem e repetir consulta           | Bloquear dados e permitir sair | Percorrer e abrir jogos/criação                    |
| Nova partida       | Criando                        | Valores padrão explícitos        | Abrir partida criada                  | Preservar escolhas e tentar novamente | Não criar                      | Seletores e ações acessíveis                       |
| Tabuleiro          | Restaurando posição            | Nova partida usa posição inicial | Peças e destinos legais               | Preservar posição confirmada          | Não exibir dados protegidos    | Selecionar peça/destino e promoção sem mouse       |
| Painel             | Estado e tentativa atual da IA | Sem movimentos no início         | Histórico, explicações e configuração | Erro e ação de recuperação            | Bloquear chamadas              | Seletores e ações de empate/desistência acessíveis |
| Partida encerrada  | Carregando histórico           | Não se aplica: possui posição    | Resultado e consulta                  | Repetir consulta                      | Bloquear dados                 | Consulta e exclusão sem ativar jogadas             |

## 10. Plataformas e distribuição

- **Dispositivos e navegadores:** navegador de computador e celular a partir de 360 px; Chromium com emulação de toque é o alvo automatizado. Android/Chrome e iPhone/Safari exigem verificação manual em aparelho real.
- **Forma de entrega:** site SPA com bundle estático React/Vite e serviços Firebase. Hospedar/publicar não está autorizado nesta entrega de planejamento.
- **Instalação e atualização:** acesso por navegador, sem instalação de aplicativo ou PWA.
- **Uso sem conexão:** não é suportado para login, IA e persistência; mostrar falha/conexão necessária e não simular gravação concluída.

## 11. Restrições e requisitos de qualidade

- **Acessibilidade:** operar login, lista, tabuleiro, promoção e controles por teclado; foco visível, nomes acessíveis e estados textuais além de cor.
- **Idiomas:** somente português, incluindo controles, erros e explicações solicitadas ao modelo.
- **Desempenho:** sem meta numérica específica de Core Web Vitals ou latência da IA nesta versão; informar espera e falhas visivelmente.
- **Privacidade e acesso:** aprovação e propriedade verificadas em fronteira confiável; ocultar botões no navegador não constitui autorização. Sem segredos no frontend.
- **Portabilidade:** aplicação web, com persistência remota para retomada; importação/exportação fora do escopo.
- **Responsividade visual:** manter duas colunas no computador e empilhar tabuleiro e painel em larguras até 1000 px, com rolagem vertical e histórico limitado.
- **Outras restrições:** sem prazo ou teto de gasto definido. Chamadas e repetições podem ser cobradas. Não criar credenciais, reutilizar segredos de outros projetos, ampliar permissões persistentes, comprar serviços ou publicar como parte desta tarefa.

## 12. Critérios de sucesso

| Indicador            | Meta                                                                                  | Como medir                                        | Quando avaliar            |
| -------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------- |
| Jornada principal    | Criar, jogar e retomar uma partida própria preservando posição                        | Teste funcional com membro aprovado               | Aceite da primeira versão |
| Isolamento de acesso | Zero operações protegidas aceitas nos cenários de usuário não aprovado ou jogo alheio | Testes de autorização, incluindo chamadas diretas | Antes de disponibilizar   |
| Integridade do jogo  | Zero movimentos ilegais ou duplicados nos cenários de teste                           | Testes de regras, falhas e retomada               | Cada entrega da partida   |
| Recuperação da IA    | Encerrar cada ciclo falho em até três tentativas automáticas                          | Respostas controladas e falhas simuladas          | Aceite da integração      |

## 13. Critérios de aceite

- **CA-01:** dado login Google aprovado, abrir somente a lista do membro; para não aprovado, mostrar acesso negado sem dados de jogos.
- **CA-02:** ao revogar um membro ou tentar acessar jogo alheio, negar leituras, escritas e operações de IA protegidas, inclusive fora da interface.
- **CA-03:** ao criar partida, aceitar as três opções de cor, iniciar na posição clássica e fazer a IA começar quando o humano tiver pretas.
- **CA-04:** ao listar partidas com movimentos em horários diferentes, ordenar pelo último movimento em ordem decrescente.
- **CA-05:** permitir clique e teclado; rejeitar movimento ilegal/fora de turno e verificar roque, en passant e as quatro promoções.
- **CA-06:** diante de resposta válida da IA, aplicar exatamente um movimento legal e registrar explicação em português, modelo e raciocínio usados.
- **CA-07:** diante de três respostas inválidas ou falhas transitórias, preservar a posição e mostrar “Tentar novamente”; uma resposta válida anterior encerra o ciclo.
- **CA-08:** para modelo indisponível, informar o problema e permitir troca, sem selecionar outro silenciosamente; mostrar apenas raciocínio suportado.
- **CA-09:** ao alterar configuração durante chamada, manter a original nessa chamada e usar a nova na próxima.
- **CA-10:** ao fechar/reabrir durante turno da IA ou receber respostas concorrentes, retomar sem perder movimentos confirmados ou duplicar jogadas.
- **CA-11:** detectar mate, afogamento, posição morta, reivindicações por repetição tripla/50 movimentos e término automático por repetição quíntupla/75 movimentos conforme regras clássicas.
- **CA-12:** ao oferecer empate na vez do humano, aceitação encerra e recusa mantém sua vez; ofertas da IA exibem aceitar/recusar e somente aceitação encerra.
- **CA-13:** desistência registra derrota do humano; partidas encerradas ficam consultáveis sem novas jogadas; exclusão autorizada retira jogo e dados associados do aplicativo.
- **CA-14:** falhas de rede, persistência e autorização mostram estado recuperável ou acesso negado, sem confirmar operação não concluída.
- **CA-15:** verificar o fluxo em português no computador com tabuleiro à esquerda, painel à direita e ações por teclado; os controles de qualidade existentes continuam obrigatórios.

## 14. Não escopo

- Aplicativo nativo, PWA e partidas Gemini offline; modo local segue a ampliação específica.
- Multiplayer humano, desfazer movimentos e análise pós-jogo adicional.
- Gestão de roles, revogação pelo painel, notificações por e-mail, reenvio após rejeição e compartilhamento de jogos.
- Importação/exportação de partidas e upload de arquivos.
- Exposição de raciocínio interno dos modelos ou substituição automática de modelo indisponível.
- Controle financeiro dentro do aplicativo, compras, criação de credenciais e publicação nesta etapa.

## 15. Decisões e motivos

| Decisão      | Escolha                                      | Motivo                                           | Alternativa descartada                                   |
| ------------ | -------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------- |
| Acesso       | Google, solicitações e painel administrativo | Uso pessoal com controle do proprietário         | Concessão automática de acesso sem revisão               |
| Plataforma   | Português no computador e celular            | Preferência aprovada                             | Aplicativos nativos, PWA e outros idiomas fora do escopo |
| IA           | Firebase AI Logic e Gemini Developer API     | Integração solicitada                            | Outro provedor não foi solicitado                        |
| Configuração | Modelo e raciocínio por chamada              | Permitir troca durante o jogo com histórico fiel | Alterar chamada em andamento compromete rastreabilidade  |
| Regras       | Validação independente do modelo             | IA pode propor jogadas ilegais                   | Confiar somente no texto gerado compromete a partida     |
| Template     | Ampliar para autenticação e backend Firebase | Necessário para autorização e persistência reais | Limite original sem backend não atende ao produto        |

## 16. Decisões em aberto

Atualização aprovada em 2026-10-16: geração passa ao backend com callable Functions
e Gemini Developer API, substituindo firebase/ai no navegador. Login, App Check e
Firestore continuam no Firebase. Veja a [ADR 0018](decisions/0018-geracao-gemini-no-backend.md).

Nenhuma. As verificações técnicas de disponibilidade dos modelos, suporte dos níveis de raciocínio e autorização das chamadas permanecem critérios de viabilidade da implementação; não equivalem a suporte confirmado ou configuração do projeto já realizada.

## 17. Ampliação aprovada — modo local de testes

Em 2026-10-16 o usuário autorizou incluir e implementar um modo de testes local, sem modelo conectado. Esta ampliação excepciona a ausência de uso offline somente para esse modo; a versão Firebase continua exigindo conexão, autenticação e aprovação.

- **RF-08:** iniciar explicitamente o modo local sem login ou configuração Firebase, criar partidas nas três opções de cor e jogar contra um motor simples com três dificuldades: Fácil, Médio (padrão) e Difícil. Identificar o motor local e a dificuldade da partida.
- **RF-09:** persistir jogos locais neste navegador, permitir retomada e exclusão, sem enviar ou misturar esses jogos com Firebase. Falhas de gravação não confirmam sucesso; dados corrompidos não são apagados silenciosamente.
- **RN-10:** o computador local usa as mesmas regras clássicas e validação; a dificuldade é persistida por partida. O painel identifica o motor e mantém explícitas as decisões aleatórias de empate, sem atribuir explicações a um modelo externo.
- **RN-11:** ausência/falha de IA real nunca seleciona automaticamente o oponente local. O modo local não concede acesso aos serviços protegidos.
- **CA-16:** sem credenciais e sem chamadas externas, criar, jogar e recarregar preservando posição/histórico; cada movimento do computador pertence ao conjunto de legais.
- **CA-17:** verificar promoção, encerramentos, empate e controles por teclado no modo local, identificando decisões simuladas do adversário.

O plano sequencial está em [desenvolvimento completo](tasks/desenvolvimento-ai-chess.md).

### Ampliação aprovada — motor local

Solicitação de 2026-10-16 substitui o sorteio de jogadas por um motor simples.
Fácil, Médio (padrão) e Difícil são escolhidos antes de criar o jogo e preservados
na retomada. Jogos antigos recebem Fácil e mantêm seu histórico. Busca local
limitada e cancelável, sem chamadas externas ou mudança da negociação de empate.
Critérios adicionais: três níveis visíveis, jogadas legais nas duas cores,
retomada fiel, interface responsiva e respostas antigas descartadas.
Plano: [motor local](tasks/motor-local.md).

### Ampliação aprovada — barra de avaliação

Em 2026-10-16, o usuário solicitou a avaliação da posição atual nas partidas locais.
Mostrar barra orientada como o tabuleiro, vantagem em peões (positivo para brancas,
negativo para pretas), identificação de jogador/computador e estados de análise,
erro, mate e empate. Atualizar após jogadas e retomada, sem consultas externas.
A análise é uma estimativa limitada do motor local, independente da dificuldade.
Plano: [barra de avaliação](tasks/barra-avaliacao.md).

A pedido do usuário em 2026-10-16, a mesma barra passa a estar disponível também
nas partidas conectadas com IA. A estimativa continua sendo calculada pelo motor
local sobre a posição exibida, sem chamadas adicionais ao modelo ou mudanças de
autorização/persistência. Identifica o adversário como IA e acompanha atualizações
e encerramento da partida. Plano: [barra nas partidas IA](tasks/barra-avaliacao-ia.md).

## Solicitações de acesso e administração

Ampliação solicitada em 2026-10-16, conforme o
[plano de acesso](tasks/solicitacoes-acesso-painel-admin.md) e a
[ADR 0022](decisions/0022-solicitacoes-acesso-admin.md).

- Usuário Google com e-mail verificado pode enviar explicitamente uma solicitação
  e consultar somente o próprio pedido. Um pedido por e-mail, vinculado ao UID,
  transita de pendente para aprovado ou rejeitado, sem reenvio após decisão.
- Administradores são identificados por `role: "admin"` no próprio documento de
  membro. O painel lista por situação, com pendentes por padrão e 20 registros
  por página, e exige confirmação para decidir.
- Aprovação atualiza pedido e permissão na mesma transação, preservando demais
  campos; a interface do usuário acompanha a decisão sem novo login. Rejeição
  não revoga um membro aprovado por outro caminho: esse caso gera conflito.
- As decisões registram data do servidor e UID do responsável. Decisões repetidas
  são idempotentes; decisões opostas geram conflito. O cliente não grava roles,
  aprovação ou solicitações diretamente.
- Role administrativa libera o painel, mas não dispensa aprovação para jogar nem
  permite acesso a jogos alheios. Remover a role bloqueia novas operações e limpa
  a interface administrativa; dados já visualizados não podem ser recuperados.
- Aceite: testar solicitações duplicadas, decisão concorrente, acesso direto,
  preservação de campos, paginação, rejeição sem reenvio, atualização de aprovação,
  revogação de role, falhas de rede e operação por teclado.

## Controle de tempo (ampliação de 2026-10-16)

Plano: [controle de tempo](tasks/controle-de-tempo.md). A criação local e Gemini
oferece Sem controle de tempo (padrão em toda criação), Bullet 1+0 e 2+1,
Blitz 3+0/3+2/5+0/5+3, Rapid 10+0/10+5/15+10 e Clássico 30+0/30+20/60+0.
O primeiro número representa minutos por jogador e o segundo, segundos de
incremento após cada lance válido. O controle não muda depois da criação.

Brancas começam quando a criação é confirmada. Somente o lado ativo consome
tempo; jogadas inválidas, ofertas e recusas de empate não geram incremento nem
trocam o relógio. Promoção, confirmações, processamento/erro da IA e fechar ou
sair da página não pausam. Ao atingir zero, o lado ativo perde, inclusive a IA,
sem exceção por material do adversário; resultados anteriores permanecem finais.
Lances recebidos no instante do prazo ou depois dele não são aplicados. Essa regra de produto
difere da exceção da FIDE 6.9, conforme a
[ADR 0023](decisions/0023-controle-de-tempo.md).

Critérios: relógios independentes e visíveis nas faixas dos jogadores; retomada
sem recuperar tempo; incremento e resultado únicos entre abas; migração de
partidas antigas para sem relógio; validação de tempo no backend para partidas
conectadas, sem confiar em saldos enviados pelo navegador.

## Personalização visual (ampliação de 2026-10-16)

Plano aprovado na conversa: escolher independentemente conjunto de peças, tema
do site e paleta do tabuleiro, com preview de toda opção e prévia combinada.
Personalização abre pelo menu da conta; visitantes e jogadores locais usam uma
ação no header, sem ativar Firebase. Não exige aprovação para mudar aparência.

Catálogo: peças Original, Geométrico e Clube; site Grafite, Oceano e Ameixa;
board Ardósia, Madeira, Floresta e Areia. Os padrões preservam a identidade atual.
Os novos conjuntos são vetores originais criados no repositório.

Aplicar salva neste navegador e atualiza todas as rotas, peças capturadas e
promoção. Cancelar, fechar e Esc descartam o rascunho. Restaurar padrão também
exige Aplicar. Falha de gravação mantém o modal aberto sem confirmar sucesso.
As preferências são do navegador, compartilhadas entre contas que o utilizem,
e não são apagadas ao sair. Não há sincronização pela conta nem entre dispositivos.
Outras abas acompanham gravações; um rascunho aberto permanece independente e
sua aplicação explícita prevalece sobre a configuração anterior.

Critérios: previews fiéis das 36 combinações, persistência após recarregar,
tratamento de dados inválidos sem apagamento silencioso, teclado, foco contido,
contraste de texto AA e geometria do board nas três resoluções. Posição, histórico,
configuração da IA e relógios não são alterados pela personalização; abrir o
modal não pausa a partida. Geração dentro do site, upload e catálogo remoto de
assets ficam fora do escopo.

## Avaliação progressiva (ampliação de 2026-10-16)

A pedido do usuário, continuar a busca da avaliação enquanto a posição não muda,
publicando somente profundidades completas e preservando a pontuação anterior.
A profundidade concluída aparece abaixo da pontuação como Prof. N e também
no tooltip/texto acessível. Antes do primeiro resultado, mostrar Prof. …; sem
nível válido, Prof. —. Partidas encerradas não mostram a linha. O
cálculo é local, em Web Worker, tanto no modo local quanto Gemini, independente
do nível do adversário e sem comandos, gravações ou chamadas à IA.

Suspender com aba oculta e retomar a mesma busca. Cancelar em novo lance, término
ou saída da tela, descartando respostas antigas. A busca vai de 1 a 64 meios-lances
ou até posição terminal/mate comprovado; não há garantia de atingir o limite nem
de força certificada. Erros preservam a última estimativa e informam falha.
Plano: [avaliação progressiva](tasks/avaliacao-progressiva.md).

## Arrastar para mover (ampliação de 2026-10-16)

Nas partidas locais e Gemini, o jogador pode arrastar uma peça própria até uma
casa legal, sem seleção prévia. O gesto destaca destinos e acompanha o ponteiro
com o conjunto de peças escolhido. Soltar em destino inválido, na origem ou fora
do tabuleiro não joga. Esc, perda de foco, aba oculta, cancelamento do ponteiro,
mudança da posição, orientação ou bloqueio interrompem o arraste.
Promoção exige escolha no diálogo existente. Cliques e teclado continuam
funcionais; os relógios não pausam. Cada soltura válida solicita um único lance
pelo fluxo de persistência existente. Suporte mobile segue a ampliação da ADR 0028.
A integração abaixo acrescenta o uso do arraste para pré-movimentos.

## Pré-movimentos (ampliação de 2026-10-16)

Plano aprovado: [pré-movimentos](tasks/pre-movimentos.md). Nos modos local e
Gemini, permitir enfileirar várias jogadas próprias durante o turno adversário,
inclusive destinos ocupados, caminhos bloqueados e rei em casas atacadas na
posição atual. As intenções são tentadas em ordem, uma por turno humano;
legalidade é obrigatória na execução. Se o próximo item for ilegal, cancelar
a sequência e explicar. Não aguardar indefinidamente por uma condição.

Esc limpa seleção e toda a fila, inclusive em diálogos, preservando foco e
fechamento. Não desfaz comandos já enviados. Promoção exige escolha antecipada.
A fila é temporária e não altera histórico, avaliação ou peças capturadas.
Relógios seguem correndo. Sem variantes condicionais, edição individual,
persistência da fila ou gestos diferentes do arraste existente.

## Ampliação: suporte mobile

Plano aprovado na conversa em 2026-10-16, substituindo a exclusão anterior de
mobile. Inclui home, conta, bibliotecas, partida local/Gemini, personalização e
administração no navegador; não inclui aplicativo nativo, PWA ou novos modos.

- **RF-M01:** jogar e planejar pré-movimentos por toques em origem/destino,
  com promoção explícita e cancelamento pela ação Limpar fila, sem teclado.
- **RF-M02:** navegação, relógios, avaliação, confirmações, justificativas e
  retomada permanecem disponíveis no layout compacto, sem alterar prazos ou segurança.
- **CA-M01:** não há rolagem horizontal em 360, 390, 430 e 768 px, nem em
  paisagem 844 × 390; tabuleiro quadrado com todas as casas e painel abaixo.
- **CA-M02:** controles de toque têm alvo mínimo de 44 px; casas do tabuleiro
  seguem a divisão da largura disponível em oito colunas. Campos usam texto de 16 px.
- **CA-M03:** diálogos cabem na altura dinâmica; ações permanecem acessíveis
  e o corpo rola sem perder modalidade e retorno de foco.
- **CA-M04:** preservar testes e dimensões desktop de 1280 × 720, 1366 × 768
  e 1440 × 900; não duplicar lances por gestos, retomada ou mudança de orientação.
- **CA-M05:** validação em aparelho real de login Google/App Check, teclado
  virtual e bloqueio/retomada permanece distinta da emulação automatizada.
