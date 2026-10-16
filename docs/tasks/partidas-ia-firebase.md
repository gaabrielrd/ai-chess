# Partidas Firebase com IA

Plano autorizado na conversa em 2026-10-16 após teste real de abertura fornecido
pelo usuário. Implementar a partida com Gemini 3.5 Flash-Lite e raciocínio padrão,
preservando layout e isolamento do modo local.

## Sequência

1. Reutilizar autenticação do backend, regras clássicas e gerador Gemini.
2. Criar comandos transacionais de criação, jogada, encerramento e exclusão.
3. Reservar o turno da IA com revisão/token/expiração, gerar fora da transação,
   validar e salvar uma única resposta. Até três tentativas por ciclo; falha
   exige ação do usuário, retomada não duplica movimentos.
4. Integrar criação/lista e rota de partida privada com observação Firestore.
5. Preservar controles de promoção, empate e desistência; tratar erros de rede
   e acesso sem confirmar gravações não concluídas.
6. Testar regras, autorização, concorrência real no emulador, UI e modo local;
   executar validate e E2E, revisar diff e documentar entrega.

## Critérios

- Somente membro aprovado opera partidas próprias, inclusive por chamada direta.
- Cliente não escreve jogos diretamente, nem escolhe prompt/modelo arbitrário.
- Cor brancas/pretas/aleatório; IA inicia quando humano tem pretas.
- Legalidade e fim de jogo validados no backend; revisão impede ações antigas.
- Movimento da IA registra modelo, raciocínio padrão e explicação curta.
- Retomada e chamadas concorrentes não duplicam movimentos.
- Erros preservam a posição confirmada e permitem recuperação explícita.

## Não escopo e riscos

Novos modelos, níveis de raciocínio, mudança visual, publicação automática,
multiplayer e relógio. Reaproveitar secret existente. A nova função exigirá
publicação seletiva e teste real; a transação nunca deve executar a chamada ao
modelo, pois o Firestore pode repetir o callback.
