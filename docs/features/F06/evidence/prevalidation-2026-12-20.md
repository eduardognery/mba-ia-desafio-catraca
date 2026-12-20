# Pré-validação integrada F01–F05 — 2026-12-20

## Escopo e ambiente

Pré-validação do checkout atual contra PRD v1.4 e contratos F01–F05. Não é avaliação independente nem substitui os relatórios de aceite previstos nos contratos.

- `docker compose up -d --build --wait`: concluído; `catraca-db-1` saudável e `catraca-app-1` saudável.
- Migrations e seed do container concluíram: `Database migrations ready (4 migration files)` e `Seed ready (3 demonstration users)`.
- `/health`: HTTP 200, `{"status":"ok","database":"ok"}`.
- A primeira build revelou erro TypeScript na integração de compra Web (`_request` não definido e `Principal.email`); corrigido no checkout e a build Docker seguinte concluiu.
- Volume PostgreSQL existente foi preservado; nenhuma migração destrutiva ou remoção de volume foi executada. O banco continha fixtures de avaliações anteriores. Os novos eventos desta pré-validação usaram nomes/IDs próprios e foram cancelados ao fim dos cenários.

## Resultados por feature

### F01 — Identidade e acesso: PARCIALMENTE VALIDADA

- Login HTTP dos organizadores A/B e participante retornou os papéis `organizer`, `organizer` e `participant`; cookie de sessão foi emitido.
- Logout retornou 204; a sessão encerrada não acessou “Meus ingressos” (403).
- Visitante e participante receberam 403 em `/manage/events`; organizador B recebeu 404 ao abrir diretamente evento de A; proprietário recebeu 200.
- Seed automática no start concluiu.
- Falta nesta rodada: repetir seed explicitamente e exercitar cadastro público via HTTP. Os testes automatizados cobrem cadastro, normalização e sessão.

### F02 — Eventos e gestão: PARCIALMENTE VALIDADA

- Organizador A criou evento futuro; rascunho não apareceu na API Partner. Após publicação, apareceu na vitrine API com os campos esperados.
- Evento publicado foi cancelado; desapareceu da vitrine/API e tentativa de compra posterior recebeu 404 `event_not_available`. URL do proprietário continuou disponível; a de outro organizador retornou 404.
- Redução de capacidade para valor inferior aos tickets ocupantes retornou HTTP 400 com mensagem de lotação insuficiente.
- Falta nesta rodada: validar por HTTP todos os campos/datas inválidos, edição de data passada, aumento de capacidade e alteração de preço com comparação de preço histórico.

### F03 — Ingressos, capacidade e gateway: PARCIALMENTE VALIDADA

- Compra Web e Partner foram aceitas com HTTP 202 e estado inicial `pending`; ticket Partner foi consultável pelo endpoint público.
- Uma rajada real de 30 POST simultâneos para evento novo de capacidade 5 resultou em **5 HTTP 202, 25 HTTP 409 e zero outros status**. O evento de carga foi cancelado depois.
- A compra Web foi posteriormente observada como confirmada. Tickets Partner e Web ocuparam a mesma capacidade e o painel agregou os canais.
- Falta nesta rodada: repetir rajada em segundo evento e fazer rajada mista Web/Partner; medir formalmente tempos de todos os finais do gateway, recusa/liberação de vaga e callback lento após cancelamento.

### F04 — API Partner: PARCIALMENTE VALIDADA

- Rota sem chave retornou 401 `{"error":"unauthorized"}`.
- Corpo inválido retornou 422 `{"error":"invalid_request"}`; evento inexistente e cancelado retornaram 404 `{"error":"event_not_available"}`.
- Compra válida retornou 202 `pending`; ticket de compra Partner foi consultável. Em evento de capacidade 5, a rajada também comprovou o ramo 409 `sold_out`.
- Após cancelar evento, a listagem omitiu o evento e o ticket Partner ficou `refunded`.
- Falta nesta rodada: testar chave inválida nas três rotas e reconciliar formalmente todos os campos/tipos da listagem para fixtures de cada status.

### F05 — Check-in e painel: PARCIALMENTE VALIDADA

- O painel observado após compra mostrou 1 confirmado, 1 pendente, 1 check-in, 1 vaga e receita de R$ 12,00, consistente com os tickets de teste.
- Check-in Web confirmou entrada; código Partner pendente recebeu `Ingresso não confirmado`. Após aprovação assíncrona do Partner, a consulta `GET /api/partner/tickets/{ticketId}` confirmou `status:"confirmed"` e `checkedIn:true` depois do check-in.
- Em evento cancelado, check-in retornou literalmente `Evento cancelado`; após cancelamento, painel mostrou vagas 0 e tickets ocupantes transitados para estorno/cancelamento.
- Falta nesta rodada: evidência clara de duas submissões simultâneas do mesmo código (a tentativa paralela não produziu resultado interpretável) e repetição sistemática de todos os ramos na ordem do contrato, inclusive código inexistente/de outro evento e ticket já usado em evento ativo.

## Gates

`npm.cmd run gates` foi executado após instalar as dependências locais: typecheck passou e Node test runner concluiu com **28 testes, 28 pass, 0 fail**. Nenhuma suíte de contrato HTTP ou integração está incluída nesse gate; os cenários acima foram exercitados separadamente contra o Compose.

## Conclusão

Os defeitos de integração/boot apontados pelas revisões anteriores não se reproduziram: migrations toleraram o banco existente, o entrypoint montou as rotas F01–F05 e os principais fluxos integrados responderam corretamente. Resultado geral desta pré-validação: **funcionalidade principal demonstrada, mas F01–F05 ainda não devem ser declaradas integralmente aprovadas**, pois os cenários faltantes listados acima permanecem sem evidência nesta rodada.
