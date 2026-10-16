# Ambiente local para Firebase AI Logic

- **Data:** 2026-10-16
- **Branch:** `codex/ambiente-ia-local`
- **Plano de origem:** solicitação na conversa de preparar o ambiente local, com passo a passo do console; provider Enterprise e configuração pública fornecidos pelo usuário.

## Objetivo

Preparar localhost para configurar App Check e acesso Firebase, sem ativar geração
antes de validar a autorização de membros e os serviços reais.

## Funcionalidades entregues

- Configuração pública do app em `.env.local` e chave pública Enterprise em
  `.env.ai-local.local`, ambos ignorados, sem Analytics, Realtime Database ou Storage.
- `npm run dev:ai` usa modo Vite ai-local e localhost:5174. A porta 5173 estava
  ocupada; o servidor existente foi preservado e o ambiente dedicado foi iniciado.
- App Check Enterprise inicializado somente na rota conectada, antes de Auth e
  Firestore. O app continua nomeado ai-chess e usa exclusivamente a database ai-chess.
- Debug permitido apenas em desenvolvimento, modo ai-local e hostname loopback.
  O SDK gera o token no navegador; tokens não são colocados em variáveis VITE_.
- `npm run ai:check` verifica campos, projeto, toolchain e exportações do SDK sem
  chamadas de IA, exposição dos valores ou alterações remotas.
- Guia em `docs/ai-local.md` com console, App Check, token debug, login e limites
  da autorização de membros. Exemplos de ambiente e logs ignorados atualizados.
- Documentação dos modelos revisada: os três IDs constam da fonte oficial,
  mas acesso no projeto e opções de raciocínio continuam pendentes de teste.

## Critérios de aceite

- [x] Configuração local preenchida com os valores públicos fornecidos.
- [x] Enterprise corresponde ao provider informado pelo usuário.
- [x] Diagnóstico retorna sucesso sem gerar respostas ou consultar dados remotos.
- [x] Debug recusado em produção, outro modo Vite e hostname externo.
- [x] Modo local continua sem inicializar serviços Firebase ou usar fallback de IA.
- [x] Database ai-chess preservada e sem serviços adicionais não solicitados.
- [x] Passo a passo informa o que requer ação no console e o que não foi validado.

## Arquivos alterados

| Área                                                           | Mudança                                                   |
| -------------------------------------------------------------- | --------------------------------------------------------- |
| `src/shared/config/env.ts`, `src/vite-env.d.ts`                | Configuração e guardas de App Check                       |
| `src/shared/services/firebaseAppCheck.ts`, `firebaseClient.ts` | Provider Enterprise opt-in e inicialização única          |
| Testes de configuração e serviços                              | Cobertura das novas condições e preservação da database   |
| `scripts/check-ai-environment.mjs` e teste                     | Diagnóstico sem inferência                                |
| `package.json`                                                 | Comandos dev:ai e ai:check                                |
| Exemplos de ambiente, `.gitignore`                             | Campos públicos e exclusão de logs locais                 |
| `AGENTS.md`, `README.md`, `docs`                               | Regras de debug, procedimento e estado real da integração |

Arquivos locais com valores não foram versionados. A remoção anterior de
`skills/frontend-skill` foi preservada e ficou fora do commit.

## Testes

Testes novos: configuração de App Check, provider Enterprise, inicialização única,
recusa fora de localhost e diagnóstico com campos ausentes, outro projeto e Node
incompatível. Testes existentes preservam login/consulta simulados, database
explícita, regras, persistência, interface e isolamento local.

Saída real final:

```text
Test Files  17 passed (17)
     Tests  100 passed (100)
Statements : 95.63% (592/619)
Branches   : 95.07% (541/569)
Functions  : 94.81% (183/193)
Lines      : 95.81% (527/550)
ℹ tests 50
ℹ pass 50
ℹ fail 0
11 passed (14.2s)
```

## Validações executadas

| Comando            | Resultado                                                                |
| ------------------ | ------------------------------------------------------------------------ |
| `npm run ai:check` | Código 0, configuração local preenchida e SDK disponível                 |
| `npm run validate` | Verde, com tipos, cobertura, arquitetura, docs, lint, build e smoke HTTP |
| `npm run test:e2e` | 11 testes passaram no Chromium                                           |
| `git diff --check` | Sem problemas                                                            |

```text
Configuração local preenchida; inicie npm run dev:ai e abra /firebase.
Ainda validar no console: APIs, App Check/debug token, login e autorização de membros.
Este diagnóstico não comprova acesso remoto nem geração de respostas.
Smoke test do bundle OK.
VITE v8.2.2 ai-local ready in 90 ms
Local: http://localhost:5174/
```

Node 24.18.0 e npm 10.6.0. Smoke tests HTTP e Vite executados com permissão local
para abrir portas. O diagnóstico inicial informou corretamente os campos
pendentes e passou após a configuração fornecida pelo usuário. Revisão do diff
confirmou ausência de inferência, preservação das fronteiras e arquivos locais
ignorados. Não houve instalação de dependências ou alteração de recursos remotos.

## Fora do escopo

Geração de jogadas, nova interface de IA, persistência remota, deploy, mudança de
regras/IAM, alteração de faturamento e enforcement global no projeto compartilhado.

## Limitações e pendências conhecidas

- O usuário ainda precisa concluir AI Logic no console, registrar o token debug
  do navegador e testar a sessão Google e a aprovação real.
- Nenhuma resposta de modelo foi solicitada. App Check não verifica a lista de
  membros; autorização de geração continua pendente no backend.
- Hooks AI Logic são preview, globais no projeto e não abrangem streaming/Live.
  Essa limitação exige desenho antes de liberar geração, preservando outros apps.
- A consulta pública do app pela CLI falhou por rede/DNS e registros HTTP 403;
  a configuração foi preenchida a partir dos dados fornecidos pelo usuário.
- O bundle Firebase mantém aviso de tamanho acima de 500 kB, sem impedir o build.
- CI/PR e confirmação remota de modelos não foram executados nesta etapa.

## Como verificar manualmente

1. Rode `npm run ai:check` e confirme configuração local preenchida.
2. Rode `npm run dev:ai` ou use o servidor iniciado em localhost:5174/firebase.
3. No console do navegador, copie o token debug e registre-o no App Check do app.
4. Recarregue e teste Entrar com Google. Confira aprovação e regras somente na database ai-chess.
5. Consulte `docs/ai-local.md` para habilitar APIs e distinguir falha de App Check,
   login, membro e rede. Não abra regras para contornar erros.
