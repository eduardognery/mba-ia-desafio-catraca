# F01 — Spec: Identidade e acesso

**Estado:** draft para handoff.  
**Responsabilidade:** contas de participante, sessão autenticada, papéis, seed e primitives de autorização/propriedade.

## Decisões e limites

- Participante pode cadastrar-se e autenticar-se; organizadores são provisionados exclusivamente pela seed.
- A aplicação distingue `participant` e `organizer`; autorização é validada no servidor em todas as operações privadas.
- Sessão é opaca, armazenada em cookie `HttpOnly`, `SameSite=Lax`; usar `Secure` quando HTTPS estiver habilitado.
- Sessões persistem no PostgreSQL por sete dias. O cookie `catraca_session` contém token aleatório opaco; o banco armazena somente o SHA-256 do token e a expiração.
- E-mail de conta é normalizado antes da unicidade/consulta; senha nunca é persistida em texto claro. Usar `scrypt` do módulo `node:crypto`; sessão não depende de sessão em memória do processo.
- F01 não implementa compra, gestão de evento, check-in ou painel.

## Interface HTTP aprovada

- `POST /auth/register`: JSON `{name,email,password}`; sucesso `201` com o principal público diretamente.
- `POST /auth/login`: JSON `{email,password}`; sucesso `200` com o principal público diretamente e cookie de sessão.
- `POST /auth/logout`: encerra a sessão atual, limpa o cookie e retorna `204` (idempotente).
- Principal público: `{id,name,email,role}`; nunca inclui `passwordHash`.
- Erros: cadastro inválido `422 {"error":"invalid_request"}`; e-mail duplicado `409 {"error":"email_already_exists"}`; login inválido `401 {"error":"unauthorized"}`; campos obrigatórios ausentes no login `422 {"error":"invalid_request"}`.
- A fábrica do router recebe explicitamente o serviço de identidade/sessão. `createAuthorizationBoundary` recebe o resolvedor de principal e publica `resolvePrincipal`, `requireRole` e `requireEventOwner` para consumidores. A composição do router é feita em `src/server.ts`.

## Modelo e interfaces providos

`User { id: string; name: string; email: string; role: "participant" | "organizer"; passwordHash: string; }`.

Operações de domínio: `registerParticipant(name,email,password)`, `authenticate(email,password)`, `endSession(sessionId)`, `getPrincipal(session)`, `requireRole(principal,role)`, `requireEventOwner(principal,ownerId)`. A representação pública não retorna `passwordHash`.

Seed idempotente cria dois organizadores e um participante. Credenciais de demonstração são configuradas/documentadas pelo ambiente, não hardcoded no código.

## Consome

- F06 fornece configuração, persistência e execução da seed.
- F02 consome principal autenticado, papel e verificação de propriedade.
- F03 consome identidade do participante para vincular compras da vitrine; vendas de parceiro não têm `participantId`.

## Segurança e falhas

Cadastro rejeita dados obrigatórios inválidos e e-mail duplicado sem revelar hash. Login inválido não estabelece sessão. Visitante/participante não obtém autorização de organizador. Falha de persistência não deixa conta/sessão parcialmente criada.
