# Desenvolvimento completo do AI Chess

## Objetivo

Implementar o PRD aprovado e um modo local de testes com movimentos aleatórios legais, avançando até um bloqueio externo confirmado. Plano autorizado na conversa em 2026-10-16.

## Escopo e solução

Preservar React, TypeScript, Vite e styleguide. Separar regras de xadrez, armazenamento e oponente. O modo local não usa autenticação, Firebase ou chamadas de IA e mantém dados apenas neste navegador. A versão conectada mantém aprovação e jogos privados; falhas nunca ativam o modo local silenciosamente.

## Sequência de entregas

- [ ] Atualizar contratos de produto e registrar este plano.
- [ ] Implementar domínio de xadrez e contrato de partida/oponente; avaliar chess.js para legalidade, complementando condições de empate quando necessário.
- [ ] Construir tabuleiro por clique e teclado, orientação pela cor, promoção e painel à direita.
- [ ] Implementar modo local: lista, criação, persistência versionada, retomada, exclusão, desistência e empates; oponente sorteia entre movimentos legais.
- [ ] Testar modo local, concorrência, falhas de armazenamento e jornada no Chromium.
- [ ] Confirmar modelos, raciocínio e autorização de chamadas no Firebase AI Logic antes da integração real.
- [ ] Integrar login Google, aprovação administrada no console e revogação.
- [ ] Integrar persistência privada Firebase (proposta: Firestore), regras, índices e operações concorrentes.
- [ ] Integrar firebase/ai com resposta estruturada, explicação curta e validação independente.
- [ ] Implementar três tentativas por ciclo, troca de configuração para próxima chamada e recuperação sem duplicações.
- [ ] Completar testes com emuladores e validação real autorizada, documentação e evidências.

## Modo local: critérios de aceite

- [ ] Criar partida com brancas, pretas ou aleatório, jogar sem credenciais ou rede externa e retomar após recarregar.
- [ ] O computador sempre escolhe movimento legal; fonte aleatória substituível em testes.
- [ ] Identificar claramente oponente aleatório, sem justificativas fictícias de IA.
- [ ] Mesmas regras clássicas, promoção, desistência e empates; política aleatória de oferta/resposta de empate documentada.
- [ ] Persistência confirma gravações; corrupção/conflito não apaga dados silenciosamente.
- [ ] Não acessar Firebase nem oferecer um bypass de autorização na versão conectada.
- [ ] npm run validate e E2E Chromium passam, mantendo limites de cobertura.

## Suposições

Modo local é um modo explícito de desenvolvimento, isolado dos jogos remotos. Aleatoriedade controlável nos testes. Dados locais não são sincronizados automaticamente com Firebase. Negociação local de empate pode ser simulada por decisão aleatória identificada no painel.

## Não escopo

Mobile, multiplayer humano, relógio, desfazer movimentos, painel administrativo, importação/exportação, compras, criação de credenciais, ampliação de permissões persistentes e publicação.

## Riscos e bloqueios

Os modelos solicitados não tiveram suporte confirmado. A documentação oficial retornou HTTP 403. O projeto Firebase do usuário não foi identificado/configurado no checkout. Regras Firestore não autorizam automaticamente chamadas AI Logic: é obrigatório demonstrar a fronteira de autorização. Não substituir SDK/provedor/modelos silenciosamente. Um bloqueio da integração remota não impede concluir a versão local.
