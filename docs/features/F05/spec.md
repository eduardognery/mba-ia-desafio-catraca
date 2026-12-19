# F05 — Spec: Check-in e painel

**Estado:** draft para handoff.  
**Responsabilidade:** check-in de códigos de ticket na gestão e indicadores financeiros/operacionais por evento.

## Regras e interfaces

Check-in recebe `eventId`, código e principal organizador; valida na ordem: (1) código inexistente/de outro evento; (2) evento cancelado; (3) status diferente de `confirmed`; (4) `checkedIn=true`; (5) marca usado e libera entrada. Mensagens são literais: `Ingresso inválido para este evento`, `Evento cancelado`, `Ingresso não confirmado`, `Ingresso já utilizado`, `Entrada liberada`.

Painel lê o domínio compartilhado F03: `confirmed` (incluindo check-in), `pending`, check-ins de confirmados, disponibilidade, receita dos confirmados pelo `priceCents` congelado, `refunded`. Tickets de `web` e `partner` têm mesma participação nos cálculos. Recusa e estados cancelados/estornados não entram em confirmados/receita.

Toda consulta/ação verifica evento e proprietário com F01/F02; a marcação de `checkedIn` é atômica para impedir dois check-ins simultâneos.

## Consumidores

Consome identidade/role F01, estado do evento/gestão F02 e ticket/status/preço/canal F03. Provê mensagens e leituras do painel à tela de gestão; não mantém cópias de ticket ou contadores próprios.
