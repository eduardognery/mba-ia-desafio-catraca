# Avaliação independente F03 — 2026-12-20

## Identificação

- **Commit avaliado:** `34d12914491badb3ddfdc3ec753d17795615dbbe`
- **Branch:** `main`
- **Avaliador:** Codex (avaliador independente nesta execução)
- **Ferramenta/modelo:** Codex, GPT-6; harness Node.js `scripts/evaluate-f03.mjs` como ferramenta de coleta, com revisão independente dos JSON Lines/JSON resultantes e do contrato/PRD. O resultado declarado pelo harness não foi tomado isoladamente como veredito.
- **Ambiente:** Windows PowerShell 5.1; Node `v24.22.3`; Docker Compose local, `catraca-app-1` e PostgreSQL 17 (`catraca-db-1`), ambos healthy; `GET http://localhost:3000/health` retornou `200` e `{"status":"ok","database":"ok"}`.
- **Execução:** `node scripts/evaluate-f03.mjs --out <TEMP>\f03-independent-20261220.json`; coleta de `2026-12-20T05:52:00Z` a `05:54:14Z`. Evidência bruta permaneceu no diretório temporário do ambiente; nenhum JSON de coleta ou código de produto foi criado/alterado no repositório.
- **Segurança dos dados:** foram usados somente cartões sintéticos previstos pelo contrato. O relatório registra apenas sufixos; nenhum PAN completo foi reproduzido.

## Resultado por critério

### F03-CT1 — APROVADO

Evento novo publicado `evt_41ff51b4-096f-49a3-85b8-545d18051999`, capacidade 5. Antes da compra: pendentes 0, vagas 5. Compra Web autenticada com final `0001` retornou `202` em 30 ms; o ticket ficou visível em “Meus ingressos” e o painel consultado imediatamente indicou pendentes 1 e vagas 4. Evidência do ticket: código `CAT-CDA4B0B2CC34C8D8B4988E6D`; a resposta 202 imediata e a ocupação observada antes do callback demonstram reserva pending imediata.

### F03-CT2 — APROVADO

Duas rodadas independentes, cada uma com 30 POSTs Partner concorrentes em evento novo publicado de capacidade 5:

- `evt_5080a870-140c-4159-a999-aa4cf80adb54`: 5 respostas `202`, 25 `409`; cinco tickets únicos persistidos como `pending`; painel final pendentes 5, vagas 0. IDs aceitos: `tkt_40a31563-ae62-440a-a5e9-bf1626644987`, `tkt_35f46ce5-b9e6-49fb-bbe0-7acbc224530a`, `tkt_967527cf-ccb4-4309-88a5-fe3780075095`, `tkt_83e51d8d-61a5-4283-bdaa-ab4778066fae`, `tkt_47c5a978-5961-47b9-a4a8-eef387863c46`.
- `evt_37055d6a-c4ef-4705-b9c6-35cad299041b`: 5 respostas `202`, 25 `409`; cinco tickets únicos `pending`; painel final pendentes 5, vagas 0. IDs aceitos: `tkt_768defcf-0696-4b95-8acd-7b65dddf29aa`, `tkt_5467295c-4071-495c-b903-36d1aa8b75c1`, `tkt_2f45e2cb-fcc1-48db-b2a4-54f33139a9ad`, `tkt_cbdf63f6-dd40-4ced-a7e9-419c8f8a4a4a`, `tkt_d76626e0-55bf-4628-9b69-7733378ff551`.

Os vetores completos de 30 códigos HTTP por rodada constam no arquivo temporário; as contagens são exatas e não houve ocupação acima de 5.

### F03-CT3 — APROVADO

Duas rodadas de 40 compras concorrentes (20 Partner + 20 Web autenticadas), com capacidade 5:

- `evt_01ad66b4-5ca2-4853-96fa-2791dc1a7866`: Partner 4 aceites `202` + 16 rejeições; Web 1 aceite `202` + 19 rejeições. Os quatro tickets Partner foram consultados e retornaram `200`, `pending`, `checkedIn:false`; a compra Web aceita apareceu na sessão participante. Painel: 5 pendentes, 0 vagas.
- `evt_2de8895b-1c86-4268-84db-46f0ea902800`: mesmo resultado, Partner 4 aceites + 16 rejeições, Web 1 aceite + 19 rejeições; consultas Partner `200/pending`, Web aceita persistida; painel 5 pendentes, 0 vagas.

Em ambas, total de aceites = 5 e nenhum canal ultrapassou a capacidade. Isso verifica a coordenação runtime Web/Partner contra o contrato cross-feature F02→F03/F03→F04/F05 para o caso exercitado.

### F03-CT4 — APROVADO

Evento `evt_b1d93023-6681-4117-8103-edb1a8fd5c8f`; todas as compras começaram com `202/pending`. Estados terminais observados dentro das janelas exigidas:

