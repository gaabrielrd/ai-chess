# Aprovação administrativa por e-mail

- **Data**: 2026-10-16
- **Branch**: `codex/seed-aprovacao`
- **Plano de origem**: plano apresentado na conversa para o comando solicitado
  `npm run seed -- --approve-email`.

## Objetivo

Permitir ao administrador aprovar um e-mail pelo terminal, com destino fixo na
database ai-chess e sem abrir escrita para usuários do navegador.

## Funcionalidades entregues

- Comando seed valida e normaliza o endereço antes de conectar.
- Grava approved booleano true em members/e-mail com merge, preservando os demais
  campos e permitindo repetição idempotente.
- Destino real fixo timekeeper-d9a0a / ai-chess, usando credenciais ADC e IAM.
- Ajuda sem conexão, erro com código 1 e saída sem detalhes de credenciais.
- Emulador restrito a 127.0.0.1:8085 e projeto fictício demo-ai-chess.

## Critérios de aceite

- [x] Sintaxe solicitada disponível em npm run seed.
- [x] Rejeita e-mail inválido, argumento desconhecido e tentativas de caminho.
- [x] Preserva campos e confirma somente após completar a escrita.
- [x] Funciona de ponta a ponta no emulador, inclusive criação e repetição.
- [x] Não altera regras, UI, partidas ou outros serviços.
- [x] Documenta autenticação local e mantém credenciais fora do projeto.

## Arquivos alterados

| Arquivo                                                                    | Mudança                                                             |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `scripts/seed.mjs`                                                         | CLI administrativo com Admin SDK e ADC                              |
| `scripts/seed.test.mjs`                                                    | Validação de entrada, ajuda e falhas                                |
| `scripts/firebase/seed.test.mjs`                                           | Criação, aprovação, merge e idempotência reais no emulador          |
| `package.json`, `package-lock.json`                                        | Comando e firebase-admin 14.5.0 como dependência de desenvolvimento |
| `README.md`, `docs/ai-local.md`, `docs/testing.md`, `docs/architecture.md` | Uso, autenticação, testes e fronteira administrativa                |
| `AGENTS.md`                                                                | Admin SDK restrito a ferramentas Node, fora do frontend             |

## Testes

Sete testes do script integrados ao test:setup. Um teste de integração adicional
executa o CLI três vezes no emulador e verifica o documento persistido por REST.

Saída real de test:rules, incluindo os onze testes anteriores:

```text
✔ seed CLI cria e aprova membro de forma idempotente preservando outros campos
ℹ tests 12
ℹ pass 12
ℹ fail 0
✔ Script exited successfully (code 0)
```

## Validações executadas

| Comando                          | Resultado                   |
| -------------------------------- | --------------------------- |
| `npm run validate`               | Verde, Node 24 e npm 10.6.0 |
| `npm run test:rules` com Java 21 | 12 testes passaram          |
| `git diff --check`               | Sem erros                   |

Trechos reais do validate:

```text
Test Files  17 passed (17)
     Tests  100 passed (100)
ℹ tests 57
ℹ pass 57
Smoke test do bundle OK.
```

## Fora do escopo

Executar aprovação no projeto real, criar contas Authentication, revogar membros,
publicar regras, alterar permissões IAM ou habilitar chamadas de IA.

## Limitações e pendências conhecidas

- A execução real requer ADC e permissão IAM de escrita no Firestore.
- Login da Firebase CLI não configura ADC.
- npm audit reportou quatro entradas high relacionadas à cadeia Firebase Web /
  @grpc/grpc-js 1.9.16, já presente no lockfile anterior; não foi aplicado downgrade
  automático nem alterada essa cadeia fora do escopo.
- Build mantém aviso de chunk Firebase maior que 500 kB.
- CI e E2E não executados; nenhuma interface foi alterada.
- Exclusões preexistentes em skills/frontend-skill preservadas fora da entrega.

## Como verificar manualmente

1. Configure ADC conforme [o guia local](../ai-local.md).
2. Execute npm run seed com --approve-email e o endereço desejado.
3. Confirme approved booleano true em members/e-mail na database ai-chess.
4. Recarregue /firebase com essa conta após publicar as regras de leitura.
