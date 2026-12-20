# Revisão independente F05 — Check-in e painel

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `3fb16272788fabdc32b997c5f0029707a1af4db2`
- **Branch:** `feature/F05-checkin-painel`
- **Avaliador:** Codex independente (OpenAI Codex, modelo GPT-6)
- **Ambiente:** Windows, PowerShell 5.1.26100.10248, Node.js v24.22.3, Docker Compose v5.7.1, aplicação Node 24 e PostgreSQL 17 em Docker local.
- **Referências normativas:** PRD v1.4 (F05-AC1–AC4, R10/R12/R13), `docs/features/F05/spec.md` e `docs/features/F05/contrato.md`; contratos F02/F03/F04 para autorização, tickets, canais e consulta partner.

## Preparação e método

Confirmei `HEAD` igual ao commit solicitado e branch acima. A árvore Git estava limpa antes da avaliação. `docker compose up -d --wait` iniciou o app e banco e `/health` retornou literalmente `HTTP 200` e `{"status":"ok","database":"ok"}`. O primeiro container respondeu 404 nas rotas F02/F05; comparei seu `dist/server.js` com o checkout, identifiquei bundle antigo (sem `createEventRouter`) e reconstruí com `docker compose up -d --build --wait`. Após a reconstrução, `dist/server.js` importava/montava `createEventRouter` e `GET /events` respondeu 200.

As fixtures foram limitadas a três eventos com IDs `evt_f05_*_20261220` e tickets com prefixo `tkt_f05_*_20261220`/códigos `F05-*20261220`, no banco local persistente. Não alterei código de produto. O relatório é o único arquivo adicionado; nenhum commit foi feito.

O gate público existente foi executado: `npm.cmd run gates` concluiu com exit code 0; typecheck passou e Node test runner informou **22 testes, 22 pass, 0 fail**. Isso é evidência suplementar, não substitui os cenários HTTP/persistidos abaixo.

## F05-CT1 — prioridade e mensagens do check-in

**Resultado: NÃO VERIFICÁVEL** (mensagens funcionais observadas; atomicidade concorrente não demonstrada).

Como organizador proprietário, enviei `POST /manage/events/evt_f05_independent_20261220/check-in` com `application/x-www-form-urlencoded` para cada caso, nessa ordem:

| Caso/fixture | Resposta observada | Mensagem literal | Estado observado |
|---|---:|---|---|
| código ausente `F05-NO-SUCH-20261220` | 200 | `Ingresso inválido para este evento` | sem ticket correspondente |
| ticket de outro evento `F05-OTHER-20261220` | 200 | `Ingresso inválido para este evento` | ticket permaneceu confirmado no outro evento |
| ticket pendente no evento cancelado `F05-CANCEL-PENDING-20261220`, enviado ao ID do evento cancelado | 200 | `Evento cancelado` | ticket permaneceu `cancelled`, `checked_in=false` |
| `F05-WEB-PENDING-20261220` | 200 | `Ingresso não confirmado` | `pending`, não utilizado |
| `F05-WEB-USED-20261220` | 200 | `Ingresso já utilizado` | `confirmed`, `checked_in=true` |
| `F05-PARTNER-GOOD-20261220` | 200 | `Entrada liberada` | mudou de confirmado/não usado para `confirmed`, `checked_in=true` |
| repetição de `F05-PARTNER-GOOD-20261220` | 200 | `Ingresso já utilizado` | permaneceu confirmado/utilizado |

A ordem observada para código inexistente/de outro evento, cancelamento, não confirmado, usado e sucesso corresponde às mensagens/prioridade do contrato. Para simultaneidade, tentei duas submissões paralelas: `Start-Job` em PowerShell 5.1 não conservou a sessão e retornou acesso negado; a alternativa com `System.Net.Http.HttpClient` falhou porque esses tipos não estavam carregados no PowerShell disponível. O ticket de corrida permaneceu confirmado e não utilizado, portanto não houve concorrência válida a comparar. Os testes unitários do repositório afirmam serialização, mas usam pool falso e não são prova de concorrência real.

## F05-CT2 — métricas e reconciliação

**Resultado: APROVADO** para o conjunto persistido observado.

