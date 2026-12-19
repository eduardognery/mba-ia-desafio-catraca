# F04 — Plano de implementação

1. Congelar schemas HTTP, ordem de validação, catálogo de erros e chave de parceiro.
2. Criar middleware de autenticação de API key e serialização JSON uniforme.
3. Implementar GET eventos via F02/F03 sem consulta/escrita duplicada de lotação.
4. Implementar POST de compra com ordem validação → evento → vaga e chamar serviço comum F03.
5. Implementar GET ticket e mapeamento `checkedIn`/status do domínio.
6. Rodar testes HTTP de contrato e integração com gestão, cancelamento e painel; solicitar avaliação independente.

**Dependências:** F02/F03; pode preparar router/validações antes da integração ao serviço real.  
**Saída:** três rotas com contrato estável e compras equivalentes às da vitrine.
