# Interface do AI Chess

O sistema visual é local, escuro e compacto. A reconstrução aprovada substitui
integralmente a identidade Vitru, TheMix, Archivo e o pacote de UI anterior.
A referência interativa fica em `/styleguide`.

## Base e imports

`src/main.tsx` importa `src/styles/global.css` uma vez. Esse arquivo carrega
`src/styles/tokens.css`, fonte de verdade de cores, escalas, raios e movimento.
O documento declara `data-theme="dark"`. Fontes são as de sistema; nenhum arquivo
ou serviço de fontes é necessário.

Importe componentes pelo entrypoint `@/shared/ui`. O kit local contém `Button`,
`Card`, `PageHeader`, `Alert`, `Input`, `Select`, `Dialog`, `LoadingState`,
`EmptyState` e `ErrorState`. Crie outros somente quando existir uso concreto.
Estilos ficam no CSS Module correspondente. Ícones de ações vêm de `lucide-react`
com `icon` e, quando necessário, `icon-sm`. As silhuetas SVG do xadrez são assets
do domínio, não uma biblioteca adicional de ícones.

## Direção e densidade

- Fundo grafite, texto claro e destaque verde-água. Cores literais só em tokens.
- Texto principal de 14 px, auxiliar de 12–13 px e controles de 34 px.
- Espaçamentos de 4, 8, 12, 16 e 24 px; raios de 8, 12 e 16 px.
- Vidro discreto no cabeçalho, painel e diálogos. `@supports` aplica transparência
  e `backdrop-filter`; sem suporte, as mesmas superfícies são opacas.
- Tabuleiro opaco, quadrado e contrastante. Coordenadas ficam nas bordas externas.
- Hover e foco são curtos; `prefers-reduced-motion` remove as transições.
- Sem fontes remotas, animação contínua decorativa ou dependência de WebGL.

## Tela de partida

O cabeçalho tem 48 px, links Partidas locais/Jogar com Gemini e login ou perfil
no final. A foto tem border-radius de 50%; o menu contém e-mail e saída.
A rota /styleguide continua disponível diretamente, sem item Interface no header. A partida usa duas colunas: tabuleiro e painel de 320 px.
O tabuleiro é limitado pela largura e altura úteis da janela e por 760 px. Em
1366 × 768 ele mede 588 px; em 1280 × 720, 540 px; em 1440 × 900, 720 px.
As faixas dos jogadores ficam acima e abaixo. Nos dois modos, o painel contém
navegação, histórico em colunas e ações de empate, desistência e exclusão. O histórico é uma
região rolável por teclado, com último lance destacado e visível automaticamente.
Em janelas com altura inferior a 620 px, a página admite rolagem para preservar
um tabuleiro legível. Em telas até 1000 px aplica-se a composição mobile descrita abaixo.

Nas partidas locais e conectadas, a barra de avaliação fica à esquerda do tabuleiro, com a
mesma altura das casas. Usa os tokens das peças para as faixas clara e escura,
acompanha a orientação e exibe pontuação em peões abaixo. O meter fornece texto
acessível, além de tooltip com jogador/cor em vantagem; carregamento, falha e
resultados encerrados têm estados próprios. A barra não reduz as dimensões
contratadas do tabuleiro nas três resoluções de referência.

Nas partidas Gemini, nome e ícone do modelo acima do tabuleiro abrem Configurar IA
em Dialog. No modo local, a mesma faixa identifica o motor e sua dificuldade fixa. Uma animação SVG funcional no ícone indica processamento e para assim
que a posição confirmada muda o turno; movimento reduzido usa o desenho estático.
Turno/resultado ficam na faixa superior, e salvamento na faixa inferior, sempre
com texto e ícone. A lateral contém navegação, histórico e ações, sem a seção
Teclado e conexão. O modo local segue a mesma composição e animação, com status
do motor e salvamento no navegador; a ajuda sobre isolamento fica na biblioteca.
Falhas têm recuperação explícita e confirmações locais aguardam a gravação antes
de fechar, mantendo erro e recuperação no modal quando a operação falha.

