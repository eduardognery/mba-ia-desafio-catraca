# F01 — Spec: Identidade e acesso

**Estado:** draft para handoff.  
**Responsabilidade:** contas de participante, sessão autenticada, papéis, seed e primitives de autorização/propriedade.

## Decisões e limites

- Participante pode cadastrar-se e autenticar-se; organizadores são provisionados exclusivamente pela seed.
- A aplicação distingue `participant` e `organizer`; autorização é validada no servidor em todas as operações privadas.
- Sessão é opaca, armazenada em cookie `HttpOnly`, `SameSite=Lax`; usar `Secure` quando HTTPS estiver habilitado.
- E-mail de conta é normalizado antes da unicidade/consulta; senha nunca é persistida em texto claro. Algoritmo/parâmetros de hash e ORM permanecem escolhas de implementação no setup, sem alterar a interface desta spec.
- F01 não implementa compra, gestão de evento, check-in ou painel.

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
