# F05 — Contrato exercitável

## Pré-requisitos

- App/DB iniciados; sessão de organizador proprietário; evento de teste com tickets de status controláveis nos dois canais.
- Guardar códigos de teste; tickets/contagens devem ser conferíveis no painel e na API de consulta.
- Evidências: mensagem literal, papel/eventId/ticketId e valores do painel.

| Item | Mapeia PRD | Ação/comando | Resultado esperado | Evidência |
|---|---|---|---|---|
| F05-CT1 | F05-AC1; cross F03→F05 | Submeter código inexistente, ticket de outro evento, ticket em evento cancelado, pendente, confirmado já usado e confirmado não usado, nessa ordem de casos. | Mensagens exatas e prioridade do PRD; o válido marca `checkedIn` e libera entrada uma vez. | Entrada, evento, status inicial, mensagem e status final. |
| F05-CT2 | F05-AC2; cross F02→F05 | Criar conjunto conhecido de pending, confirmed, checked-in confirmed, declined e refunded; consultar painel. | Cada métrica corresponde à definição; confirmed inclui used; receita só confirmed pelo preço pago; vagas segundo ocupação/cancelamento. | IDs/status/preços e cálculo independente reconciliado com painel. |
| F05-CT3 | F05-AC3; cross F03→F05 | Repetir conjunto acima com tickets de Web e Partner e comparar totais; executar check-in sobre ticket partner. | Ambos canais contribuem igualmente; check-in atualiza dado consultável e contagem de painel. | Tickets por canal, resposta de ticket e painel antes/depois. |
| F05-CT4 | F05-AC4 | Abrir painel/check-in como proprietário, outro organizador, participante e visitante; tentar post direto do código. | Proprietário acessa; demais não veem números nem operam check-in mesmo por URL direta. | Papel, URL/ação e resposta de autorização. |

**Aprovação:** mensagens, contas, centavos e autorização conferidos por avaliador independente com evidências.
