# 0018 - Geração Gemini no backend

- **Status**: Aceito explicitamente pelo usuário em 2026-10-16
- **Contexto**: O login, a aprovação e a consulta vazia funcionam conforme captura
  fornecida pelo usuário. O projeto já está no Blaze. Hooks de Firebase AI Logic
  são globais ao projeto e não interceptam streaming/Live; não demonstram a
  autorização por aprovação exigida para acessos diretos.

## Decisão

Substituir a geração prevista com firebase/ai no navegador por callable Functions
e Gemini Developer API no servidor, conforme autorização do usuário. Preservar
Firebase Authentication, App Check Enterprise e Firestore ai-chess.

O primeiro incremento é somente um teste de abertura com gemini-3.5-flash-lite,
raciocínio padrão, sem persistência ou criação de partidas. A função aiChessProbe
exige App Check do app Web, autenticação, conta Google ativa com e-mail verificado
e approved booleano true. Revalida identidade e aprovação antes de devolver o
resultado. O corpo não permite prompts, posições ou modelos arbitrários.

O backend valida JSON, tamanho da explicação e legalidade com chess.js. Faz uma
tentativa, incluindo configuração do SDK para impedir retries implícitos.
Erros não substituem modelo nem ativam o modo local.

Secrets ficam no Secret Manager, com nome dedicado AI_CHESS_GEMINI_API_KEY;
não reutilizar chaves gerenciadas de AI Logic nem enviar chave ao cliente.
A função é isolada no codebase ai-chess, região us-central1, runtime Node 24.
O workspace functions mantém dependências de servidor fora do bundle Web.

## Consequências

A decisão substitui somente a fronteira de geração da ADR 0015 e dos planos
anteriores. As configurações globais de AI Logic do projeto compartilhado não
são alteradas. O projeto ainda exige configuração do secret, publicação e teste
real; testes com dependências injetadas não provam verificação criptográfica de
tokens pela plataforma, acesso ao modelo ou permissões IAM do runtime.

Partidas completas, persistência transacional, três tentativas por turno,
comparação dos outros modelos e níveis de raciocínio permanecem futuros.

## Fontes

- [Limitações dos hooks AI Logic](https://firebase.google.com/docs/ai-logic/pre-and-post-request-scripts)
- [App Check em callable Functions](https://firebase.google.com/docs/app-check/cloud-functions)
- [Secrets de Functions](https://firebase.google.com/docs/functions/config-env)
