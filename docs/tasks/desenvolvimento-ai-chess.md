# Desenvolvimento completo do AI Chess

## Objetivo

Implementar o PRD aprovado e um modo local de testes com movimentos aleatórios legais, avançando até um bloqueio externo confirmado. Plano autorizado na conversa em 2026-10-16.

## Escopo e solução

Preservar React, TypeScript, Vite e styleguide. Separar regras de xadrez, armazenamento e oponente. O modo local não usa autenticação, Firebase ou chamadas de IA e mantém dados apenas neste navegador. A versão conectada mantém aprovação e jogos privados; falhas nunca ativam o modo local silenciosamente.

## Sequência de entregas

- [x] Atualizar contratos de produto e registrar este plano.
- [x] Implementar domínio de xadrez e contrato de partida/oponente; avaliar chess.js para legalidade, complementando condições de empate quando necessário.
- [x] Construir tabuleiro por clique e teclado, orientação pela cor, promoção e painel à direita.
- [x] Implementar modo local: lista, criação, persistência versionada, retomada, exclusão, desistência e empates; oponente sorteia entre movimentos legais.
- [x] Testar modo local, concorrência, falhas de armazenamento e jornada no Chromium.
- [x] Confirmar modelos, raciocínio e autorização no backend Gemini, conforme ADR 0018.
- [x] Integrar login Google, aprovação administrada no console e revogação.
- [x] Integrar persistência privada Firestore ai-chess, regras, índice e operações concorrentes; publicação de aiChessGame e partida real pendentes.
- [x] Integrar geração no backend com resposta estruturada, explicação curta e validação independente (ADR 0018 substitui firebase/ai no cliente); jogo real depende da nova função publicada.
- [x] Implementar três tentativas por ciclo e recuperação sem duplicações com o modelo padrão validado.
- [x] Receber confirmação do proprietário dos três modelos e todos os níveis; registrar os 13 pares em settings/ai-models.
- [ ] Completar testes com emuladores e validação real autorizada, documentação e evidências.

## Modo local: critérios de aceite

- [x] Criar partida com brancas, pretas ou aleatório, jogar sem credenciais ou rede externa e retomar após recarregar.
- [x] O computador sempre escolhe movimento legal; fonte aleatória substituível em testes.
- [x] Identificar claramente oponente aleatório, sem justificativas fictícias de IA.
- [x] Mesmas regras clássicas, promoção, desistência e empates; política aleatória de oferta/resposta de empate documentada.
- [x] Persistência confirma gravações; corrupção/conflito não apaga dados silenciosamente.
- [x] Não acessar Firebase nem oferecer um bypass de autorização na versão conectada.
- [x] npm run validate e E2E Chromium passam, mantendo limites de cobertura.

## Suposições

Modo local é um modo explícito de desenvolvimento, isolado dos jogos remotos. Aleatoriedade controlável nos testes. Dados locais não são sincronizados automaticamente com Firebase. Negociação local de empate pode ser simulada por decisão aleatória identificada no painel.

## Não escopo

Mobile, multiplayer humano, relógio, desfazer movimentos, painel administrativo, importação/exportação, compras, criação de credenciais, ampliação de permissões persistentes e publicação.

## Riscos e bloqueios

Os modelos solicitados não tiveram suporte confirmado. A documentação oficial retornou HTTP 403. A configuração pública foi fornecida e aplicada localmente; o projeto real ainda não pôde ser validado. Regras Firestore não autorizam automaticamente chamadas AI Logic: é obrigatório demonstrar a fronteira de autorização. Não substituir SDK/provedor/modelos silenciosamente. Um bloqueio da integração remota não impede concluir a versão local.

## Situação atual

Modo local entregue e validado; detalhes na [evidência](../entregas/2026-10-16-modo-local-ai-chess.md).
O usuário forneceu a configuração pública do projeto compartilhado e determinou
uso exclusivo da database ai-chess e site roda-chess. Cliente, login e leitura
privada estão preparados com testes simulados. O upgrade para Node 24 foi
autorizado para usar o Firebase 13. A validação remota está bloqueada: Firestore,
Authentication e AI Logic retornam HTTP 403 na política de rede atual. Regras,
índices, persistência de jogos, autorização efetiva da IA e suporte dos modelos
ainda não foram validados. Nenhuma permissão foi ampliada e não houve deploy.

### Atualização — ambiente local IA

Os três identificadores agora constam da documentação oficial. O ambiente tem
configuração pública local, App Check Enterprise com debug restrito, comando
`dev:ai` em localhost:5174 e diagnóstico `ai:check`. Consulte o
[passo a passo](../ai-local.md). A geração de tokens/registro no console e a
validação real de autenticação, membros e modelos permanecem pendentes. A porta
5173 estava ocupada e seu servidor foi preservado. Nenhum serviço remoto foi
alterado ou publicado.

### Atualização — teste de IA no backend

O usuário comprovou login, aprovação e leitura vazia por captura da tela,
confirmou Blaze e autorizou geração no backend. Callable aiChessProbe e botão de
teste preparados: App Check, conta Google ativa/verificada, aprovação antes/depois,
uma abertura legal com modelo padrão e sem gravação. Testes locais usam dependências
injetadas; secret, publicação e confirmação real do modelo continuam pendentes.
Veja a [ADR 0018](../decisions/0018-geracao-gemini-no-backend.md).

## Incremento de modelos/raciocínio — 2026-10-16

Catálogo documentado, teste individual com evidência privada no backend e seleção
por chamada implementados. O padrão anteriormente validado continua disponível;
os outros 12 pares ficam como candidatos até teste real. A revisão de configuração
não invalida a chamada ativa. As duas funções foram publicadas com autorização explícita do proprietário.
Após a publicação, o proprietário confirmou na conversa que os três modelos
respondem corretamente. O relato não discrimina níveis: a liberação de cada par
continua dependendo da evidência individual salva pelo teste no backend. Ver [plano](modelos-raciocinio.md) e
[ADR 0020](../decisions/0020-catalogo-validado-e-configuracao-da-ia.md).

## Interface Gemini e catálogo compartilhado — 2026-10-16

O proprietário confirmou explicitamente todos os modelos e opções de raciocínio.
O registro administrativo settings/ai-models foi gravado e relido na database
ai-chess, com 13 evidências. A interface principal passa a mostrar login ou Meus
jogos, com criação em modal; o header tem Jogar com Gemini e menu de perfil.
A consulta do catálogo global mantém aprovação e validação no backend. Detalhes
na [ADR 0021](../decisions/0021-sessao-e-catalogo-compartilhado.md) e no
[plano da interface](interface-gemini-perfil.md).
