# Revisão independente F05 — Check-in e painel

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `61e6451a9f237ea6e68f6e46d647203b18079b1c`
- **Branch:** `main`
- **Avaliador:** Codex independente, OpenAI, GPT-6
- **Ambiente:** Windows PowerShell 5.1.26100.10248; Node.js 24.22.3; Docker Compose v5.7.1; aplicação Node 24 e PostgreSQL local em Docker Compose.
- **Checkout inicial:** HEAD igual ao commit pedido; branch `main`; `git status --short --branch` mostrou `## main...origin/main`, sem alterações locais.
- **Escopo de escrita:** somente este relatório. Não alterei código de produto nem fiz commit.

## Método e evidência de execução

Li PRD v1.4, spec e contrato F05 e contratos F02/F03/F04. Reconstruí/iniciei o stack com `docker compose up -d --build --wait`; ambos containers (`catraca-db-1`, `catraca-app-1`) ficaram saudáveis. Executei `node scripts/evaluate-f05.mjs` contra `http://localhost:3000`. A primeira tentativa sem acesso ao Docker foi bloqueada pelo sandbox antes de criar fixtures; a repetição autorizada executou até o fim com exit code 0 e imprimiu o JSON dos resultados abaixo.

O harness criou fixtures com sufixo `16eae9b5a4d8`, fez login dos três usuários seed e executou requisições HTTP reais. IDs completos de eventos/tickets e códigos sintéticos são indicados abaixo; não há credenciais ou números de cartão no relatório. Os fixtures permanecem no banco local, sem alteração destrutiva de dados.

## F05-CT1 — prioridade, mensagens e atomicidade

**Resultado: APROVADO.**

O harness submeteu, em ordem, códigos inexistente, de outro evento, ticket de evento cancelado, ticket pendente, confirmado já usado, confirmado não usado e repetiu o código válido. Todas as respostas foram HTTP 200; mensagens literais observadas:

| Caso executado | Evidência do ticket/evento | HTTP e mensagem literal |
|---|---|---|
| Código inexistente | `F05-MISSING-16eae9b5a4d8` em `evt_f05_owner_16eae9b5a4d8` | 200 — `Ingresso inválido para este evento` |
| Ticket de outro evento | `F05-16eae9b5a4d8-wrongEventTicket` pertence a `evt_f05_other_16eae9b5a4d8`, enviado para `evt_f05_owner_16eae9b5a4d8` | 200 — `Ingresso inválido para este evento` |
| Evento cancelado | `F05-16eae9b5a4d8-cancelledTicket`, evento `evt_f05_cancelled_16eae9b5a4d8` | 200 — `Evento cancelado` |
| Ticket pendente | `F05-16eae9b5a4d8-pendingTicket` | 200 — `Ingresso não confirmado` |
| Confirmado já utilizado | `F05-16eae9b5a4d8-usedTicket` | 200 — `Ingresso já utilizado` |
| Confirmado elegível | `F05-16eae9b5a4d8-successTicket` | 200 — `Entrada liberada` |
| Repetição do válido | Mesmo código `...-successTicket` após sucesso | 200 — `Ingresso já utilizado` |

Para atomicidade, duas submissões concorrentes do código `F05-16eae9b5a4d8-raceTicket` ao mesmo evento retornaram HTTP 200, uma `Entrada liberada` e outra `Ingresso já utilizado`. Logo houve exatamente uma liberação, sem dupla utilização observada.

## F05-CT2 — métricas reconciliadas

**Resultado: APROVADO.**

No evento publicado `evt_f05_metrics_16eae9b5a4d8`, capacidade 12, o harness inseriu e conferiu estas fixtures:

| Ticket | Canal | Estado | `price_cents` | `checked_in` |
|---|---|---:|---:|---|
| `tkt_f05_metric_used_16eae9b5a4d8` | Web | confirmed | 1234 | true |
| `tkt_f05_metric_partner_16eae9b5a4d8` | Partner | confirmed | 1001 | false antes do CT3 |
| `tkt_f05_metric_pending_16eae9b5a4d8` | Web | pending | 1300 | false |
| `tkt_f05_metric_refunded_16eae9b5a4d8` | Partner | refunded | 1400 | false |
| `tkt_f05_metric_declined_16eae9b5a4d8` | Web | declined | 1500 | false |