Justificativas aparecem em tooltip nos lances da IA com explicação disponível.
Hover, foco ou clique abrem; Esc e saída fecham. O popover usa top layer, limites
da janela e metadados do lance, preservando a leitura com histórico rolável.
Ofertas usam Dialog; fechar uma oferta recebida mantém a ação para reabri-la.
Configuração e oferta recebida não empilham modais.

Seleção, destinos legais, último lance e xeque possuem tratamentos diferentes.
Brancas e pretas usam SVGs locais com preenchimento e contorno contrastantes;
a leitura não depende de caracteres Unicode ou da fonte instalada.

## Acessibilidade e estados

- Contraste de texto mínimo AA; cor não substitui informação textual.
- Labels associados aos campos e mensagens de erro conectadas por descrição.
- Foco visível e link para pular a navegação.
- Tabuleiro com navegação por setas, Enter e Esc; as setas não atravessam bordas.
- Promoção e confirmações usam `dialog.showModal()`: foco contido, Esc para
  cancelar e retorno ao controle de origem. Desistência e exclusão exigem confirmação.
- Informações de modo local e limitações da versão conectada permanecem explícitas.
- Carregamento, vazio, erro, sucesso e acesso negado continuam presentes.

## Verificação

`npm run check:styleguide -- --strict` verifica tokens locais, componentes,
cores literais, Lucide e ausência do kit anterior. `npm run validate` aplica
essa checagem em modo estrito. Os testes Chromium verificam o tema, o diálogo e
a partida nas três resoluções contratadas. A regressão visual usa referências
novas da partida e da referência do sistema por plataforma; as imagens anteriores
à reconstrução não representam o contrato atual.

## Conta e bibliotecas

O header apresenta Jogar com Gemini e a ação de login ao final. A conta usa foto
circular de 28 px (iniciais quando ausente), nome e menu com e-mail/saída. O menu
fecha ao clicar fora ou pressionar Esc; setas acessam a saída e Esc retorna foco.
Interface sai da navegação; /styleguide permanece acessível pelo endereço.

As bibliotecas Gemini e local usam linhas densas com identificação, estado, data
e retomada. Nova partida abre Dialog; durante criação, fechamento e nova submissão
ficam bloqueados. O modo local mantém exclusão confirmada e ajuda recolhível.

