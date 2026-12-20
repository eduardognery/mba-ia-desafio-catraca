# Revisão independente F05 — Check-in e painel

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `54bb0ffd16fbc17ba1eeadb2f834e898efdff9d1`
- **Branch:** `main`
- **Avaliador:** Codex independente, OpenAI, modelo GPT-6
- **Ambiente:** Windows PowerShell 5.1.26100.10248; Node.js 24.22.3; Docker Compose v5.7.1; app Node 24 e PostgreSQL local em Docker Compose.
- **Árvore antes da revisão:** limpa (`git status --short` sem saída). Nenhum código de produto foi alterado.

## Método e preparação

Consultei PRD v1.4 (F05-AC1–AC4, R10/R12/R13), spec/contrato F05 e contratos F02/F03/F04. O checkout respondeu ao hash completo solicitado. Executei `docker compose up -d --wait`; o Compose construiu a imagem e marcou `catraca-db-1` e `catraca-app-1` como saudáveis. `GET http://localhost:3000/health` retornou **HTTP 200** e literalmente `{"status":"ok","database":"ok"}`.

As chamadas de login e gestão não ficaram operacionais neste runtime: `POST /auth/login` com a credencial de demonstração do README respondeu **HTTP 500 `{"error":"internal_error"}`**. A tentativa subsequente sem sessão em `POST /manage/events` respondeu **HTTP 403** com `É necessário entrar como organizador.` Não consegui criar fixture autorizada e não usei dados preexistentes nem apaguei volume/tabelas. Isso limita cenários que exigem evento/tickets controlados.

Como verificação HTTP independente do consumidor Partner, `GET /api/partner/events` com chave documentada respondeu **200 `[]`**. `GET /api/partner/tickets/tkt_review_nonexistent` respondeu **404 `{"error":"ticket_not_found"}`**. Isso confirma rota/contrato de inexistente, mas não substitui consulta de ticket Partner real após check-in.

## F05-CT1 — Prioridade, mensagens e atomicidade

**Resultado: NÃO VERIFICÁVEL.**

O contrato pede, nesta ordem, código inexistente/de outro evento, evento cancelado, status não confirmado, repetição e entrada válida, com mensagens literais `Ingresso inválido para este evento`, `Evento cancelado`, `Ingresso não confirmado`, `Ingresso já utilizado`, `Entrada liberada`. Não executei esses POSTs: a falha de login HTTP 500 impediu obter sessão do proprietário e criar fixtures. Também não houve duas submissões autenticadas simultâneas; atomicidade não foi demonstrada.

Evidência de bloqueio: `POST /auth/login` → HTTP 500 `{"error":"internal_error"}`; `POST /manage/events` sem sessão → HTTP 403 `É necessário entrar como organizador.` A existência de testes unitários ou implementação não conta como execução do contrato HTTP.

## F05-CT2 — Métricas reconciliadas

**Resultado: NÃO VERIFICÁVEL.**

Não foi possível criar um conjunto controlado de tickets Web/Partner pendente, confirmado (incluindo usado), recusado e estornado nem observar o painel do evento. Portanto não há cálculo independente válido para confirmed, pending, check-ins, vagas, receita baseada em `priceCents` histórico ou refunded, nem comparação de centavos contra o painel. A lista Partner vazia não é uma fixture de cobertura.

Evidência: login HTTP 500 acima; `GET /api/partner/events` → HTTP 200 `[]`. Nenhuma métrica foi marcada como aprovada por inspeção estática.

## F05-CT3 — Web/Partner e consulta após check-in

**Resultado: NÃO VERIFICÁVEL.**

Não obtive tickets reais de nenhum canal; assim, não há reconciliação observada de participação dos canais, nem check-in de ticket Partner seguido de consulta ao endpoint Partner. A chamada executada ao endpoint de ticket foi deliberadamente inexistente e retornou o resultado contratual HTTP 404 `{"error":"ticket_not_found"}`; ela não comprova persistência/estado após check-in. Não concluo equivalência entre canais.

Evidências: `GET /api/partner/events` com chave documentada → HTTP 200 `[]`; `GET /api/partner/tickets/tkt_review_nonexistent` → HTTP 404 `{"error":"ticket_not_found"}`. O fluxo exigido ficou impedido pelo login HTTP 500 e ausência de fixture autorizada.

## F05-CT4 — Autorização na página e POST direto

**Resultado: NÃO VERIFICÁVEL.**

O contrato requer proprietário, outro organizador, participante e visitante, tanto no GET de gestão quanto em POST direto com código. Não consegui fazer login de nenhum papel, criar um evento de propriedade conhecida ou enviar um POST válido. O 403 observado sem sessão ao criar evento não é o teste da página/check-in do evento e não foi usado para aprovar bloqueios por papel.

Evidência: login com credencial de demonstração → HTTP 500; tentativa não autenticada de POST de criação → HTTP 403. Faltam resultados por papel e por endpoint pedidos pelo CT.

## Limitações e veredito geral

- O app e banco ficaram saudáveis, mas login de organizador falhou com HTTP 500, impedindo fixtures e cenários autenticados de check-in/painel.
- CT1 não tem evidência de mensagens/prioridade nem concorrência; CT2 não tem comparação de métricas; CT3 não tem ticket real pós-check-in; CT4 não tem a matriz de papéis requerida.
- A rota Partner foi observada em funcionamento para listagem vazia e ticket inexistente; isso não preenche os cenários F05 que dependem de dados controlados.
- Não alterei nem substituí a evidência F05 já existente. Este arquivo é novo; nenhum commit foi feito.

**Veredito geral: NÃO VERIFICÁVEL.** CT1, CT2, CT3 e CT4 são NÃO VERIFICÁVEIS por ausência de autenticação/fixtures executáveis neste runtime. Não há aprovação inferida de código ou de relatórios prévios.