Reconciliação independente antes do check-in Partner: 2 confirmed (incluindo o já usado), 1 pending, 1 check-in confirmado, 9 vagas (`12 - 2 confirmed - 1 pending`), receita `1234 + 1001 = 2235` centavos (R$ 22,35), 1 refunded. Declined não ocupa capacidade nem entra na receita; refunded aparece apenas na contagem de estornados. O HTML do painel retornou os pares literais `<dt>Ingressos confirmados</dt><dd>2</dd>`, `<dt>Ingressos pendentes</dt><dd>1</dd>`, `<dt>Check-ins</dt><dd>1</dd>`, `<dt>Vagas disponíveis</dt><dd>9</dd>`, `<dt>Receita confirmada</dt><dd>R$ 22,35</dd>` e `<dt>Ingressos estornados</dt><dd>1</dd>`. Todos corresponderam ao cálculo.

## F05-CT3 — canais e consulta Partner após check-in

**Resultado: APROVADO.**

As fixtures Web e Partner acima foram agregadas no mesmo painel: os dois confirmados de canais diferentes compuseram `confirmed=2` e receita de R$ 22,35; o pending Web e refunded Partner também contribuíram às contagens correspondentes. Para o ticket Partner `tkt_f05_metric_partner_16eae9b5a4d8`, o harness observou `GET /api/partner/tickets/{ticketId}` antes do check-in: HTTP 200, `checkedIn=false`; submeteu o código Partner `F05-16eae9b5a4d8-metricPartner` à rota de gestão: HTTP 200 com `Entrada liberada`; consultou novamente o mesmo ticket Partner: HTTP 200, `checkedIn=true`. Em seguida, o painel informou `Check-ins=2` (o ticket Web previamente usado mais o Partner recém utilizado).

Assim, neste cenário efetivamente reconciliado, há observação de participação de Web e Partner no painel, além da persistência do check-in Partner visível pela consulta Partner. A conclusão é limitada aos estados e fixtures listados, não uma inferência genérica a partir de inspeção estática.

## F05-CT4 — propriedade e autorização na página e POST direto

**Resultado: APROVADO.**

Para a página `GET /manage/events/evt_f05_owner_16eae9b5a4d8` e POST direto `/manage/events/evt_f05_owner_16eae9b5a4d8/check-in` (código sintético de teste), os status observados foram:

| Papel | GET gestão | POST direto |
|---|---:|---:|
| Organizador proprietário A | 200 | 200 |
| Outro organizador B | 404 | 404 |
| Participante | 403 | 403 |
| Visitante sem sessão | 403 | 403 |

O harness verificou também que as respostas não autorizadas não continham `Painel do evento`. A sessão do proprietário carregou e operou a página; os três demais papéis não receberam métricas nem conseguiram executar a ação por POST direto.

## Limitações e veredito geral

- A evidência vem do harness versionado executado pelo avaliador e de suas asserções sobre respostas reais; o stdout final registra status/mensagem, contagens, IDs e resultado da consulta Partner pré/pós-check-in. Não executei `npm run gates`, pois não é um item dos CTs solicitados.
- Os fixtures foram inseridos diretamente no banco local pelo próprio harness para garantir estados e preços controlados; isso valida comportamento HTTP/painel sobre o domínio persistido, mas não é evidência de compra ponta a ponta de cada status/canal.
- A concorrência cobriu duas requisições simultâneas para um ticket, conforme atomicidade de check-in, não uma carga de múltiplas compras/capacidade (fora do escopo F05).
- A árvore inicial estava limpa; este relatório é o único arquivo criado/editado. Nenhum commit foi feito.

**Veredito geral: APROVADO.** F05-CT1, F05-CT2, F05-CT3 e F05-CT4 foram aprovados com execução runtime e evidências observadas no commit indicado.