Select preserva o controle nativo e usa appearance: base-select com picker
personalizado no Chromium atualizado (135+). O popup usa tokens escuros, foco,
seleção e hover; fica na top layer inclusive dentro do Dialog. Navegadores sem
suporte usam seletor nativo funcional. Não há biblioteca adicional. Referências:
[Chrome](https://developer.chrome.com/blog/a-customizable-select) e
[MDN](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Customizable_select).

Jogar com Gemini mostra login ou Meus jogos. A biblioteca usa modelo, cor e lances;
o painel de testes foi removido. A criação consulta o catálogo validado do backend.
O styleguide inclui um Select dentro do diálogo para testar sobreposição e teclado.

## Administração

Contas com role admin confirmada pelo servidor recebem o link Administração no
header. `/admin` usa uma lista compacta com e-mail, data, situação e decisões,
filtro rotulado e paginação. Confirmações usam Dialog local com Esc, foco contido
e retorno ao controle de origem; salvamento bloqueia repetição e fechamento.
A tela limpa os pedidos ao perder a permissão e apresenta acesso negado.

## Peças capturadas

As faixas dos jogadores mostram as peças adversárias capturadas por cada um,
ao lado do nome, tanto no modo local quanto Gemini. Usam os SVGs do tabuleiro,
agrupados por tipo, com sobreposição leve de 4 px em uma linha compacta, sem alterar sua altura
ou o tamanho do tabuleiro. A lista vazia não ocupa espaço. Labels e título
identificam as peças e sua cor. O histórico legal é a fonte das capturas,
incluindo en passant e peças promovidas; não há campo adicional salvo.

Nos dois modos, o indicador de turno/processamento fica centralizado no espaço
entre a identificação/capturas do oponente e a cor, preservando a leitura dos nomes.

## Relógios de partida

Nova partida local e Gemini inclui Select rotulado Controle de tempo, com Sem
controle de tempo como padrão. As opções mostram categoria e notação minutos +
segundos de incremento. O formulário explica que sair não pausa o relógio.

Cada faixa de jogador mostra seu relógio com dígitos tabulares e tokens locais.
A cor ativa tem destaque e ícone Play, sem depender apenas da cor. O role timer
identifica brancas/pretas e tempo restante; aria-live off evita anunciar cada tick.
O resultado Tempo esgotado usa o estado da partida existente. Os relógios não
alteram a altura das faixas nem as dimensões do tabuleiro nas três resoluções
contratadas. Partidas sem controle não exibem relógios.

## Home do AI Chess

A entrada pública apresenta a marca e duas opções equivalentes: Jogar localmente
e Jogar com Gemini. Cada superfície é um link completo com título e descrição
acessíveis, foco visível e hover discreto. A seta respeita movimento reduzido.
O texto distingue dados no navegador de partidas na conta e explica login Google
e solicitação de acesso, sem expor termos internos como jogos Firebase.
A composição cabe no primeiro viewport nas três resoluções de referência.

## Prévia de partida

Hover ou foco no link de uma partida local ou Gemini abre tooltip de até 360 px,
limitada à janela e na top layer. Mostra o tabuleiro salvo com a cor do jogador
embaixo, coordenadas externas e indicação do turno. A imagem possui descrição
acessível das peças; não há controles interativos dentro da tooltip. É possível
mover o ponteiro para a prévia sem fechá-la; Esc fecha e preserva o foco no link.
Carregamento e indisponibilidade têm mensagens próprias, sem impedir a navegação.

## Personalização

A identidade escura continua compacta, com variantes Grafite (padrão), Oceano e
Ameixa. Cores literais permanecem exclusivamente em tokens.css. Cada seletor
`data-theme` declara a paleta completa do site; `data-board` seleciona Ardósia
(padrão), Madeira, Floresta ou Areia, independentemente do site. Tokens de peças
continuam claros/escuros com contornos contrastantes; cores do board não mudam
as faixas da avaliação. O verificador estrito exige as paletas de cada opção do
catálogo, além das regras anteriores. `/styleguide` oferece acesso ao modal.

Personalização usa Dialog local largo com cabeçalho/ações fixos e conteúdo com
rolagem quando necessário. À esquerda ficam opções com Button e aria-pressed;
cada uma tem miniatura e seleção indicada com Check decorativo. À direita, a
prévia combinada mostra peças, coordenadas, seleção, xeque e último lance
ilustrativos, além de painel e campo Input somente leitura. A legenda identifica
os destaques demonstrativos. A prévia não é uma partida interativa.

Aplicar confirma a aparência; Cancelar, fechar e Esc descartam o rascunho.
Restaurar padrão apenas altera a prévia até Aplicar. No menu da conta,
Personalização vem antes de Sair; setas, Home e End percorrem os itens. Sem login,
a ação fica ao lado de Entrar com Google. A abertura fecha o menu e o fechamento
retorna o foco à conta. Dialog contém Tab/Shift+Tab nos controles habilitados.
Os relógios continuam correndo enquanto o modal estiver aberto.

Peças Original, Geométrico e Clube usam os mesmos SVGs locais no board,
capturas, promoção e prévias. Os dois novos conjuntos foram criados neste
repositório; não exigem licença externa, biblioteca ou carregamento pela rede.

## Profundidade da avaliação

A barra publica cada profundidade concluída sem remontagem, piscada ou mudança
de opacidade. aria-busy indica apenas espera pelo primeiro valor da posição;
calcular níveis adicionais mantém a avaliação disponível. A legenda mostra `Prof. N` logo abaixo da pontuação, com o último nível completo
da posição atual. Antes do primeiro resultado, mostra `Prof. …`; sem nível
válido, `Prof. —`. O resultado encerrado remove a linha. A legenda não altera
a geometria do board. O tooltip e o texto acessível informam profundidade em
meios-lances e aprofundamento. Não há anúncio
por nó, spinner novo nem alteração da geometria. A escala e as transições
anteriores permanecem, inclusive movimento reduzido. Falhas preservam a última
estimativa; resultado final prevalece sobre respostas do worker. Ocultar a aba
suspende o cálculo, sem pausar relógios ou operações da partida.

A altura da barra de avaliação usa `--transition-evaluation`: 800 ms com
`ease-in-out`, para tornar a mudança de vantagem mais gradual. As demais
transições mantêm a duração padrão. Movimento reduzido desativa esta animação.

## Arraste no tabuleiro

Mouse/trackpad permite arrastar peças próprias na vez do jogador. Após 5 px de
movimento, a peça acompanha o ponteiro sem transição e sua origem fica oculta;
os destinos legais mantêm o destaque existente. O SVG flutuante é decorativo e
usa o mesmo conjunto das demais peças. Soltura inválida e cancelamento restauram
a origem imediatamente. Não há animação adicional nem mudança de geometria.
Cliques, teclado e foco visível permanecem disponíveis. Promoção usa Dialog local.

## Pré-movimentos

Durante o turno adversário, clique, teclado e arraste permitem planejar pela
geometria, sem rotular esses destinos como legais. As peças mostram a projeção
com números nos destinos, usando tokens existentes e os mesmos SVGs do jogo.
A posição projetada não muda destaques de último lance, capturas ou avaliação.
O painel exibe quantidade e sequência em coordenadas numa região compacta com
rolagem e ação Limpar fila (Esc). role status anuncia a fila ou seu cancelamento.
O painel continua com altura fixa e histórico rolável; o tabuleiro não diminui.

Setas/Enter continuam funcionando com ambas as orientações. Esc limpa seleção e
fila em qualquer foco da partida, também em diálogos, sem impedir fechamento ou
retorno de foco. Promoção antecipada usa o Dialog existente, com escolha explícita.

O arraste de pré-movimentos mantém limiar, captura do ponteiro, origem oculta e
peça flutuante existentes. Destinos são identificados como pré-movimentos, sem
promessa de legalidade. Esc durante o arraste cancela o gesto e toda a fila.

## Mobile e tablets

Suporte a partir de 360 px. Até 1000 px, header com altura automática e navegação
na linha seguinte; workspace com margens de 12 px. Partida em coluna única,
tabuleiro dimensionado pela largura do contêiner e avaliação da mesma altura.
Faixas dos jogadores podem quebrar linha para preservar nomes, capturas, status
e relógios. Painel abaixo do board; histórico com no máximo 240 px e rolagem
própria. Paisagem admite rolagem vertical sem encolher o board pela altura.

Botões, links de navegação, controles de modelo e lances com justificativa usam
alvo mínimo de 44 px via `--touch-target`. Inputs e Select usam 16 px via
`--text-input-touch`. Casas preservam oito colunas e não recebem mínimo de 44 px.
Não bloquear zoom nem rolagem de toque. O arraste fica reservado a mouse/caneta;
toque seleciona origem/destino, inclusive para pré-movimentos.

Bibliotecas viram linhas empilhadas até 700 px; administração quebra ações e
identificação. Personalização empilha opções e prévia, com duas colunas nas
quatro opções de board. Diálogos usam max-height dinâmica ajustada à visualViewport, corpo rolável e
ações fora dessa rolagem. O posicionamento acompanha a área visível do teclado. Contratos desktop e tokens de cores são preservados.
