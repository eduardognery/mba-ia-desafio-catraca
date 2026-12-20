# F01 — Contrato exercitável

## Pré-requisitos

- Aplicação e PostgreSQL iniciados conforme harness; seed aplicada.
- Credenciais de demonstração disponíveis no ambiente de avaliação; navegador limpo ou cliente HTTP com cookie jar.
- Evidências: saída de comando, status/HTML observado e identificadores sem expor senha/hash.

| Item | Mapeia PRD | Ação/comando | Resultado esperado | Evidência |
|---|---|---|---|---|
| F01-CT1 | F01-AC1; cross F01→F06 | Rodar seed duas vezes via `npm run db:seed` (ou comando final documentado) e autenticar A, B e participante pela interface. | Ambas execuções sem duplicar/falhar; três papéis utilizáveis conforme credenciais do README. | Saídas das duas seeds e captura/registro de login por papel sem exibir segredos. |
| F01-CT2 | F01-AC2; cross F01→F02 | Sem sessão e como participante, tentar abrir a área de organizador e uma URL de gestão. | Não há dados de gestão; resposta é bloqueio/redirect de autenticação/autorização. | URL testada, papel usado, status ou tela apresentada. |
| F01-CT3 | F01-AC3; cross F01→F03 | Registrar novo participante, autenticar, validar principal por cookie, encerrar sessão e validar que a sessão deixou de resolver. | Cadastro/login funcionam; principal é da conta autenticada; logout invalida a sessão. A listagem de tickets fica fora deste gate e pertence a F03. | Status HTTP, principal sem segredo, atributos do cookie e resolução antes/depois do logout. |

## Interface aprovada para integração

- `POST /auth/register` recebe JSON `{name,email,password}`; sucesso HTTP 201 retorna diretamente `{id,name,email,role}`. Campos obrigatórios inválidos retornam HTTP 422 `{"error":"invalid_request"}`; e-mail existente retorna HTTP 409 `{"error":"email_already_exists"}`.
- `POST /auth/login` recebe JSON `{email,password}`; sucesso HTTP 200 retorna diretamente o principal público e define cookie `catraca_session`. Credenciais inválidas retornam HTTP 401 `{"error":"unauthorized"}` e não criam sessão; campos obrigatórios ausentes retornam HTTP 422 `{"error":"invalid_request"}`.
- `POST /auth/logout` encerra a sessão do cookie atual, remove o cookie e retorna HTTP 204 mesmo quando já não há sessão.
- O cookie contém token aleatório opaco, `HttpOnly`, `SameSite=Lax`, duração de sete dias e `Secure` quando a requisição usa HTTPS. Persistência guarda apenas SHA-256 do token e instante de expiração.
- Principal: `{id:string,name:string,email:string,role:"participant"|"organizer"}`. `getPrincipal` nunca expõe hash de senha. `requireRole` e `requireEventOwner` são primitives independentes da composição de rotas de negócio.
- O router de F01 é exportado por fábrica com serviço de identidade/sessão injetado. `createAuthorizationBoundary` recebe o resolvedor de principal e expõe `resolvePrincipal`, `requireRole` e `requireEventOwner`; `src/server.ts` monta o router. CT3 valida somente a fronteira de identidade/sessão; consulta/listagem de tickets é responsabilidade de F03.

**Aprovação:** todos os itens devem passar; avaliador não pode ser o implementador e registra commit, ferramenta/modelo e evidências em relatório novo.
