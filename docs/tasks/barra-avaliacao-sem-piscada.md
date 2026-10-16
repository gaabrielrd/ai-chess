# Atualização contínua da barra de avaliação

## Objetivo e autorização

Pedido de 2026-10-16: manter a barra sempre visível após movimentos e animar os
valores. Implementar na branch ativa, conforme continuidade da tarefa anterior.

## Diagnóstico e solução

A chave por posição remonta o componente, zera a pontuação e impede a transição
CSS; a regra de aria-busy também altera sua opacidade. Remover a remontagem,
preservar a última avaliação enquanto calcula e retirar a mudança de opacidade.
Identificar a análise pelo FEN inicial e pelos lances, evitando recalcular somente
por atualizações de revisão, mensagem ou configuração. Resultados antigos seguem
cancelados e descartados.

## Sequência e arquivos

1. Atualizar EvaluationBar.tsx: componente persistente, estado com posição
   analisada e última avaliação, indicador acessível de atualização e erro.
2. Remover a opacidade de carregamento no CSS Module; manter animação com token
   existente e respeito à preferência de movimento reduzido.
3. Cobrir permanência do DOM/valor, transição ao novo resultado, cancelamento,
   metadados sem reanálise e erro com último valor preservado.
4. Validar pacote isolado das edições concorrentes, revisar e registrar entrega.

## Critérios de aceite

- Mesmo elemento visual durante novos lances, sem sumir, clarear ou zerar.
- Último valor e proporção preservados até nova avaliação, que anima pela altura.
- Texto acessível distingue atualização/valor anterior e falha de análise.
- Análises antigas não sobrescrevem a nova posição nem o resultado encerrado.
- Não repetir cálculo por mudanças apenas em metadados.
- Testes e validate verdes no pacote desta tarefa; sem alteração do trabalho alheio.

## Riscos e não escopo

O último valor é temporariamente da posição anterior; informar esse estado sem
substituir a pontuação visual. Preservar cancelamento e movimento reduzido.
Não alterar algoritmo, chamadas de IA, dados, layout ou outras telas em edição.
