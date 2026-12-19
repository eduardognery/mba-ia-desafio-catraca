# F03 — Contrato exercitável

## Pré-requisitos

- PostgreSQL e app iniciados; eventos publicados de capacidade controlada; relógio e atrasos padrão do gateway ativos.
- Eventos novos para cada rodada de concorrência; guardar logs de resposta e IDs/códigos de ticket.
- Evidências: tickets/status/priceCents, contagem de ocupação, painel e respostas observadas.

| Item | Mapeia PRD | Ação/comando | Resultado esperado | Evidência |
|---|---|---|---|---|
| F03-CT1 | F03-AC1; cross F01→F03 | Como participante autenticado, comprar evento disponível e consultar estado logo após a resposta. | Um ticket `pending` já ocupa uma vaga; resposta da compra precede gateway. | HTTP/UI de compra, ticket e disponibilidade antes/depois. |
| F03-CT2 | F03-AC2 | Evento novo cap. 5: disparar 30 compras simultâneas pela API e repetir em outro evento novo. | Em cada rodada: exatamente cinco `202`, 25 `409`; cinco tickets ocupam vagas, zero disponíveis. | Saída de HTTP codes, IDs aceitos e painel/consulta de estado por rodada. |
| F03-CT3 | F03-AC3; cross F02→F03, F03→F04, F03→F05 | Intercalar compras Web/API em capacidade pequena; rodar múltiplas rajadas e contar estado persistido. | Todos os canais obedecem ao mesmo limite; ocupação nunca excede capacidade; cada aceite corresponde a ticket persistido. | Código/resposta por canal, tickets e total reconciliado. |
| F03-CT4 | F03-AC4 | Usar cartões finais 0001, 0002, 0003, 0004 e outro final; observar em até 5s e após 45s. | Status e tempos correspondem ao modo simulado; recusa libera vaga; aprovação confirma. | Cartão mascarado por final, timestamps, status e vagas (nunca guardar número completo). |
| F03-CT5 | F03-AC5; cross F01→F03 | Comprar como participante; comprar também via parceiro e verificar listagem do participante. | Código único por ticket; interface exibe evento/status/código próprio; ticket partner não aparece como posse de participante. | Códigos/ids, telas de “Meus ingressos”, resposta partner. |
| F03-CT6 | F03-AC6; cross F03→F05 | Comprar antes e depois de mudar preço; confirmar um ticket e cancelar evento para estornar outro. | Cada ticket conserva `priceCents` de sua compra; receita soma confirmados pelo preço pago e exclui estornados. | Consulta de tickets e total do painel reconciliado. |
| F03-CT7 | F03-AC7; cross F02→F05 | Criar ticket pendente lento e outro confirmado; cancelar evento antes do callback lento; observar até 10s e após 45s. | Confirmado vira `refunded`, pendente `cancelled`; callback tardio não os altera; operação idempotente. | Linha temporal de status, respostas tardias e painel pós-cancelamento. |

**Aprovação:** repetir concorrência em eventos novos; qualquer oversell, status inválido, preço inconsistente ou callback que reverta cancelamento reprova. Avaliação independente e relatório novo obrigatório.
