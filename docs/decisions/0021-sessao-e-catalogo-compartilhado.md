# ADR 0021 — Sessão no header e catálogo validado do projeto

- **Status:** aceita por solicitação do proprietário
- **Data:** 2026-10-16

## Contexto

O proprietário solicitou login/perfil no header, uma biblioteca simples de jogos,
criação em modal e remoção do painel de testes. Confirmou que todas as configurações
de modelo/raciocínio já foram testadas e autorizou um registro no Firestore.

## Decisão

A feature access fornece AccessProvider e HeaderAccount por sua API pública.
Uma única assinatura compartilha sessão, aprovação e identidade entre header e
página. Nome/foto vêm de Authentication; foto ausente ou com falha usa iniciais.
Perfil não equivale a aprovação: conta negada continua com opção de sair, sem jogos.

A conexão é carregada sob demanda ao entrar em /firebase ou clicar em login.
Navegar entre telas reutiliza a sessão ativa. Abrir o modo local isoladamente não
inicializa Firebase; ações explícitas de conta são independentes do motor local.
Não armazenamos perfil em um cache próprio nem novas credenciais no navegador.

/firebase passa a mostrar login ou Meus jogos. Nova partida usa Dialog, bloqueia
fechamento enquanto salva e navega somente após confirmação. O painel de testes
foi removido. /styleguide permanece acessível diretamente, sem item no header.

settings/ai-models, na database ai-chess, guarda versão 1 e validations por chave
modelo__raciocínio, com modelo, nível, versão da evidência e validatedAt. O seed
administrativo registra os 13 pares após --confirmed-by-owner e confere a leitura
persistida. A origem é owner-confirmation: registra o relato do proprietário,
não afirma que o seed executou testes. Registros individuais anteriores são
preservados como compatibilidade. O catálogo global só aceita evidências válidas
para pares do catálogo fechado e não substitui a aprovação do membro.

O navegador consulta catálogo pelo backend existente; não ganha escrita nem leitura
direta de settings. aiChessProbe permanece como API protegida de catálogo/diagnóstico,
sem painel no fluxo normal. Criação e configuração mantêm verificação no backend.

Select mantém a semântica nativa e utiliza appearance: base-select e ::picker(select)
para personalizar a lista no Chromium atualizado, alvo do produto. Cor, superfície,
raio, foco e realce vêm dos tokens; o popup ocupa a camada superior e funciona dentro
do modal. Outros navegadores mantêm fallback nativo funcional. Referência:
[Chrome Developers](https://developer.chrome.com/blog/a-customizable-select).

## Consequências

- Não exige nova dependência, regra Firestore, permissão ou credencial.
- Registro global precisa de gravação administrativa; o frontend não se autoaprova.
- Funções precisam ser atualizadas seletivamente para ler o novo registro.
- Sucesso anterior não garante disponibilidade futura de um modelo.
- Confirmação do proprietário é a fonte de validação dos 13 pares nesta alteração.
- Header mantém 48 px e a geometria do tabuleiro; menus e modais têm foco/teclado.

A biblioteca de partidas locais acompanha as mesmas linhas compactas e criação
em modal, preservando exclusão confirmada, dados salvos, motor e tabuleiro.
