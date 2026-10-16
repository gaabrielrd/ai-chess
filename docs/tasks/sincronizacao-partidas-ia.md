# Feedback e sincronização das partidas IA

## Objetivo e requisitos

Atender aos três problemas relatados: lance humano imediato, operações já salvas
visíveis sem recarregar e estado da IA coerente com a posição persistida.

## Plano

1. Aplicar lance legal como posição provisória em useRemoteGame; bloquear novas
   ações enquanto salva, reconciliar pela revisão e reverter na recusa.
2. Acrescentar leitura explícita do servidor em remoteGames e reconciliar após
   sucesso ou falha HTTP, sem reenviar o movimento.
3. Consultar a cada cinco segundos durante operações/vez da IA e ao voltar à
   janela ou conexão. Ignorar revisões antigas e liberar esperas por confirmação.
4. Atualizar RemoteGamePage, testes de tela/serviço e documentação; executar
   validate e revisar o diff.

## Suposições, riscos e não escopo

O servidor continua sendo a autoridade. Não permitir edição offline, não alterar
regras, backend, modelos nem modo local. Consultas adicionais têm custo de leitura;
rodar apenas com a aba visível durante espera e nos eventos de retorno.
Uma posição provisória pode ser revertida; apresentá-la como salvando, sem
anunciar confirmação antecipada. Uma chamada antiga não pode bloquear a seguinte.

## Aceite

- Lance legal visível antes da resposta HTTP, sem duplicação por cliques.
- Resposta perdida reconciliada sem desfazer transação confirmada.
- Recusa reverte lance e apresenta erro recuperável.
- Atualização da IA recuperada sem reload quando listener atrasa.
- Cache antigo não substitui revisão nova; consultas são limpas ao desmontar.
