# F02 — Plano de implementação

1. Congelar interface de evento e autorização com F01/F03; validar os estados permitidos e o protocolo de lock compartilhado.
2. Criar persistência/validações do evento e operações de criar/editar/publicar/cancelar.
3. Implementar vitrine e URL de gestão com checagem de propriedade no servidor.
4. Integrar capacidade/ocupação e preço com F03; coordenar cancelamento e transições de tickets.
5. Integrar check-in/painel de F05 na gestão; cobrir critérios cross-feature.
6. Executar contrato, resolver achados e solicitar avaliação independente.

**Dependências:** W0 define interfaces; F01 provê principal/owner; F03 provê ocupação; F05 provê ações na gestão.  
**Saída:** ciclo do evento coerente em vitrine, compra e gestão.
