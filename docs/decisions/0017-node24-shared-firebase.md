# 0017 - Node 24 e isolamento do Firebase compartilhado

- **Status**: Aceito pelo usuário
- **Data**: 2026-10-16

## Contexto

O usuário forneceu a configuração pública de um projeto Firebase compartilhado, determinou a database `ai-chess` e o site `roda-chess`, e autorizou upgrade para Node 24. A instalação inicial do Firebase 13 em Node 22 falhou por exigência do SDK de IA de Node >=24.12.0.

## Decisão

Usar Node 24, com engines >=24.12.0 e <25, mantendo npm 10.6.0. Fixar Firebase 13.0.0 e atualizar .nvmrc, CI, lockfile e setup do ambiente em conjunto. Não desativar engine-strict.

Inicializar somente o app cliente nomeado `ai-chess` e `getFirestore(app, 'ai-chess')` no projeto `timekeeper-d9a0a`. Não usar a database padrão ou os endereços de Realtime Database/Storage presentes no snippet, pois não são necessários. Não adicionar Analytics.

Guardar configuração pública em arquivo local ignorado e documentar seus campos. A rota Firebase é carregada sob demanda, sem inicialização no modo local. Implementar observação de sessão Google e aprovação, limpeza dos dados em revogação e consulta privada de resumos de jogos. Não implementar escrita remota sem validar autorização e esquema.

## Consequências

A configuração fornecida resolve a identificação do projeto, mas a política de rede atual bloqueia Firestore, Authentication e AI Logic com HTTP 403. Os testes locais usam serviços simulados e não provam regras do backend ou disponibilidade dos modelos. Nenhuma regra, índice ou recurso remoto foi publicado. A autorização por lista de membros nas chamadas de IA ainda precisa de prova técnica; o envio de token pelo SDK não basta para concluir que esse controle exista.
