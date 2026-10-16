# Modelos e raciocínio configuráveis

## Objetivo e aceite

Validar combinações reais de Gemini 3.5 Flash-Lite, 3.8 Flash e 4 Argon no backend
antes de liberá-las para criação e configuração de partidas. Preservar configuração
por lance e por chamada em andamento; nunca substituir modelo silenciosamente.

## Plano autorizado na conversa

1. Conferir documentação e SDK: default omite nível; Lite aceita minimal/low/medium/high;
   Flash 3.8 e Argon aceitam low/medium/high. Catálogo fechado, sem prompt livre.
2. Expandir aiChessProbe com consulta de catálogo e teste de uma combinação por
   clique. Persistir validação no membro após legalidade e nova aprovação.
3. Exigir validação no backend para novas combinações; preservar o padrão já
   validado pelo proprietário e jogos antigos. Catálogo informa data do teste.
4. Adicionar revisão independente de configuração: mudanças valem na próxima
   chamada e não invalidam nem sobrescrevem a configuração da chamada ativa.
5. Integrar seletores na criação e no painel, histórico por lance e teste de IA.
6. Testar autorização, configuração inválida/não validada, concorrência e retomada;
   executar validate, regras/emulador e E2E, revisar e documentar.

## Arquivos e fronteiras

Backend: catálogo, probe, gerador, store e comandos de jogos em functions/src.
Frontend: catálogo/contexto/seletores públicos de ai-player; games usa somente
exportações públicas. access compõe o provider após aprovação. Testes e docs
acompanham cada incremento. Nenhuma dependência adicional.

## Riscos e limites

Documentação não comprova acesso no projeto. Testes reais exigem publicar as duas
funções e secret existente, com login e App Check. Validar uma combinação não
valida outras; resultados não garantem disponibilidade futura. Cada clique pode
gerar cobrança. Limites existentes de tokens/prazo continuam explícitos.
Sem alteração de modelo em chamada ativa, pensamento interno, outros provedores,
credenciais no navegador ou configuração livre de orçamento de tokens.
