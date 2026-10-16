# 0016 — Interface escura e kit local

- **Status:** Aceito pelo usuário
- **Data:** 2026-10-16

## Contexto

O usuário aprovou abandonar a identidade, o styleguide e o kit anteriores para
priorizar o tabuleiro com tema escuro, bordas arredondadas, vidro e maior densidade.
O cabeçalho extenso e os cards separados limitavam a área útil da partida.

## Decisão

Remover `@vitru/styleguide`, estilos e fontes TheMix/Archivo. Adotar tokens locais,
fontes do sistema e um kit mínimo em `shared/ui`, com CSS Modules e Lucide.
Recriar `/styleguide` com o contrato visual do AI Chess. Essa decisão substitui
as regras de identidade visual das ADRs anteriores, preservando arquitetura por
features, acessibilidade, validação e regras do produto.

A tela de jogo dimensiona o tabuleiro pela janela e reúne status, histórico e
controles em um painel de 320 px. Peças são SVGs locais em 2D. Vidro usa CSS com
alternativa opaca, sem biblioteca ou serviço adicional. Diálogos nativos garantem
modalidade e cancelamento por teclado; testes reais verificam o contrato.

## Alternativas consideradas

- Apenas trocar tokens do pacote: manteria a dependência e a composição rejeitadas.
- Adotar outro kit completo: adicionaria dependências antes de demonstrar necessidade.
- Retomar modelos 3D: a tentativa foi desfeita pelo usuário e fica fora do escopo.

## Consequências

O projeto passa a manter seus componentes básicos e respectivas verificações.
Testes, AGENTS.md e skills deixam de exigir a identidade anterior. Os limites de
cobertura e as validações funcionais permanecem; capturas antigas são substituídas
por referências da interface nova. Regras de jogo, dados locais e integração
Firebase não mudam. Não há tema claro, suporte mobile ou publicação nesta entrega.
