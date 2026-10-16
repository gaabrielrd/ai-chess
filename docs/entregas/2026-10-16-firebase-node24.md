# Preparação do acesso Firebase e upgrade para Node 24

- **Data**: 2026-10-16
- **Branch**: `work`
- **Plano de origem**: [desenvolvimento completo](../tasks/desenvolvimento-ai-chess.md) e autorização de Node 24 na conversa

## Objetivo

Preparar o acesso Google e a leitura de aprovação/jogos no projeto compartilhado fornecido, sem tocar na database padrão, mantendo o modo local independente. Atualizar runtime, CI e ambiente salvo para Node 24.

## Funcionalidades entregues

- Configuração pública em `.env.local` ignorado e campos documentados em `.env.example`.
- Cliente Firebase nomeado `ai-chess`, solicitando exclusivamente a database Firestore `ai-chess` no projeto `timekeeper-d9a0a`.
- Rota `/firebase` carregada sob demanda, com login Google, saída, aprovação e revogação observadas e consulta de resumos de jogos próprios.
- Tratamento de cancelamento/bloqueio de popup, falhas de rede, permissão e registros incompatíveis em português.
- Dados da tela limpos ao perder aprovação; nenhum SDK Firebase inicializado no modo local.
- Node 24.19.0 e npm 10.6.0 no ambiente, `.nvmrc` 24, engines >=24.12.0 <25 e CI atualizado.
- Firebase 13.0.0 fixado, com integridade no lockfile. Não foi desabilitado engine-strict.

## Critérios de aceite deste incremento

- [x] Testes verificam getFirestore com database ai-chess explícita, nunca (default).
- [x] Sessão, aprovação, revogação, consulta por ownerUid e ordenação são exercitadas com SDK simulado.
- [x] O modo local continua jogável sem chamadas externas, inclusive com Firebase configurado.
- [x] Instalação congelada, validação, E2E e servidor de desenvolvimento foram testados com Node 24.
- [ ] Login, regras e autorização no projeto real: bloqueados pela política de rede.
- [ ] Disponibilidade dos modelos e proteção das chamadas de IA: não verificadas.

## Arquivos alterados

| Área                                            | Mudança                                                               |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| `.nvmrc`, `package.json`, lockfile, CI          | Node 24 e Firebase 13                                                 |
| `src/shared/config/`, `src/vite-env.d.ts`       | Campos públicos opcionais e validação de configuração completa        |
| `src/shared/services/`                          | Cliente nomeado e teste de isolamento da database                     |
| `src/features/access/`                          | Fluxo Google, aprovação, consulta e testes                            |
| Rotas e página inicial                          | Entrada conectada sob demanda                                         |
| README, AGENTS, arquitetura, ADR 0017 e backlog | Contratos, runtime e bloqueio atual                                   |
| Ambiente salvo                                  | install_script e start_skill atualizados; nenhum domínio acrescentado |

## Testes

- `firebaseConfig.test.ts`: modo local sem configuração, configuração parcial e campos públicos completos.
- `firebaseClient.test.ts`: app dedicado, database nomeada, reutilização do app correto e falta de configuração.
- `firebaseAccess.test.ts`: login/saída, aprovação, revogação, callbacks antigos, consulta privada e erros traduzidos.
- `FirebasePage.test.tsx`: carregamento, login, acesso negado, lista, vazio, limpeza de dados e falhas.
- Suítes de xadrez, persistência e E2E local preservadas.

## Validações executadas

O script completo de inicialização do ambiente foi executado com Node 24.19.0 e npm 10.6.0, código de saída 0:

```text
Toolchain OK: npm 10.6.0.
added 460 packages in 9s
Test Files  15 passed (15)
Tests  91 passed (91)
Statements   : 96.7%
Branches     : 94.63%
Functions    : 98.19%
Lines        : 97.09%
ℹ tests 47
ℹ pass 47
ℹ fail 0
Smoke test do bundle OK.
1 skipped
5 passed (14.2s)
```

A instalação executou prepare/Husky e sincronizou 12 skills por destino. `npm run validate` passou, incluindo arquitetura, documentação, styleguide, formato, lint, tipos, testes, bundle e smoke HTTP. O servidor foi reiniciado em Node 24 e serviu HTML e módulo React corretamente.

O E2E usou Chromium 154 instalado e a configuração externa do ambiente. Um teste de imagem foi pulado por ausência de baseline Linux; não representa teste visual aprovado. Não houve execução de CI, publicação ou teste de restauração em nova tarefa.

## Falhas investigadas e correções

Firebase 13 inicialmente recusou Node 22, pois @firebase/ai 3 exige >=24.12.0. A versão 12.19.0 foi usada durante a preparação, depois substituída por 13.0.0 após autorização explícita do upgrade. O estado final foi reinstalado com npm ci e validado em Node 24.

## Fora do escopo deste incremento

Escrita de jogos/membros no Firebase, implantação de regras ou índices, publicação do site roda-chess, configuração de Analytics/Realtime Database/Storage, criação de credenciais, chamadas a modelos reais e ampliação de permissões.

## Bloqueio atual e requisitos para retomar

As requisições de leitura para firestore.googleapis.com, identitytoolkit.googleapis.com e firebasevertexai.googleapis.com retornaram HTTP 403 na política restrita do ambiente. Essa falha de rede não estabelece que uma credencial adicional seja necessária; nenhuma foi solicitada. A política permaneceu inalterada.

É necessário resolver acesso aos serviços e à documentação oficial pelo fluxo de configuração autorizado antes de verificar login real, regras, índices e suporte dos modelos. A autenticação enviada pelo SDK AI Logic foi identificada no código da dependência, mas isso não comprova avaliação da lista de membros. A integração deve demonstrar proteção efetiva das chamadas antes de habilitar partidas remotas, sem substituir provedor ou modelos silenciosamente.

As regras atuais do projeto compartilhado não foram lidas nem alteradas; testes simulados do cliente não comprovam isolamento no backend. Os caminhos members/e-mail e games são o contrato preparado, não uma migração já aplicada. O site roda-chess foi registrado como destino, sem deploy.

Install_script e start_skill foram salvos em draft para Node 24. O salvamento não publica o ambiente; revisão e publicação são ações do usuário nas configurações.

## Como verificar manualmente

1. Usar Node 24.12.0 ou superior dentro da linha 24 e npm 10.6.0; executar npm ci e npm run dev.
2. Abrir o modo local e confirmar que segue funcionando sem autenticação e sem chamadas externas.
3. Abrir `/firebase`; usar a configuração pública já fornecida e observar o acesso Google.
4. Somente após desbloquear serviços e validar regras, verificar membros aprovados e lista privada. Não interpretar uma falha de rede como usuário não aprovado ou aprovação de regras.
