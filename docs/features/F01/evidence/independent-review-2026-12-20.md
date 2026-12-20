# Avaliação independente — F01 Identidade e acesso

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `1187c13805651119f73e92780c4271e315d9d002`
- **Branch:** `main`
- **Avaliador:** Codex (GPT-6 via VS Code Agent Host), avaliação independente
- **Ambiente:** Windows; PowerShell 5.1; Node.js v24.22.3; Docker Compose v5.7.1; aplicação e PostgreSQL locais via Compose.
- **Estado inicial do checkout:** limpo; `HEAD` coincidia com o commit solicitado.

## Resultado resumido

| Item | Resultado | Critérios relacionados |
|---|---|---|
| F01-CT1 | **APROVADO** | F01-AC1; cross F01→F06 |
| F01-CT2 | **APROVADO** | F01-AC2; cross F01→F02 |
| F01-CT3 | **APROVADO** | F01-AC3; cross F01→F03 |

**Veredito geral: APROVADO** — os três itens exercitáveis passaram. A listagem de tickets não foi avaliada, conforme delimitação explícita do contrato (responsabilidade F03).

## F01-CT1 — seed idempotente e três papéis

**Ação feita:** iniciei o ambiente pelo comando público `docker compose up -d --wait` e executei `docker compose exec -T app npm run db:seed` duas vezes consecutivas. Em seguida, fiz login HTTP com cada uma das três contas de demonstração documentadas no README (sem reproduzir credenciais neste relatório).

**Resultado observado:** as duas execuções terminaram com código zero e informaram `Seed ready (3 demonstration users).`. Os três logins retornaram HTTP **200**, com papéis, respectivamente, `organizer`, `organizer` e `participant`; os IDs retornados foram `usr_organizer_a`, `usr_organizer_b` e `usr_participant`. Os corpos públicos não continham `passwordHash`.

**Conclusão:** **APROVADO**. Reexecução bem-sucedida sem duplicação/falha e os três papéis seedados autenticaram-se.

## F01-CT2 — bloqueio de rotas privadas

**Ação feita:** consultei `GET /manage/events` e `GET /manage/events/evt_missing` sem cookie; repeti as duas requisições com a sessão autenticada do participante seedado. Depois consultei `GET /manage/events` com a sessão do organizador A.

**Resultado observado:** visitante recebeu **403** e a tela continha indicação de acesso negado nas duas rotas. Participante também recebeu **403** com indicação de acesso negado nas duas rotas. Organizador autenticado recebeu **200** em `/manage/events`.

**Conclusão:** **APROVADO**. Visitante e participante não obtiveram conteúdo de gestão; o papel organizador foi aceito. A URL de evento usada para visitante/participante era deliberadamente inexistente: o **403** ocorreu antes da consulta da entidade, demonstrando o bloqueio por papel sem expor dados de evento.

## F01-CT3 — cadastro, cookie, resolução de sessão e logout

**Ação feita:** registrei uma conta de avaliação com e-mail exclusivo, autentiquei a conta e consultei `/my/tickets` usando o cookie recebido. Fiz `POST /auth/logout` com o mesmo cookie e repeti a consulta protegida com esse cookie antigo. O endpoint de tickets foi usado somente como probe de autenticação; seus dados/funcionalidade não foram avaliados.

**Resultado observado:** cadastro retornou **201** e principal público com papel `participant`; login retornou **200** para a mesma conta. O cookie de login tinha `HttpOnly`, `SameSite=Lax` e `Max-Age=604800` (sete dias); em HTTP local, `Secure` não veio definido, de acordo com a condição da spec para HTTPS. A rota protegida respondeu **200** antes do logout. Logout respondeu **204** e emitiu cookie de limpeza com `Path=/`, expiração em 1970, `HttpOnly` e `SameSite=Lax`. A repetição com o cookie anterior respondeu **403** e indicação de acesso negado, provando invalidação no servidor, além da limpeza no cliente.

**Conclusão:** **APROVADO**. Cadastro/login estabeleceram a identidade esperada e logout deixou de resolver a sessão anterior.

## Limites de segurança inspecionados

- `src/auth/service.ts`: validação de cadastro, normalização de e-mail, senha processada com `scrypt`, token aleatório opaco, hash SHA-256 para persistência, expiração de sete dias e retorno de principal público sem hash.
- `src/auth/router.ts`: cookie `HttpOnly`, `SameSite=Lax`, duração de sete dias e `Secure` condicionado a requisição segura; logout encerra a sessão e limpa o cookie. Não foi registrado valor do cookie.
- `src/auth/postgres-store.ts` e migrations F01: sessão consulta somente hash/validade, a persistência contém `token_hash`/`expires_at` e usuário/papel; criação de conta usa parâmetros SQL e tratamento de unicidade.
- `src/features/events/event-router.ts` e `src/server.ts`: rotas de gestão exigem principal com papel organizador e consultam os dados do evento pelo proprietário autenticado no serviço. Tentativas dinâmicas sem sessão e com participante foram negadas.
- Nenhuma senha, hash, token/cookie ou segredo foi incluído como evidência.

## Limitações

- O teste foi feito por HTTP local, não HTTPS; portanto, a condição de `Secure` em HTTPS foi inspecionada no código, mas não exercitada em transporte TLS.
- A URL de gestão para evento específico usada nas tentativas negadas não correspondia a um evento existente. A proteção foi demonstrada pelo **403** anterior à consulta; não foi criado evento só para este cenário.
- O fluxo de CT3 criou uma conta de avaliação no banco local. Nenhum código de produto ou relatório existente foi alterado.
- Não foram executados gates gerais, pois o escopo solicitado foi CT1–CT3 e inspeção dos limites de segurança.
