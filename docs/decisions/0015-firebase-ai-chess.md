# 0015 - Ampliar a base para AI Chess com Firebase

- **Status**: Aceito pelo usuário
- **Data**: 2026-10-16

## Contexto

O produto aprovado é um site pessoal de xadrez contra IA, com login Google, membros aprovados e partidas privadas persistidas. O template original exclui autenticação real e backend; esses limites não atendem à jornada aprovada. O usuário autorizou explicitamente a ampliação.

## Decisão

Preservar React, TypeScript, Vite, arquitetura por features e controles de qualidade. Ampliar o projeto para autenticação, armazenamento e autorização Firebase. Usar Firebase AI Logic via `firebase/ai`, com Gemini Developer API, para jogadas, explicações e decisões de empate, sempre com validação independente das regras de xadrez.

Aplicar aprovação e propriedade dos dados no backend e proteger também operações de IA. Não aceitar uma verificação apenas visual como controle de acesso. A integração precisa demonstrar esse contrato antes da liberação; a escolha de uma fronteira confiável compatível será tratada no plano técnico.

Os três modelos solicitados e seus níveis de raciocínio precisam ser verificados: não houve consulta oficial bem-sucedida ou inspeção do projeto Firebase. Não trocar modelos/provedor silenciosamente para contornar incompatibilidade.

## Alternativas consideradas

- Manter somente dados locais e nenhum login: não atende à aprovação de membros e à persistência remota solicitadas.
- Confiar no modelo para validar jogadas: permite posições ilegais e falhas na retomada.
- Liberar acesso com bloqueio apenas no frontend: não protege operações diretas.

## Consequências

A exceção supera os limites originais de ausência de backend e autenticação para este produto, sem eliminar as demais regras do template. A implementação terá novos testes de autorização, persistência, concorrência e integração com IA. A viabilidade de modelos e autorização precisa ser demonstrada antes da funcionalidade do agente.

Esta entrega é documental: não instala Firebase, não configura serviços, não cria credenciais e não publica o aplicativo. O escopo e os critérios de aceite estão no [PRD](../prd.md); as fronteiras planejadas estão na [arquitetura](../architecture.md).
