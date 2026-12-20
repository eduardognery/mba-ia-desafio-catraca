# Avaliação F03 — execução runtime 001

## Identificação

- Data: 2026-12-20 (America/Sao_Paulo; evidência de runtime entre 05:11 e 05:15 UTC)
- Commit avaliado: `0838776d178cfef4cb7413f3c8a13d94ab07e57a` (`main`)
- Avaliador: Codex nesta sessão
- Ambiente: Windows PowerShell 5.1; Docker Compose; Node.js 24; PostgreSQL 17 Alpine; `http://localhost:3000`.
- Integridade: `git status --short --branch` antes da execução mostrou `main...origin/main`, sem arquivos tracked alterados; havia somente os arquivos preexistentes não rastreados `PROMPTS.md` e `PROMPTS-VALIDACAO.md`, preservados.
- Inicialização: execução padrão foi negada pelo sandbox ao acessar o Docker daemon; após autorização, `docker compose up -d --wait` concluiu com app e DB healthy. `GET /health` retornou `200 {"status":"ok","database":"ok"}`. Migrations e seed concluíram; não se repetiu a falha de migration registrada em avaliação anterior.
- Escopo: sete CTs executados por HTTP contra eventos criados para esta rodada. Não alterei código de produto, volume ou avaliações anteriores. Os eventos/tickets de evidência foram criados no banco local e mantidos.
- Segurança de evidência: usados cartões sintéticos; somente os sufixos são mencionados. Senhas, cookies, chave Partner e números completos não foram incluídos.

## Resultado executivo

| Critério | Resultado |
|---|---|
| F03-CT1 | APROVADO |
| F03-CT2 | APROVADO |
| F03-CT3 | APROVADO |
| F03-CT4 | APROVADO |
| F03-CT5 | APROVADO |
| F03-CT6 | APROVADO |
| F03-CT7 | APROVADO |

**Veredito F03: APROVADO nesta execução runtime**, conforme resultados observados abaixo. A distribuição entre canais em CT3 foi não determinística, sem exceder capacidade; o contrato não estabelece justiça/fairness entre canais.

## Evidência por CT

### F03-CT1 — reserva pendente ocupa vaga imediatamente

- Evento publicado: `evt_d3a0768b-aa30-48fc-8a9c-011e61fb3e22`, capacidade 5.
- Painel antes: 0 confirmados, 0 pendentes, 5 vagas.
- Compra Web autenticada (sufixo `0001`) respondeu HTTP `202` em 15 ms, com código `CAT-AE3BD22932E422295C576233`.
- Consulta imediata: ticket visível em `/my/tickets`; painel mostrou 1 pendente e 4 vagas, antes do callback.
- Resultado: **APROVADO** — compra retornou sem aguardar gateway e a reserva foi refletida imediatamente.

### F03-CT2 — duas rajadas concorrentes de 30, capacidade 5

- Rodada 1, evento `evt_f859e47d-8864-4be6-b706-f64658202c25`: vetores de status observados, em ordem de resposta: `202,202,409,409,409,409,409,409,409,409,409,202,202,202,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409`. Total **5×202, 25×409**.
- Rodada 2, evento `evt_fc4011ee-2e49-41dc-a88e-68c89e2fc91d`: `202,202,202,202,409,202,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409,409`. Total **5×202, 25×409**.
- Cada sucesso trouxe `ticketId`, código único e `pending`; painel final em cada evento mostrou 5 pendentes e 0 vagas.
- Resultado: **APROVADO** — ambas as rodadas respeitaram exatamente o limite de capacidade.

### F03-CT3 — coordenação entre Web e Partner

- Rodada 1, `evt_afa7a8a5-8e02-4f9b-894a-b5d43d0fabbe`: 20 Partner: 5×202 e 15×409; 20 Web: 20×409. Painel: 5 pendentes, 0 vagas.
- Rodada 2, `evt_11b6bb31-d253-44ea-bc7d-886c44fcb0c4`: Partner: 4×202 e 16×409; Web: 1×202 e 19×409. Painel: 5 pendentes, 0 vagas. Portanto, houve sucesso nos dois canais nesta rodada e a ocupação total foi 5.
- Os 202 Partner incluíram IDs/códigos de ticket e status `pending`; o 202 Web retornou código de ticket. Os resultados foram emitidos após a reserva transacional; os painéis reconciliaram com 5 pendentes em cada evento.
- Resultado: **APROVADO** — canais compartilharam o limite, não houve oversell e houve ticket aceito de ambos canais na segunda rodada. A primeira rodada demonstra que não há garantia de fairness de canal, requisito não previsto no contrato.

### F03-CT4 — gateway assíncrono e latências