Preparei no mesmo evento de capacidade 12: dois confirmados Web (um já utilizado, `price_cents=1234`; um confirmado Partner, `price_cents=1001`), um pendente Web (`1300`), um estornado Partner (`1400`) e um recusado Web (`1500`). O ticket Partner confirmado foi então submetido ao check-in válido.

| Métrica | Cálculo independente após check-in | Painel HTTP observado |
|---|---:|---:|
| Confirmados, incluindo usados | 2 | 2 |
| Pendentes | 1 | 1 |
| Check-ins de confirmados | 1 existente + 1 novo = 2 | 2 |
| Vagas disponíveis | 12 − (2 confirmados + 1 pendente) = 9 | 9 |
| Receita confirmada pelo preço histórico | 1234 + 1001 = 2235 centavos | `R$ 22,35` |
| Estornados | 1 | 1 |

Antes do check-in Partner, os valores eram `2, 1, 1, 9, R$ 22,35, 1`; depois eram `2, 1, 2, 9, R$ 22,35, 1`. Portanto o check-in não removeu o ticket da contagem de confirmados nem alterou receita. O recusado não entrou em confirmados/receita. Os valores vieram de painel HTML servido e reconciliaram com os IDs/status/preços consultados no banco local.

## F05-CT3 — agregação Web/Partner e consulta Partner após check-in

**Resultado: REPROVADO**.

No painel, as fixtures Web e Partner participaram juntas: o confirmado Web usado de 1234 centavos e o Partner confirmado de 1001 centavos produziram 2 confirmados e R$ 22,35; o pending Web e refunded Partner contribuíram às respectivas contagens, sem filtro por canal. O check-in aceitou o código Partner e a consulta SQL posterior mostrou `F05-PARTNER-GOOD-20261220 | confirmed | true`.

Contudo, a consulta requerida ao consumidor Partner **não** pôde confirmar o estado. Chamei `GET /api/partner/tickets/tkt_f05_partner_confirmed_20261220` com `X-Api-Key: catraca-local-partner-demo-key`; resposta literal: **HTTP 404 `{"error":"not_found"}`**. No checkout não há rota/módulo partner em `src` (a busca por referências partner localizou somente o tipo de canal no ticket service), e o `src/server.ts` deste commit monta apenas o router de eventos, não uma API partner. Não concluo equivalência completa de canais com base apenas no painel/DB; a exigência explícita de consulta após check-in falhou.

## F05-CT4 — proprietário e bloqueios por papel

**Resultado: APROVADO**.

Para `/manage/events/evt_f05_independent_20261220` e POST direto `/check-in`:

| Papel | GET página | POST direto | Evidência observada |
|---|---:|---:|---|
| Organizador proprietário A | 200 | 200 | página contém check-in e painel; POST retorna feedback/métricas |
| Outro organizador B | 404 | 404 | página/ação recusadas como evento indisponível |
| Participante | 403 | 403 | `Acesso negado` / `É necessário entrar como organizador` |
| Visitante sem sessão | 403 | 403 | `Acesso negado` / `É necessário entrar como organizador` |

As verificações foram feitas tanto no GET quanto em POST direto com código Partner válido; os casos não proprietários não receberam dados métricos nem alteraram o ticket utilizado pelo proprietário.

## Limitações e veredito geral

- Não foi possível obter evidência de duas requisições simultâneas autenticadas no check-in usando as ferramentas locais disponíveis; a atomicidade concorrente permanece não verificada.
- A API partner requerida para consultar o ticket após check-in não existe/está montada neste commit/runtime observado, levando à reprovação de CT3.
- O banco Compose já continha dados de smoke anteriores. Usei IDs novos e únicos para fixtures, sem apagar tabelas/volume; não atribuo esses dados preexistentes ao commit avaliado.
- O relatório registra comportamento observado no ambiente local e não faz afirmação de equivalência entre os canais além dos campos/métricas efetivamente reconciliados.

**Veredito geral: REPROVADO.** CT1 NÃO VERIFICÁVEL (atomicidade concorrente não demonstrada), CT2 APROVADO, CT3 REPROVADO (consulta Partner pós-check-in HTTP 404), CT4 APROVADO.
