# ADR 0026 — Entrada pública pura do xadrez para workers

- Status: aceita como correção do funcionamento solicitado na conversa
- Data: 2026-10-16

## Contexto

A avaliação progressiva falha no Vite de desenvolvimento com document is not
defined em @vite/client. localEngine importava replay pelo index principal de
chess, que também exporta componentes/CSS. No desenvolvimento, esses módulos
trazem o cliente HMR para o worker; no build, tree shaking removia essa cadeia.
Os testes anteriores contra build/preview não detectavam a falha.

## Decisão

Criar chess/worker/index.ts como entrada pública específica contendo apenas
reexports de replay e tipos do domínio. O motor passa a consumi-la, mantendo a
mesma lógica. O index principal e os demais consumidores permanecem compatíveis.

Autorizar somente essa entrada adicional no verificador de arquitetura; internos
de chess e entradas adicionais de outras features continuam proibidos. A entrada
pura não pode importar UI, CSS ou inicialização de navegador. Não duplicar replay
nem contornar a fronteira com imports de arquivos internos.

Adicionar projeto chromium-dev à suíte E2E normal, com Vite real e dois testes
do worker nos modos local/Gemini. Preservar build/preview, fronteiras, fontes,
regras, análise e persistência anteriores. Nenhuma dependência nova.

## Consequências

O mesmo worker executa em desenvolvimento e produção sem depender de DOM. A suíte
inicia dois servidores locais e cobre os dois ambientes. As fixtures Gemini
simulam transporte/autorização; o cálculo e os módulos do worker são reais.
