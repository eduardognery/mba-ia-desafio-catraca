# F02 — Spec: Eventos e gestão

**Estado:** draft para handoff.  
**Responsabilidade:** dados/ciclo de vida de evento, vitrine, URL de gestão e autorização do organizador.

## Modelo e regras

`Event { id: string; ownerId: string; name: string; startsAt: timestamp with offset; location: string; capacity: integer; priceCents: integer; status: "draft" | "published" | "cancelled"; }`.

Formulários de criação/edição interpretam e exibem a hora do evento em `America/Sao_Paulo`. Persistir o instante absoluto como timestamp with time zone; a serialização externa de `startsAt` usa ISO-8601 com o offset de `America/Sao_Paulo` correspondente ao instante.

- Criação sempre produz `draft`. `startsAt` deve ser futuro tanto ao criar quanto editar; capacidade ≥1 inteira; `priceCents` >0.
- Publicação permite vitrine/venda. Cancelamento é terminal e irreversível; cancela novas vendas e edição/publicação.
- Capacidade não pode ficar abaixo de `pending + confirmed`; preço só altera tickets futuros.
- Toda ação de gestão verifica no servidor `principal.role === organizer` e `principal.id === event.ownerId`; não basta ocultar link.
- A disponibilidade é calculada pelo domínio compartilhado de F03; F02 não mantém contador divergente.

## Interfaces

Provides: `createEvent(ownerId,input)`, `updateEvent(ownerId,eventId,patch)`, `publishEvent(ownerId,eventId)`, `cancelEvent(ownerId,eventId)`, `getSellableEvent(eventId)`, `listPublishedEvents()`, `getOwnedEvent(principal,eventId)`. A URL pública de gestão é estável por evento; desenho visual e roteamento da UI ficam livres, desde que respeitem os efeitos e guardas descritos.

Consumes: F01 principal/owner guard; F03 capacidade/ocupação e coordenação para evitar corrida entre edição de lotação, compra e cancelamento; F05 painel/check-in incorporados à experiência de gestão.

## Concorrência e integrações

F02 abre transação com `PoolClient` de `pg` e bloqueia a linha do evento (`SELECT ... FOR UPDATE`) antes de alterar capacidade ou cancelar. Usa `F03.countOccupied(eventId, client)` para validar nova lotação e `F03.cancelForEvent(eventId, client)` na mesma transação que marca o evento cancelado. F03 não abre/commita essa transação nem modifica o evento diretamente. Reserva de F03 abre a própria transação e bloqueia a mesma linha. Ordem de lock compartilhada: evento → tickets. Cancelamento e transição de tickets ficam atômicos e dentro do limite de 10 segundos. Vitrine só lista eventos `published` não cancelados.
