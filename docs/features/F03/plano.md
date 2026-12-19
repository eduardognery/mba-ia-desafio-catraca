# F03 — Plano de implementação

1. Implementar conforme contrato compartilhado aprovado de `Ticket`, estados, preço em centavos, disponibilidade, `TicketingService` e lock por evento; alinhar nomes de campos com F01/F02 sem alterar semântica.
2. Modelar persistência com IDs `tkt_`, código único, preço imutável e chaves de participante/evento/canal.
3. Implementar reserva transacional única usada por Web e Partner; validar evento, lotação e criação pending.
4. Implementar gateway assíncrono e transições condicionais; integrar cancelamento de F02 sem aceitar resposta tardia.
5. Implementar consulta/listagem para F01/F04 e métricas/check-in para F05 via interfaces acordadas.
6. Executar testes de contrato, concorrência repetida em eventos novos e cenários de cancelamento; corrigir e solicitar avaliação independente.

**Dependências:** F01/F02; consumidores F04/F05 começam após contrato de domínio fixado.  
**Saída:** uma única fonte de verdade para venda, status, capacidade e preço histórico.
