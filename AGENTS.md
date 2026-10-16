# Instruções do projeto

## Leia primeiro

1. README.md
2. docs/architecture.md
3. docs/development-process.md
4. docs/testing.md
5. docs/styleguide.md (antes de qualquer trabalho de interface)

## Processo obrigatório

1. Entenda a solicitação e os critérios de aceite.
2. Inspecione os arquivos relevantes e os testes existentes.
3. Apresente um plano para mudanças que afetam vários arquivos.
4. Mantenha as alterações dentro do escopo solicitado.
5. Adicione ou atualize testes para mudanças de comportamento.
6. Execute `npm run validate`.
7. Revise o diff final.
8. Atualize a documentação afetada.
9. Registre a evidência da entrega em `docs/entregas`.

## Arquitetura

- Organize as capacidades do produto em `src/features`.
- Não importe arquivos internos de outra feature.
- Use as exportações públicas das features (index.ts).
- Em código de worker, consuma o xadrez pela entrada pública pura `@/features/chess/worker` (worker/index.ts), sem UI, CSS ou inicialização de navegador; preserve essa exceção específica no verificador (ADR 0026).
- Mantenha APIs externas e armazenamento do navegador atrás de serviços.
- Mantenha `shared` neutro em relação ao domínio.
- Não adicione abstrações sem necessidade demonstrada.

## Estilo e interface

- Siga `docs/styleguide.md`.
- Use os tokens locais de `src/styles/tokens.css`; não escreva cor literal em CSS de componente.
- Use ícones de `lucide-react`, com `icon` e `icon-sm` para tamanho menor.
- Use fontes de sistema definidas nos tokens; não adicione fontes nem CDN.
- Mantenha estilos de componente no CSS Module correspondente.
- Monte controles e estados com `@/shared/ui`; acrescente componentes somente com necessidade demonstrada.
- Use `Input` e `Select` locais nos formulários; controles novos devem ter label associado.
- Preserve carregando, vazio, erro e sucesso nas telas com dados.
- Preserve contraste AA, foco visível, teclado e preferência por movimento reduzido.
- Use `Dialog` local para promoção e confirmações; preserve modalidade, Esc e retorno de foco.
- Priorize o tabuleiro nas janelas de computador e mantenha rolagem do histórico dentro do painel.
- Preserve o layout a partir de 360 px e valide toque, rolagem e diálogos em `e2e/mobile.spec.ts`, sem regredir as três resoluções desktop (ADR 0028).
- Use toques em origem/destino e reserve arraste para mouse/caneta; preserve zoom e rolagem nativos.
- Mantenha `/styleguide` como referência do sistema local e `check:styleguide` estrito no validate.
- Não reintroduza o kit Vitru, TheMix ou Archivo; a ADR 0016 substitui a identidade anterior.
- Preserve temas independentes de site/tabuleiro e preview de toda opção; declare paletas completas em tokens.css e use a mesma renderização de peças no jogo e nas prévias (ADR 0024).

## Escopo

- Não expanda o escopo além do solicitado.
- Uma funcionalidade por vez.

## Produto AI Chess

- O escopo aprovado está em `docs/prd.md`; as fronteiras planejadas estão na seção `Decisões do produto` de `docs/architecture.md`.
- A ADR 0015 autoriza autenticação real e backend Firebase para este produto, preservando as demais regras do template.
- Aprovação de membros e propriedade dos jogos devem ser verificadas no backend; proteger também chamadas de IA, sem depender de bloqueios visuais.
- Confirmar suporte dos modelos e opções de raciocínio na integração antes de oferecê-los; exigir evidência válida do backend por combinação no catálogo compartilhado ou em registros individuais, sem substituir modelos silenciosamente (ADR 0020).
- Mantenha settingsRevision independente da posição: mudanças de configuração valem na próxima chamada; preserve o par da reserva ativa e os metadados históricos de cada lance.
- Validar movimentos independentemente do modelo e impedir duplicação de jogadas na persistência/retomada.
- Execute a avaliação progressiva em Web Worker, publique somente níveis completos, suspenda em aba oculta e termine a busca ao mudar a posição ou encerrar/sair; preserve os limites do adversário local (ADR 0025).
- Preserve controle de tempo imutável e sem pausa; confira prazo sob lock/transação antes de aceitar ações ou respostas da IA, com horário do servidor no Firebase (ADR 0023).
- O modo local é explícito, usa dados isolados no navegador e motor local com três dificuldades; não inicializa Firebase nem funciona como fallback de falhas da IA. O header só ativa a conexão ao entrar em Gemini ou por login explícito (ADR 0021).