| Final | Ticket | Estado terminal | Tempo observado |
|---|---|---|---:|
| `0001` | `tkt_652929ed-9752-4a21-90bc-83586487c302` | `confirmed` | 4.076 ms |
| `0002` | `tkt_05d41e3e-e608-415f-b80d-d0ce23caabdc` | `declined` | 3.535 ms |
| `0003` | `tkt_3b87b445-0308-4412-bdaf-49107c1937d5` | `confirmed` | 33.159 ms |
| `0004` | `tkt_f71302c1-1f9c-484b-945a-5a18fd3c2645` | `declined` | 33.921 ms |
| `0005` | `tkt_7358119b-b590-4db8-9630-c1f7725c3162` | `declined` | 3.806 ms |

Os valores são milissegundos, equivalentes a aproximadamente 4,1 s, 3,5 s, 33,2 s, 33,9 s e 3,8 s. Aprovações, recusas e atrasos correspondem ao contrato; recusas liberam capacidade e confirmações permanecem ocupantes conforme a regra exercitada pelo painel/cálculo de ocupação.

### F03-CT5 — APROVADO

Evento `evt_cef465d5-3160-4f0c-a2bd-a8ad8c933e4b`. Compra Web autenticada retornou `202`, código `CAT-4231036126723B8151660A58`; compra Partner retornou `202`, ticket `tkt_4afed8d5-2cde-4659-b0f7-f92a4995402b`, código `CAT-15F1E083A1F1718677055766`, ambos distintos. A listagem autenticada continha o código Web e não continha o Partner. Consulta Partner retornou `200` com `status:pending`, `checkedIn:false` e eventId esperado. ID inexistente retornou `404 {"error":"ticket_not_found"}`.

### F03-CT6 — APROVADO

Evento `evt_c62dfdf3-e6a0-49a1-9e53-76ab383bee6a`, criado com `priceCents=1200`. Primeira compra Web, código `CAT-773C075959FCA5E5416AF4CB`, confirmou; após edição válida (`303`) para `2400`, a segunda compra Web, código `CAT-917D7854819974B7063C46F4`, também confirmou. A inspeção do critério do harness confirma que o booleano `pricesVisible:true` só é emitido após encontrar simultaneamente, na listagem Web, os dois textos de preço histórico: primeiro código com `1200 centavos`, segundo com `2400 centavos`. Painel anterior ao cancelamento: 2 confirmados e receita `R$ 36,00` (= 1200 + 2400 centavos); após cancelamento `303`: 0 confirmados, 2 estornados e receita `R$ 0,00`. Evidência compatível com preço congelado e exclusão de refunded da receita.

### F03-CT7 — APROVADO

Evento `evt_b0e4df3e-3ed1-4de6-93d0-8bd8d451934a`. Compra lenta Partner final `0003`: ticket `tkt_08e085c9-6f30-422d-9967-0c8fe1cce8ad`, `202/pending`. Compra rápida final `0001`: ticket `tkt_8ddef17e-ec24-4266-a2c8-237e5ff2034a`, `202/pending`, depois `confirmed` em 4.859 ms. O cancelamento ocorreu antes do callback lento, retornou `303` em 16 ms. Consulta dentro da janela: lento `cancelled`, rápido `refunded`. Repetição do cancelamento retornou `400` em 9 ms e não alterou estados. Após aguardar além do limite de 45 s desde a compra lenta, nova consulta manteve lento `cancelled` e rápido `refunded`; callback tardio não reverteu as transições. O atraso lento foi preservado pelo intervalo explicitamente aguardado no harness.

## Limitações e dependências cross-feature

- Os CTs foram exercitados por HTTP contra o stack local real, com painel, listagem Web e endpoints Partner. Não houve prova por inspeção estática substituindo runtime.
- O harness grava um resumo estruturado, não o corpo HTML integral nem todos os 40/30 corpos HTTP; IDs, status e reconciliações relevantes constam acima e os vetores integrais permanecem no JSON temporário desta execução.
- A checagem de preço individual em CT6 foi feita pela superfície `/my/tickets`; receita/painel foi conferida separadamente. Isso segue a observação do contrato de que a consulta Partner não expõe `priceCents`.
- Esta avaliação cobre os cenários F03 indicados, não reavalia os contratos completos de F01, F02, F04 ou F05. O comportamento integrado aqui observado depende da identidade/sessão de F01, gestão/publicação/cancelamento de F02, API Partner de F04 e painel de F05. Não se infere aprovação geral dessas features.
- Nenhum erro HTTP 500 foi observado nos cenários executados. Nenhum gate extra ou teste fora dos itens F03-CT1–CT7 foi declarado como aprovado.

## Veredito geral

**APROVADO — 7/7 critérios F03 (CT1 a CT7) aprovados** nesta execução runtime independente no commit informado. O veredito limita-se aos cenários e dependências descritos neste relatório.
