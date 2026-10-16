# Aprofundamento progressivo da avaliação

## Objetivo e autorização

Pedido na conversa de 2026-10-16: continuar calculando níveis da árvore enquanto
nenhum novo movimento for feito. Implementação autorizada pela solicitação.

## Requisitos e solução

- Publicar cada profundidade completa, preservando a última pontuação enquanto
  calcula a próxima; profundidade disponível no tooltip/texto acessível.
- Usar busca local em Web Worker, independente da dificuldade do adversário,
  sem chamadas de IA ou gravações na partida.
- Cancelar e terminar o worker quando posição muda, partida termina ou componente
  desmonta. Respostas antigas não substituem posição nova.
- Suspender em aba oculta e retomar a mesma busca. Metadados e aparência não
  reiniciam análise. Manter primeira avaliação rápida e animação sem piscada.
- Reutilizar negamax/alfa-beta existente; profundidades 1 a 64 meios-lances,
  encerrando antes em posição terminal ou mate comprovado. Só o worker usa essa
  extensão; o adversário conserva dificuldades e orçamento anteriores.

## Sequência e arquivos

1. Adaptar localEngine.ts para publicar iterações completas e compartilhar a
   conversão de pontuação; manter analyzePosition curto para consumidores existentes.
2. Criar evaluationWorker.ts, evaluation.worker.ts e progressiveEvaluation.ts
   para protocolo, visibilidade, erros, cancelamento e término do worker.
3. Atualizar EvaluationBar.tsx para resultados incrementais e profundidade, sem
   mudar geometria, regras, relógios, persistência nem chamadas remotas.
4. Testar busca, serviço, worker, barra, integração conectada e Chromium.
5. Atualizar documentação, validar, revisar diff e registrar evidência/commit.

## Riscos, suposições e não escopo

Mais profundidade consome CPU e pode levar bastante tempo em posições complexas;
Web Worker preserva a thread da interface e pausas cooperativas permitem suspensão.
O limite de 64 é técnico e não promete alcançar essa profundidade nem força Elo.
A heurística continua simples; a pontuação pode oscilar a cada nível. Sem
Stockfish, novas dependências, tabela de transposição, variantes ou ajuste da IA.

## Critérios de aceite

- A mesma posição recebe profundidades crescentes acima de dois meios-lances.
- Somente níveis completos são publicados, mantendo valor e elemento visuais.
- Aba oculta suspende trabalho; nova posição/término cancela e descarta resultados antigos.
- Nenhum lance/comando/gravação é produzido pela análise; adversário mantém seu contrato.
- Orientação, sinais, mate/empate, movimento reduzido e layout permanecem válidos.
- Testes, npm run validate e E2E passam; documentação e entrega são registradas.
