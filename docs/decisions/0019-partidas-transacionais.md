# 0019 - Partidas por comandos transacionais

- **Status**: Aceito no plano de partidas autorizado na conversa
- **Data**: 2026-10-16

## Decisão

Manter leitura privada pelo Firestore e todas as gravações na callable
aiChessGame, com App Check, identidade Google e aprovação. A database continua
exclusivamente ai-chess. O backend verifica proprietário e lê a aprovação dentro
de cada transação, inclusive antes de persistir a resposta do modelo.

Cada jogo versão 1 guarda cor, revisão, histórico reconstruível, resultado,
proposta de empate e estado da IA. Movimentos da IA registram modelo, raciocínio
padrão e explicação curta. Histórico fica no documento da partida; exclusão remove
o documento inteiro. Falhas de limite de documento do provedor são explícitas,
sem apagar ou truncar o histórico.

Comandos humanos usam revisão e identificador idempotente; os últimos 16
identificadores são retidos, e revisões antigas continuam negadas após esse limite.
A criação usa identificador gerado uma única vez no cliente e preservado em retry.

O turno da IA é reservado por transação com token e expiração de 270 segundos.
A chamada Gemini ocorre fora da transação, que pode ter o callback repetido pelo
Firestore. Gravação final exige o mesmo token/revisão e reserva ainda válida.
Resposta antiga, partida excluída/encerrada ou aprovação revogada impedem commit.
Reserva abandonada permite retomada após expirar; uma execução do modelo pode ser
repetida após falha, mas um movimento confirmado não é duplicado.

Cada ciclo faz até três tentativas, com retries implícitos do SDK desabilitados.
Modelo indisponível, quota ou configuração inválida interrompem o ciclo. Falha
persistida exige Tentar novamente. Gemini 3.5 Flash-Lite e raciocínio padrão são
fixos neste incremento; não há seletor de modelos ainda não testados.

## Consequências

Escritas diretas do cliente continuam negadas pelas regras existentes. A função
nova requer publicação seletiva e acesso IAM de escrita na database ai-chess.
O modo local permanece isolado. A interface usa o tabuleiro existente e compõe os
mesmos estilos de layout, com estado remoto observado e sem movimentos otimistas.

[Referência: transações Firestore](https://firebase.google.com/docs/firestore/manage-data/transactions).
