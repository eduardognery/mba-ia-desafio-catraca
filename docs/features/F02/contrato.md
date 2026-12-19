# F02 — Contrato exercitável

## Pré-requisitos

- Aplicação/DB/seed iniciados; navegador com sessões de organizadores A/B, participante e visitante.
- Ao comparar venda/capacidade, limpar o banco de teste ou criar eventos novos.
- Evidências: respostas/estados visíveis e IDs de eventos; registrar papel e proprietário usado.

| Item | Mapeia PRD | Ação/comando | Resultado esperado | Evidência |
|---|---|---|---|---|
| F02-CT1 | F02-AC1 | Como A, criar evento futuro válido; tentar data passada e campos inválidos; editar data válida para passado. | Evento válido aceita; ambas tentativas passadas e valores inválidos são rejeitados. | Form/response para criação, erros e edição. |
| F02-CT2 | F02-AC2; cross F02→F03/F04 | Criar evento novo e não publicar; consultar vitrine e `GET /api/partner/events`; tentar compra; publicar e repetir. | Rascunho não aparece nem vende; publicado aparece e torna-se vendável. | Consultas antes/depois e resposta da tentativa de compra. |
| F02-CT3 | F02-AC3; cross F02→F03 | Com ocupação >=2, reduzir capacidade para 1; depois elevar capacidade e alterar preço, realizando compra antes/depois. | Redução é recusada; aumento aceita; preço histórico permanece no ticket anterior e o novo usa preço novo. | Resposta de edição e `priceCents` dos dois tickets/painel. |
| F02-CT4 | F02-AC4; cross F02→F05 | Abrir URL de gestão de evento próprio e localizar edição, publicação, cancelamento, check-in e painel. | URL é específica do evento e reúne as ações/dados previstos. | URL e captura da gestão autenticada. |
| F02-CT5 | F02-AC5; cross F02→F04 | Cancelar evento publicado; atualizar vitrine/listagem API; tentar compra, edição e republicação. | Evento removido da venda; compra indisponível; alterações/republicação bloqueadas. | Antes/depois e respostas HTTP/gestão. |
| F02-CT6 | F02-AC6; cross F01→F02 | Copiar URL de A; acessá-la como B, participante e visitante, e consultar lista de gestão. | Nenhum dado do evento de A vaza; cada papel recebe bloqueio apropriado. | Papel, URL, resultado visual/status e lista. |

**Aprovação:** todos os itens aprovados por avaliador separado do implementador, com commit e evidência em relatório imutável.
