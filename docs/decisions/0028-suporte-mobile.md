# ADR 0028: Suporte mobile no navegador

- Status: aceita
- Data: 2026-10-16

## Contexto

O plano aprovado na conversa amplia o produto antes limitado ao computador.
A largura mínima de 760 px e o painel fixo de 320 px impediam uso em celulares.

## Decisão

Adaptar as páginas existentes a partir de 360 px, sem aplicativo nativo ou PWA.
Até 1000 px, empilhar tabuleiro e painel; usar largura do contêiner para board e
avaliação, permitindo rolagem vertical e limitando a altura do histórico.
Preservar a composição desktop e seus testes de geometria e imagens.

Toque usa seleção de origem/destino; não capturar touch no hook de arraste,
preservando a rolagem nativa. Mouse e caneta mantêm arraste. Pré-movimentos,
promoção e comandos continuam nos mesmos fluxos e validações existentes.

Adaptar header, bibliotecas, administração e personalização por CSS Modules.
Usar tokens locais para alvos de 44 px e campos de 16 px. A exceção são casas
do board, divididas em oito colunas. Dialog conserva showModal, contenção de
foco e retorno; no mobile, corpo rolável e altura máxima dinâmica.

## Consequências

Sem dependência nova, formatos persistidos ou mudanças de backend. Relógios
continuam sem pausa, workers conservam regras de visibilidade e Gemini mantém
aprovação/propriedade. Emulação Chromium com toque cobre os fluxos automatizados;
ela não comprova login/App Check reais, teclado virtual ou bloqueio da tela em
Android/Chrome e iPhone/Safari. Essas verificações em aparelhos são pendentes
até execução real, sem substituir autenticação por outro fluxo silenciosamente.
