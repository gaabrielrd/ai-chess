# Navegação, perfil e biblioteca Gemini

## Objetivo e aceite

Header com Jogar com Gemini, login ou avatar circular/nome e menu com e-mail/saída.
Remover Interface da navegação, preservando /styleguide. Página principal mostra
login ou Meus jogos; Nova partida abre modal. Seletores e menus usam o tema.

O proprietário confirmou todos os modelos e raciocínios: consolidar a evidência
no Firestore para os membros aprovados, dispensando o painel de testes na página.

## Direção visual e interação

Grafite, vidro discreto, linhas compactas e uma ação principal por estado. Header
mantém 48 px e a geometria do tabuleiro. Biblioteca usa linhas de partidas com
estado, modelo e data; login é uma superfície simples. Perfil revela menu curto;
modal tem entrada discreta; dropdowns têm realce, foco e abertura no tema.
Respeitar movimento reduzido e teclado. Usar frontend-skill e kit/tokens locais.

## Sequência

1. Compartilhar sessão pela API pública de access; ativar Firebase apenas ao abrir
   Gemini ou por ação explícita de login, preservando inicialização local isolada.
2. Incluir nome/foto da identidade na sessão e menu de conta no header; limpar
   dados na saída/revogação e evitar assinaturas duplicadas.
3. Simplificar FirebasePage para login ou biblioteca e mover NewRemoteGame para
   Dialog, sem permitir fechar durante criação. Remover painel de testes.
4. Personalizar o popup dos Select com appearance: base-select no Chromium alvo,
   mantendo semântica nativa, teclado e fallback funcional em outros navegadores.
5. Consultar settings/ai-models no backend, com catálogo fechado e aprovação
   obrigatória; adicionar seed administrativo para registrar os 13 pares já
   confirmados pelo proprietário. Não liberar por booleano do navegador.
6. Testar sessão, menu, modal, catálogo global, teclado e regressão visual; rodar
   validate, emulador e E2E, revisar, documentar e registrar no Git.

## Arquivos e limites

App/header, feature access (sessão, identidade e biblioteca), criação de games,
Select/Dialog do kit, modelStore backend e seed administrativo. Atualizar testes,
styleguide e docs. Sem novas dependências, criação de credenciais, alteração de
regras ou permissões. Registro e publicação necessários serão verificados; nunca
anunciar gravação/deploy sem confirmação. Inicialização local não chama Firebase.

## Riscos

Login assíncrono pode ser bloqueado pelo navegador: apresentar erro recuperável.
Mostrar foto quando existir, iniciais quando faltar/falhar. Catálogo global só é
aceito via backend e evidências válidas. Dropdowns nativos personalizáveis exigem
Chromium atualizado (alvo do produto), com fallback acessível nos demais.

## Incremento solicitado

Aplicar a mesma biblioteca compacta à página local, com criação em modal,
seletores no tema, status e exclusão confirmada. Preservar motor, armazenamento
e geometria do tabuleiro. Atualizar jornadas unitárias e E2E.
