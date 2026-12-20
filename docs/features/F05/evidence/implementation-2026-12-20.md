# Evidência de implementação e execução — F05

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Ambiente:** Windows PowerShell 5.1; Node.js v24.22.3; Docker Compose; PostgreSQL local via Compose; aplicação em `http://localhost:3000`.
- **Preparação:** `docker compose up -d --build --wait`; ambos os serviços ficaram saudáveis. Login HTTP do organizador A respondeu 200 e emitiu cookie de sessão.
- **Executor:** `node scripts/evaluate-f05.mjs` (HTTP real para app; fixtures SQL no Postgres local).
- **Rodada registrada:** sufixo `251da328b2d5`; eventos `evt_f05_owner_251da328b2d5`, `evt_f05_metrics_251da328b2d5`, `evt_f05_other_251da328b2d5` e `evt_f05_cancelled_251da328b2d5`. IDs de tickets e códigos completos foram impressos pelo executor; não são credenciais.
- **Isolamento:** fixtures têm IDs/códigos exclusivos da rodada e pertencem ao organizador A. Nenhum dado anterior foi alterado ou apagado. As fixtures da rodada permanecem no banco local para inspeção.

Fixtures de CT1: ticket de outro evento `tkt_f05_wrong_251da328b2d5` / `F05-251da328b2d5-wrongEventTicket`; evento cancelado `tkt_f05_cancelled_251da328b2d5` / `F05-251da328b2d5-cancelledTicket`; pendente `tkt_f05_pending_251da328b2d5` / `F05-251da328b2d5-pendingTicket`; já usado `tkt_f05_used_251da328b2d5` / `F05-251da328b2d5-usedTicket`; sucesso e repetição `tkt_f05_success_251da328b2d5` / `F05-251da328b2d5-successTicket`; corrida `tkt_f05_race_251da328b2d5` / `F05-251da328b2d5-raceTicket`; inexistente `F05-MISSING-251da328b2d5`.

## F05-CT1 — mensagens, prioridade e atomicidade

**Resultado: APROVADO.** O POST `application/x-www-form-urlencoded` ao endpoint de check-in respondeu HTTP 200 em cada caso, com as mensagens literais esperadas e nesta ordem:

| Caso | Resultado observado |
|---|---|
| Código ausente | `Ingresso inválido para este evento` |
| Código de ticket pertencente a outro evento | `Ingresso inválido para este evento` |
| Ticket confirmado em evento cancelado | `Evento cancelado` |
| Ticket pendente | `Ingresso não confirmado` |
| Ticket confirmado e já utilizado | `Ingresso já utilizado` |
| Ticket confirmado elegível | `Entrada liberada` |
| Repetição do ticket aceito | `Ingresso já utilizado` |

Duas submissões simultâneas ao ticket `tkt_f05_race_251da328b2d5` retornaram HTTP 200: uma `Entrada liberada` e uma `Ingresso já utilizado`. A verificação do executor exige exatamente uma resposta de cada tipo, demonstrando uso único no cenário concorrente executado.

## F05-CT2 — painel e reconciliação

**Resultado: APROVADO.** No evento de capacidade 12, foram persistidos: dois tickets `confirmed` (um usado), um `pending`, um `refunded` e um `declined`. Os confirmados tinham preços históricos de 1234 e 1001 centavos; os demais tinham 1300, 1400 e 1500 centavos.

| Ticket | Canal | Status inicial | Preço (centavos) | `checkedIn` inicial |
|---|---|---|---:|---|
| `tkt_f05_metric_used_251da328b2d5` | web | confirmed | 1234 | true |
| `tkt_f05_metric_partner_251da328b2d5` | partner | confirmed | 1001 | false |
| `tkt_f05_metric_pending_251da328b2d5` | web | pending | 1300 | false |
| `tkt_f05_metric_refunded_251da328b2d5` | partner | refunded | 1400 | false |
| `tkt_f05_metric_declined_251da328b2d5` | web | declined | 1500 | false |

| Métrica | Cálculo independente | Painel HTTP |
|---|---:|---:|
| Confirmados, incluindo usado | 2 | 2 |
| Pendentes | 1 | 1 |
| Check-ins confirmados | 1 | 1 |
| Vagas (capacidade − confirmados − pendentes) | 12 − 2 − 1 = 9 | 9 |
| Receita de confirmados pelo preço histórico | 1234 + 1001 = 2235 centavos | R$ 22,35 |
| Estornados | 1 | 1 |

O ticket `declined` não entrou em confirmados, receita ou ocupação. Os valores acima vieram do HTML servido por `GET /manage/events/:eventId` e foram verificados pelo executor contra as expectativas independentes.

## F05-CT3 — canais Web/Partner e consulta pós-check-in

**Resultado: APROVADO.** O conjunto de métricas de CT2 contém tickets `web` e `partner` e foi agregado em conjunto, sem filtro de canal. Para `tkt_f05_metric_partner_251da328b2d5`, a consulta `GET /api/partner/tickets/:ticketId` com chave Partner retornou HTTP 200 e `checkedIn=false` antes do check-in. O check-in do código Partner retornou HTTP 200 e `Entrada liberada`; a consulta Partner seguinte retornou HTTP 200 e `checkedIn=true`. O painel passou a mostrar 2 check-ins, mantendo confirmados em 2, vagas em 9 e receita em R$ 22,35.

## F05-CT4 — propriedade e papéis

**Resultado: APROVADO.** GET da página de gestão e POST direto de check-in foram executados para o mesmo evento de propriedade do organizador A:

| Papel | GET da página | POST direto | Dados do painel expostos a não autorizados |
|---|---:|---:|---|
| Organizador proprietário A | 200 | 200 | — |
| Outro organizador B | 404 | 404 | Não |
| Participante seedado | 403 | 403 | Não |
| Visitante sem sessão | 403 | 403 | Não |

## Veredito

**F05-CT1, CT2, CT3 e CT4: APROVADOS** para os cenários HTTP e fixtures desta execução local. O executor reproduz os cenários com novos IDs a cada rodada. Esta evidência não substitui testes de carga além da dupla submissão concorrente executada, nem constitui avaliação de ambiente de produção.
