# Preparar a integração de IA localmente

Objetivo desta etapa: configurar localhost, App Check e acesso ao projeto para
validar a integração. Não habilita partidas contra modelos. O modo `/local`
continua isolado, sem Firebase nem fallback de IA.

## 1. Projeto e histórico da configuração AI Logic

Abra o [console do projeto](https://console.firebase.google.com/project/timekeeper-d9a0a/overview).
A preparação inicial usou **AI Services → AI Logic → Gemini Developer API**.
Após a ADR 0018, a geração usa o backend descrito na seção 7; não é necessário
habilitar AI Logic para o teste atual.
Use o app Web existente. O SDK já está instalado: `firebase` 13.0.0 inclui
`firebase/ai`; não é necessário instalar outro pacote nem colocar uma chave
Gemini no frontend. Não habilite Analytics ou outros serviços sem necessidade.

O [guia oficial Web](https://firebase.google.com/docs/ai-logic/get-started?platform=web)
descreve a configuração do projeto e a inicialização do SDK. O ambiente continua
com Node 24 e npm 10.6.0.

## 2. Copiar a configuração pública do app

Em **Configurações do projeto → Geral → Seus apps → app Web → Configuração do SDK**,
copie os quatro campos para `.env.local`:

```dotenv
VITE_FIREBASE_API_KEY=valor-apiKey-do-firebaseConfig
VITE_FIREBASE_AUTH_DOMAIN=timekeeper-d9a0a.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=timekeeper-d9a0a
VITE_FIREBASE_APP_ID=valor-appId-do-firebaseConfig
```

Use os valores efetivos do app cadastrado. Esses campos são públicos e não
substituem autenticação ou autorização. `.env.local` é ignorado pelo Git. Não
copie credenciais de servidor nem a chave Gemini para variáveis VITE_.

## 3. Registrar o App Check

Em **Security → App Check → Apps**, selecione o mesmo app Web e confira o provider.
O provider confirmado para este app é reCAPTCHA Enterprise: a chave **pública do site** vai no
ambiente local. A chave **secreta** reCAPTCHA, quando exigida pelo registro, fica
somente no console, nunca no código ou no frontend.

Confira o [provider reCAPTCHA](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider).
O código usa `ReCaptchaEnterpriseProvider`; provider e chave precisam corresponder ao registro do console.

Copie `.env.ai-local.example` para `.env.ai-local.local` e preencha:

```dotenv
VITE_FIREBASE_APPCHECK_SITE_KEY=chave-publica-do-site
VITE_FIREBASE_APPCHECK_DEBUG=true
```

A chave fornecida na conversa foi salva somente no arquivo local ignorado.
Não adicione localhost aos domínios reCAPTCHA para contornar a atestação;
o procedimento local usa o provider de debug.

## 4. Verificar e iniciar

```bash
npm run ai:check
npm run dev:ai
```

`ai:check` verifica configuração, SDK e toolchain sem chamar modelos, imprimir
valores ou alterar recursos remotos. Retorna código 1 enquanto houver campos
pendentes. Código 0 significa configuração local preenchida, não acesso remoto
comprovado.

Abra [localhost](http://localhost:5174/firebase). `dev:ai` usa a porta fixa 5174,
modo Vite `ai-local` e bind em localhost. A aplicação recusa debug em produção,
em outro modo Vite ou em hostname externo. O comando normal `npm run dev`
não carrega `.env.ai-local.local`.

## 5. Registrar o token de debug

Com `/firebase` aberto, abra o console do navegador. O SDK imprime o token App Check
de debug. No Firebase, vá a **App Check → Apps → menu do app → Gerenciar tokens de
depuração** e registre esse token com um nome que identifique seu computador.
Recarregue a página.

O token de debug é diferente da chave pública fornecida. Não o coloque no código,
em arquivos versionados, em variáveis VITE_ ou na conversa. O SDK o mantém no
navegador. Veja o [procedimento de debug](https://firebase.google.com/docs/app-check/web/debug-provider).

## 6. Validar sessão e aprovação

No console, confira o provedor Google em Authentication e `localhost` nos domínios
autorizados. Isso é configuração de Authentication, distinta dos domínios reCAPTCHA.
Depois use **Entrar com Google** na página `/firebase`.

A aplicação consulta aprovação em `members/<e-mail em minúsculas>` e jogos por
`ownerUid`, exclusivamente na database **ai-chess**. A aprovação deve ser
decidida por administradores em `/admin`; o console continua disponível ao proprietário. As regras do backend precisam permitir
somente leitura autorizada; não use regras abertas ou a database `(default)` para
fazer o teste passar. A criação/escrita de partidas remotas continua fora desta etapa.

### Publicar regras e índice da database ai-chess

As regras iniciais `allow read, write: if false` bloqueiam inclusive a consulta
da aprovação. O arquivo [firestore.rules](../firebase/firestore.rules) permite
que uma sessão com e-mail verificado consulte somente o próprio documento de
membro. Um membro com `approved: true` pode ler somente jogos com seu `ownerUid`.
Todas as escritas pelo cliente continuam negadas, inclusive autoaprovação.

O [firebase.json](../firebase.json) contém exclusivamente a database `ai-chess`.
Após revisar e testar as regras, publique regras e índice com a CLI autenticada:

```bash
firebase deploy --only firestore:ai-chess --project timekeeper-d9a0a
```

Esse comando altera permissões remotas da database selecionada. A configuração
não inclui Hosting, Functions nem outras databases. Não execute `firebase init`
para substituir esta configuração. O índice atende à consulta de `games` com
`ownerUid` ascendente e `lastMoveAt` descendente; aguarde sua construção antes
de validar a listagem. Veja o [deploy por database](https://firebase.google.com/docs/rules/manage-deploy).

No console, selecione **Firestore → database ai-chess → Dados** e crie:

- Coleção: `members`.
- ID do documento: o e-mail exato usado no login, em minúsculas.
- Campo: `approved`, tipo **boolean**, valor **true**.

Faça isso como administrador do projeto, fora do app. Sem esse documento ou com
`approved: false`, a aplicação deve mostrar acesso não aprovado. Recarregue
`/firebase` após a publicação; as regras podem levar alguns minutos para propagar.
Se a listagem pedir índice, confirme que o deploy terminou e o índice ficou pronto.

Os testes no emulador validam as permissões, mas não comprovam a publicação no
projeto real. Regras Firestore não autorizam chamadas de AI Logic.

### Aprovar um e-mail pelo terminal

Como alternativa ao cadastro manual no console, configure credenciais locais
com uma conta que tenha permissão IAM para escrever no Firestore do projeto:

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project timekeeper-d9a0a
npm run seed -- --approve-email gahbreehehuh@gmail.com
```

O login da Firebase CLI é separado dessas credenciais (ADC). O comando usa
`firebase-admin`, instalado somente para desenvolvimento, e fixa projeto
`timekeeper-d9a0a` e database `ai-chess`. Normaliza espaços nas extremidades e
letras maiúsculas e grava somente `approved: true` em `members/<email>`, com merge
para preservar campos existentes. Pode ser repetido para o mesmo endereço.
Não cria uma conta Authentication e não modifica regras nem outros serviços.
Veja a [configuração oficial do Admin SDK](https://firebase.google.com/docs/admin/setup).

O Admin SDK usa IAM e tem acesso administrativo; o app no navegador continua
sem permissão para aprovar membros. Não coloque arquivos de conta de serviço no
repositório nem credenciais administrativas em variáveis VITE_. ADC fica fora do
projeto. Se já usar `GOOGLE_APPLICATION_CREDENTIALS`, mantenha o arquivo em uma
pasta privada externa ao repositório.

`npm run seed -- --help` mostra o uso sem conectar. Falhas retornam código 1 e
não imprimem detalhes de credenciais. Para produção, deixe
`FIRESTORE_EMULATOR_HOST` ausente; quando definido como `127.0.0.1:8085`, o comando
opera exclusivamente no projeto fictício `demo-ai-chess`, database `ai-chess`,
e identifica **EMULADOR** na confirmação. Outros endereços são recusados.

## 7. Testar geração pelo backend

O usuário aprovou mover a geração ao servidor ([ADR 0018](decisions/0018-geracao-gemini-no-backend.md)).
Os passos anteriores de AI Logic são históricos; o jogo agora usa callable Functions
com Gemini Developer API. Não é necessário alterar modos globais ou instalar hooks
AI Logic no projeto compartilhado. O Blaze já foi confirmado pelo usuário.

1. Crie uma chave Gemini no projeto correto pelo [Google AI Studio](https://aistudio.google.com/api-keys),
   seguindo o [guia oficial](https://ai.google.dev/gemini-api/docs/api-key).
   Não copie a chave para a conversa, frontend ou arquivos do projeto.
   Não reutilize chaves automaticamente gerenciadas pelo Firebase AI Logic.
2. No terminal autenticado na Firebase CLI, cadastre o secret dedicado. A CLI
   solicitará o valor de forma interativa:

```bash
firebase functions:secrets:set AI_CHESS_GEMINI_API_KEY --project timekeeper-d9a0a
```

3. Publique exclusivamente a função preparada, dentro do codebase ai-chess:

```bash
firebase deploy --only functions:ai-chess:aiChessProbe --project timekeeper-d9a0a
```

O diretório functions é o pacote de deploy, com runtime Node 24 e região
us-central1. O primeiro deploy pode solicitar habilitação das APIs necessárias
para Functions/Build/Secret Manager. Revise as solicitações no projeto compartilhado;
este incremento não publicou recursos nem alterou IAM. A conta de execução precisa
ler membros no Firestore ai-chess, consultar usuários em Authentication e acessar
somente o secret associado à função. Não use deploy genérico de todas as funções.

Se a autenticação da CLI local continuar falhando, use Cloud Shell, já autenticado,
com os arquivos desta branch, Node 24/npm 10.6.0 e npm ci. Não envie .env.local,
.env.ai-local.local, tokens ou node_modules ao Cloud Shell. Somente o console do
Firestore não publica código de Functions. Consulte [secrets de Functions](https://firebase.google.com/docs/functions/config-env).

4. Inicie npm run dev:ai, entre em /firebase e clique em **Testar modelo**.
   O SDK envia a identidade e o App Check; a função valida a conta Google e o
   documento members antes de chamar o modelo. O App Check é obrigatório nessa
   função independentemente dos modos globais de AI Logic.
5. O sucesso mostra **Conexão validada**, modelo, abertura e explicação curta em
   português. O servidor verifica a jogada com chess.js. Não cria partida nem
   grava movimentos. O padrão é gemini-3.5-flash-lite com raciocínio padrão;
   o catálogo atualizado permite testar outros pares conforme a seção final.
   Pensamentos internos não são solicitados nem exibidos.
6. Falhas ficam explícitas. Cada clique faz uma tentativa; não há retry ou troca
   automática de modelo. O secret ausente, modelo indisponível, quota ou IAM
   precisam ser resolvidos antes de continuar. Não registre chaves ou prompts nos logs.

O teste real de abertura foi confirmado pelo usuário. A integração de partidas
está descrita em **Partidas completas**, abaixo. As escritas de jogos no cliente
continuam negadas; todas as alterações passam pelo backend.

## Diagnóstico de falhas

### Partidas completas

O teste de abertura foi confirmado pelo usuário em 2026-10-16. A nova função
aiChessGame reutiliza o mesmo secret; não precisa criar outra chave nem abrir
escrita no navegador. Publique somente essa função:

```bash
firebase deploy --only functions:ai-chess:aiChessGame --project timekeeper-d9a0a
```

A conta de execução precisa ler membros, consultar usuários de Authentication e
ler/escrever jogos na database ai-chess. Preserve o isolamento da database ao
configurar IAM no projeto compartilhado. Regras Firestore de leitura existentes
continuam válidas: nenhuma escrita de cliente precisa ser liberada.

Em /firebase, escolha brancas, pretas ou aleatório e clique em **Começar partida
contra IA**. A criação confirmada abre /firebase/identificador. Jogadas humanas
aparecem imediatamente com indicação de salvamento; a confirmação continua
dependendo do servidor. O histórico guarda explicação, modelo e raciocínio.
Na lista, use Retomar partida ou Consultar partida. A tela permite desistir,
negociar/reivindicar empate e excluir com confirmação.

Se fechar na vez da IA, a chamada já iniciada pode concluir no backend. Ao retomar,
a tela observa a resposta; uma reserva abandonada permite nova chamada depois de
270 segundos. Após até três falhas, use **Tentar novamente**. O cliente reconcilia
a posição após operações e consulta o servidor a cada cinco segundos durante a espera, com a aba visível. Ao voltar à janela ou reconectar,
busca o estado salvo. Falhas persistentes oferecem recuperação
explícita. Não há fallback local.

Publicação e partida real ainda devem ser verificadas pelo proprietário após
este incremento. Detalhes da concorrência na [ADR 0019](decisions/0019-partidas-transacionais.md).

| Sinal                       | Verificação                                                                                  |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| Firebase incompleto         | Preencher os quatro campos reais do app e reiniciar Vite                                     |
| App Check debug exige chave | Preencher a chave pública no arquivo ai-local                                                |
| App Check rejeitado         | Conferir app, provider e token debug registrado no console                                   |
| Login cancelado/bloqueado   | Conferir Google e domínio autorizado em Authentication                                       |
| Acesso não autorizado       | Conferir membro e regras da database ai-chess                                                |
| 403 ou erro de rede         | Distinguir rede, APIs desabilitadas, App Check, regras e permissões; não desativar proteções |
| Modelo indisponível         | Manter o erro explícito; não fazer fallback para outro modelo ou oponente local              |

A consulta da configuração pela CLI neste ambiente falhou com rede/DNS e registros
HTTP 403, inclusive na tentativa com acesso ampliado ao terminal. Isso não prova
que o projeto esteja mal configurado. Logs `firebase-debug*.log` são ignorados;
saídas de autenticação da CLI não devem ser impressas nem versionadas.

## Catálogo validado e interface atual

O proprietário confirmou que os três modelos e todas as opções de raciocínio foram
testados. A interface atual remove o painel de testes: /firebase mostra login ou
**Meus jogos**, com **Nova partida** em modal. O menu de conta fica no header, com
foto, nome, e-mail e saída. As instruções anteriores sobre o painel descrevem a
preparação inicial; ele não faz parte do fluxo atual.

A evidência compartilhada fica em **settings/ai-models**, na database **ai-chess**
do projeto timekeeper-d9a0a. Para registrar uma confirmação já obtida, com ADC e
permissão administrativa existentes:

```bash
npm run seed:models -- --confirmed-by-owner
```

O comando grava versão 1, source owner-confirmation, data e evidências dos 13
pares, e relê o documento antes de confirmar sucesso. Não testa modelos, não cria
credenciais e não altera aprovação de membros. No emulador, aceita somente
127.0.0.1:8085 e projeto fictício demo-ai-chess.

Atualize seletivamente o backend que consulta esse registro:

```bash
firebase deploy --only functions:ai-chess:aiChessProbe,functions:ai-chess:aiChessGame --project timekeeper-d9a0a
```

Não é necessário publicar regras nem permitir acesso direto do navegador a
settings. O backend consulta o catálogo somente para membros aprovados e continua
validando os pares na criação/configuração. Evidências individuais antigas são
preservadas; o par padrão continua compatível com jogos anteriores.

| Modelo                | Raciocínio disponível no catálogo confirmado |
| --------------------- | -------------------------------------------- |
| Gemini 3.5 Flash-Lite | Padrão do modelo, Mínimo, Baixo, Médio, Alto |
| Gemini 3.8 Flash      | Padrão do modelo, Baixo, Médio, Alto         |
| Gemini 4 Argon        | Padrão do modelo, Baixo, Médio, Alto         |

Na criação, escolha modelo/raciocínio e sua cor. Na partida, clique no nome do
modelo acima do tabuleiro para abrir **Configurar IA** em modal. As opções e
**Aplicar na próxima chamada** preservam a chamada em andamento e o histórico.
Falhas do provedor permanecem explícitas e nunca substituem o modelo. A evidência
de sucesso não garante disponibilidade futura. Permanecem os limites de 60 s e
4.096 tokens por chamada. O endpoint protegido de diagnóstico continua no backend,
sem chamada de inferência ao consultar o catálogo.

## Solicitações de acesso e primeiro administrador

A nova função `aiChessAccess` não gera conteúdo nem usa o secret Gemini. Verifica
App Check e identidade em todas as ações e role admin na transação administrativa.
Para preparar o primeiro administrador, use acesso administrativo confiável ao
Firestore do projeto timekeeper-d9a0a, exclusivamente database ai-chess, e acrescente
`role: "admin"` ao documento `members/<e-mail em minúsculas>`. Preserve os demais
campos; use `approved: true` separadamente se essa conta também deve jogar.
O navegador não pode atribuir roles. Remova a role externamente para revogar o painel.

Após uma publicação autorizada separadamente, selecione os destinos exatos:

```bash
firebase deploy --only functions:ai-chess:aiChessAccess --project timekeeper-d9a0a
firebase deploy --only firestore:ai-chess --project timekeeper-d9a0a
```

Execute esses comandos somente com autorização de publicação. O deploy de
2026-10-16 está registrado na [evidência da entrega](entregas/2026-10-16-solicitacoes-acesso-admin.md).
Verifique o índice de solicitações pronto antes de disponibilizar a lista. Em `/firebase`, uma conta não aprovada
solicita acesso; `/admin` lista pendentes e permite aprovar/rejeitar com confirmação.
O usuário acompanha o resultado sem novo login. Rejeição não permite reenvio.
Aprovação de membros antigos e autorização de jogos/IA continuam independentes da role.

## Publicar o frontend no Hosting

O destino explícito em firebase.json é o site `roda-chess`, projeto
`timekeeper-d9a0a`, com arquivos de dist e rewrite SPA para index.html. A publicação
inicial usou o snapshot estável `8f8fe7d`, sem alterações locais em desenvolvimento.
Use a configuração pública Firebase completa e a chave pública reCAPTCHA Enterprise
no build de produção, com App Check debug desabilitado. A chave Enterprise e o
Firebase Authentication devem permitir roda-chess.web.app.

Após validar o estado que será publicado e gerar o build:

```bash
npm run build
firebase deploy --only hosting --project timekeeper-d9a0a --non-interactive
```

O comando usa somente o site explícito de Hosting, sem publicar funções ou regras.
O site fica em [roda-chess.web.app](https://roda-chess.web.app). Evidência da
publicação e verificações: [entrega Hosting](entregas/2026-10-16-hosting.md).
