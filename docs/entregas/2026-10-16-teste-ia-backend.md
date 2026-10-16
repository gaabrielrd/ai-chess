# Preparação do teste de IA no backend

- **Data**: 2026-10-16
- **Branch**: `codex/preparar-ia-backend`
- **Plano de origem**: continuação do desenvolvimento, com migração da geração
  ao backend aprovada explicitamente na conversa e registrada na ADR 0018.

## Objetivo

Preparar uma chamada controlada ao Gemini para confirmar conectividade e uma
abertura legal, verificando aprovação no servidor antes de integrar partidas.

## Funcionalidades entregues

- Botão Testar modelo em /firebase, disponível somente para membro aprovado,
  com carregamento, sucesso e erro recuperável. Nenhuma chamada no boot.
- Callable aiChessProbe exige App Check do app correto e login Google; consulta
  conta ativa/verificada e aprovação, revalidando antes de devolver a resposta.
- Teste fixo de posição inicial com gemini-3.5-flash-lite e raciocínio padrão.
- Resposta JSON com explicação curta e abertura validada por chess.js no servidor
  e conferida novamente no cliente. Sem fallback, retry ou gravação de jogos.
- Secret exclusivo no backend e codebase ai-chess para publicação seletiva.

## Critérios de aceite

- [x] Chamadas sem identidade, App Check, Google ou aprovação não geram conteúdo.
- [x] Revogação durante geração impede retorno do conteúdo.
- [x] Corpo não aceita prompt, posição ou modelo arbitrário.
- [x] Movimento ilegal ou resposta malformada não produz confirmação de sucesso.
- [x] Frontend mostra estados e permite nova tentativa explícita.
- [x] Modo local permanece funcionando e sem inicialização Firebase.
- [x] Backend não inicializa database padrão nem serviços desnecessários.
- [x] Instruções de secret/publicação e alteração arquitetural documentadas.

## Arquivos alterados

| Grupo                                                                       | Mudança                                                   |
| --------------------------------------------------------------------------- | --------------------------------------------------------- |
| `functions/package.json`, `functions/src`, `functions/tests`                | Workspace Node 24, callable, contrato e testes            |
| `src/features/ai-player`                                                    | Componente, serviço callable e testes                     |
| `src/features/access`                                                       | Teste disponível após aprovação, com limpeza na revogação |
| `package.json`, `package-lock.json`, `eslint.config.js`, `vitest.config.ts` | Dependências isoladas, lint e gate backend                |
| `firebase.json`                                                             | Codebase e runtime da função                              |
| `scripts/check-ai-environment.mjs`                                          | Diagnóstico alinhado a Functions, sem geração             |
| `AGENTS.md`, `README.md`, `docs/`                                           | Fronteira aprovada, procedimento e evidências             |

Dependências do backend: firebase-functions 7.4.0 para callable/App Check/secret,
firebase-admin 14.5.0 para identidade e aprovação, @google/genai 2.30.0 para Gemini
e chess.js 1.4.0 para validação independente. npm ci instala os workspaces.

## Testes

Saída real das suítes:

```text
Test Files  19 passed (19)
     Tests  105 passed (105)
ℹ tests 57
ℹ pass 57
ℹ tests 7
ℹ pass 7
Smoke test do bundle OK.
```

Os sete testes backend usam dependências injetadas, incluindo chamadas diretas
ao handler, falhas e revogação. Não comprovam verificação criptográfica de tokens
na plataforma nem disponibilidade real do modelo.

## Validações executadas

| Comando                          | Resultado          |
| -------------------------------- | ------------------ |
| `npm run validate`               | Verde              |
| `npm run test:rules` com Java 21 | 12 testes passaram |
| `npm run test:e2e`               | 11 testes passaram |
| `git diff --check`               | Sem erros          |

## Fora do escopo

Publicação, criação de chave/secret, alterações IAM, chamadas reais, criação e
persistência de partidas conectadas, outros modelos e seletor de raciocínio.

## Limitações e pendências conhecidas

É necessário cadastrar AI_CHESS_GEMINI_API_KEY, publicar somente aiChessProbe e
testar com a sessão aprovada. O usuário confirmou Blaze e forneceu evidência de
login/aprovação/lista vazia; não foi afirmada conexão real com Gemini.
CI remoto não executado. O build mantém aviso de chunk Firebase acima de 500 kB,
carregado sob demanda; o bundle principal ficou em 390.43 kB.
Exclusões preexistentes em skills/frontend-skill não pertencem à entrega.

## Como verificar manualmente

1. Siga [o guia local](../ai-local.md), seção 7, para secret e publicação seletiva.
2. Abra /firebase em dev:ai com conta Google aprovada e App Check debug registrado.
3. Clique Testar modelo; confirme Conexão validada com abertura e explicação.
4. Revogue aprovação e confira recusa, inclusive em chamadas diretas à função.