## Toolchain

- Use Node 24 (mínimo 24.12.0, anterior a 25) e npm 10.6.0, conforme .nvmrc, engines e packageManager.
- No projeto Firebase compartilhado, use exclusivamente a database ai-chess; nunca inicialize a database (default), Analytics ou outros serviços sem necessidade aprovada.
- Preserve o destino único ai-chess em firebase.json; publique com --only firestore:ai-chess e --project timekeeper-d9a0a.

## Dependências

- Não adicione dependências sem explicar a necessidade.
- Prefira APIs da plataforma e dependências existentes.

## Segurança

- Nunca faça commit de segredos.
- Use App Check Enterprise; permita debug somente em DEV, modo ai-local e hostname loopback.
- Mantenha tokens de debug no navegador e fora de código, variáveis VITE_ e logs versionados.
- Use firebase-admin somente no backend Node e nas ferramentas administrativas com ADC; nunca importe no frontend nem carregue credenciais via VITE_.
- Execute geração Gemini no backend, com App Check, identidade e aprovação verificadas; mantenha AI_CHESS_GEMINI_API_KEY somente no Secret Manager (ADR 0018).
- Restrinja o deploy de IA às funções aiChessProbe e aiChessGame do codebase ai-chess no projeto timekeeper-d9a0a; não publique funções alheias ao codebase.
- Autorize administração por `role: "admin"` em `members/<e-mail em minúsculas>`, revalidada na transação; mantenha atribuição de roles fora do navegador (ADR 0022).
- Grave solicitações e decisões somente pelo backend `aiChessAccess`; a role não dispensa aprovação para jogar nem permite acessar jogos alheios.
- Restrinja publicação de acesso a `--only functions:ai-chess:aiChessAccess --project timekeeper-d9a0a`; preserve os destinos específicos de IA e Firestore.
- Mantenha settings/ai-models administrativo e fechado ao catálogo conhecido; o navegador não grava evidências nem aprova modelos. Use seed:models somente após confirmação dos testes pelo proprietário.
- Grave jogos remotos somente por comandos do backend com aprovação/propriedade/revisão verificadas na transação; execute geração fora do callback transacional e valide token/revisão antes de salvar (ADR 0019).

## Armazenamento e APIs

- Chamadas HTTP em serviços/clientes.
- Acesso a localStorage em adaptadores/repositórios.
- Leitura de `import.meta.env` só em `shared/config/env.ts`.

## Rotas

- Importe de `react-router`, nunca de `react-router-dom`.
- Acrescente rotas em `app/routes`, mantendo a curinga `'*'` por último.
- Não envolva o `<Outlet />` em `ErrorBoundary`: o `errorElement` já cobre.

## Commits

- Primeira linha no formato `tipo: descrição`, até 72 caracteres, sem ponto final.
- Não use `--no-verify` para contornar os hooks.

## Testes

- Toda mudança de comportamento deve considerar testes.
- Teste o resultado observável.
- `npm run test` aplica limites de cobertura; não os reduza para fazer passar.
- Execute também `npm run test:rules` ao alterar regras ou configuração Firebase; use somente o projeto fictício demo-ai-chess no emulador.
- Mantenha functions como workspace Node 24 e test:backend no validate; npm ci na raiz deve instalar frontend e backend.

## Documentação

- Toda decisão relevante atualiza a documentação ou uma ADR.
- Toda entrega implementada gera um registro em `docs/entregas`, com
  funcionalidades, testes e o resultado real das validações.
- Mudança que cria ou revoga uma regra atualiza este `AGENTS.md`.

## Conclusão

Uma tarefa só está concluída quando todos os itens da definição de
concluído estiverem satisfeitos. A lista fica em
`docs/development-process.md` e é a única fonte da verdade.
