# ADR 0024 — Personalização visual local

- Status: aceita pelo plano aprovado na conversa
- Data: 2026-10-16

## Contexto

O usuário solicitou novos conjuntos de peças, temas independentes para site e
board, modal pelo menu da conta e preview de toda opção. O modo local deve
continuar sem Firebase e as regras/relógios não podem depender da aparência.

## Decisão

Criar customization com catálogo fechado e persistência versionada no navegador.
Salvar apenas IDs e manter rascunho até Aplicar. Usar tokens locais completos por
variante, contextos React e SVGs originais locais. Chess exporta a fronteira de
aparência das peças; customization depende dessa API, sem dependência inversa.
Preservar o padrão atual e compartilhar escolhas entre modos/contas neste
navegador. Disponibilizar o modal também sem login.

## Consequências

Sem backend, Storage Firebase, dependências novas ou chamadas externas. As
preferências não acompanham a conta em outros navegadores e permanecem após
logout. Entre abas, o último Aplicar confirmado prevalece; rascunhos são locais.
Dados inválidos são preservados e recebem backup antes de substituição explícita.
HTML estático exibe o tema padrão até o JavaScript aplicar a preferência antes do
paint React. Geração por IA durante o uso, upload e catálogo remoto estão fora
deste incremento.

Toda opção deve manter preview fiel, contraste AA, foco e dimensões do tabuleiro.
O styleguide estrito passa a exigir paletas completas para cada tema oferecido.