- Evento `evt_b1e8cf5a-3464-4b38-a086-69939c167607`, capacidade 5. Cinco compras Partner responderam `202` inicialmente em 5–7 ms e status inicial `pending`.
- Foi consultado o estado repetidamente (intervalo de aproximadamente 500 ms). Tempos observados desde cada compra até a primeira consulta terminal:

| Sufixo | Estado inicial | Estado final | Tempo observado |
|---|---|---|---:|
| `0001` | pending | confirmed | 2,764 s |
| `0002` | pending | declined | 4,885 s |
| `0003` | pending | confirmed | 32,416 s |
| `0004` | pending | declined | 40,123 s |
| `0005` | pending | declined | 3,271 s |

- Na primeira amostragem, a primeira consulta terminal do `0004` ocorreu aos 40,123 s; por isso repeti o caso lento de recusa com amostragem a cada ~50 ms. No evento novo `evt_3f098290-ab80-4dbd-a195-f32bdeb1eddc`, ticket `tkt_74696b13-abe5-42c9-a5e4-e42aaf34e61c`, a última consulta pendente foi aos 34,255 s e a primeira consulta `declined` aos 34,321 s. A repetição fecha a ressalva da resolução de polling e confirma callback lento dentro da faixa.
- Painel ao final: 2 confirmados, 0 pendentes, 6 vagas (capacidade 8), receita R$24,00 e 0 estornados. As recusas liberaram vaga; confirmados continuaram ocupando.
- Resultado: **APROVADO** — estados e faixas observadas corresponderam ao simulador; a resposta inicial não esperou os callbacks.

### F03-CT5 — códigos e isolamento de tickets

- Evento: `evt_eaa382ef-0af5-4b33-b5f8-8683ba32ce6a`.
- Web: HTTP `202`, código `CAT-CDC285FBC22A47CA53921AE8`. Partner: HTTP `202`, ID `tkt_36915078-2104-4265-910e-1e33e91fd834`, código `CAT-A517F234E1D49B06636238F6`; IDs/códigos distintos.
- `/my/tickets` da sessão participante continha o código Web e não continha o Partner. Consulta Partner retornou HTTP `200` com ID/código/evento/status `pending`/`checkedIn:false`. ID inexistente retornou `404 {"error":"ticket_not_found"}`.
- Resultado: **APROVADO** — código único, listagem restrita ao ticket Web do participante e consulta Partner conforme contrato.

### F03-CT6 — preço histórico e receita

- Evento: `evt_e8e53a02-3ce5-4c3b-a6ae-71fbd6809e66`; preço inicial 1200 centavos. Compra Web `CAT-E0B4102A3F16496F4C3E1DDA` foi confirmada; edição para 2400 centavos respondeu `303`; segunda compra Web `CAT-BDD2BF9FBC53EA18E8B7A9BE` também foi confirmada.
- `/my/tickets` mostrou o primeiro código com `1200 centavos` e o segundo com `2400 centavos`. Painel antes de cancelar: 2 confirmados, receita `R$ 36,00` (= 1200 + 2400), 3 vagas.
- Cancelamento respondeu `303` em 14 ms. Painel depois: 0 confirmados, 0 pendentes, 0 vagas, receita `R$ 0,00`, 2 estornados.
- Resultado: **APROVADO** — ticket anterior conservou preço, ticket novo usou preço atualizado e receita excluiu os estornados.

### F03-CT7 — cancelamento antes de callback tardio

- Evento: `evt_26c2eb13-987d-4da4-9960-6d5a917cf4d5`.
- Compra lenta Partner (`0003`): HTTP `202`, ticket `tkt_2b3f12ec-9723-4e65-aa5a-f3225812d616`, inicialmente `pending`. Compra rápida (`0001`): HTTP `202`, ticket `tkt_bd3181b9-c019-415b-9376-27562b3180e9`; confirmou antes do cancelamento.
- Cancelamento respondeu `303` em 20 ms. Consulta logo após: lenta `cancelled`, rápida `refunded`. Repetição do cancelamento respondeu `400` em 13 ms. Nova consulta após mais de 45 s desde a compra lenta preservou `cancelled` e `refunded`.
- Painel final: 0 confirmados, 0 pendentes, 0 vagas, R$0,00 e 1 estornado (o ticket lento cancelado não é contado como refunded).
- Resultado: **APROVADO** — transição concluída bem abaixo de 10 s, repetição não alterou estado e callback tardio não reverteu o cancelamento.

## Limites e fechamento

- Não se executou `npm run gates` nesta avaliação; os resultados acima são exclusivamente runtime HTTP/HTML/painel. Não se declara gate automatizado aprovado.
- O serviço local foi iniciado por esta avaliação e permaneceu disponível ao fim; os registros de eventos/tickets listados acima foram mantidos no volume local para inspeção. Nenhum volume foi removido.
- Nenhum relatório independente anterior foi alterado.
