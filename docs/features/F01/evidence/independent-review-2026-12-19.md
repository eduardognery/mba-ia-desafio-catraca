# Avaliação independente — F01 Identidade e acesso

**Data:** 2026-12-19  
**Commit avaliado:** `feb01b334e6a9151238ab22f297c977d7c4f893f`  
**Branch:** `feature/F01-identidade-acesso`  
**Avaliador:** Codex, avaliação independente (sem contexto ou conclusões do implementador)  
**Ferramenta/modelo:** Codex em VS Code Agent Host, GPT-6  
**Ambiente:** Windows PowerShell 5.1; Docker Compose; imagem `app` reconstruída do checkout do commit avaliado; Node.js 24.24.0 no container; PostgreSQL 17; HTTP local em `localhost:3000`.

## Escopo e método

Foram lidos PRD, spec e contrato F01, README e AGENTS. O HEAD foi confirmado no commit informado, branch acima, com árvore limpa antes da avaliação. O serviço Compose foi iniciado e ficou saudável. A imagem local preexistente tinha código de outro estado/feature; as primeiras respostas foram descartadas. O serviço `app` foi então reconstruído do Dockerfile e fontes do checkout avaliado, e os testes abaixo foram feitos somente após essa reconstrução.

Credenciais de demonstração foram consumidas do ambiente do container. Senhas, hashes completos, valores de cookie, tokens e segredos não são reproduzidos neste relatório. Um cadastro temporário de avaliação foi criado na base local; sua senha foi gerada em memória e não foi impressa.

## Resultados

### F01-CT1 — Seed idempotente e três papéis

**Resultado: APROVADO** — PRD F01-AC1; cross-feature F01 → F06.

- **Ação:** executado `docker compose exec -T app npm run db:seed` duas vezes consecutivas após a imagem alvo estar reconstruída.
- **Status/resultado:** as duas execuções terminaram com código de saída 0 e mensagem `Seed ready (3 demonstration users).` Não houve erro nem duplicação impeditiva.
- **Autenticação:** login HTTP de organizador A, organizador B e participante retornou `200` nos três casos. Os papéis retornados foram, respectivamente, `organizer`, `organizer` e `participant`.
- **Evidência de principal:** cada resposta continha somente os campos públicos `id`, `name`, `email` e `role`; não havia campo de hash/senha.
- **Nota:** o Compose também executa seed no start; para este CT, as duas execuções explícitas e seus resultados foram observados após rebuild.

### F01-CT2 — Rotas de gestão por visitante e participante

**Resultado: REPROVADO** — PRD F01-AC2; cross-feature F01 → F02.

- **Ação:** chamadas HTTP sem cookie e com cookie de participante às rotas candidatas `/organizer` e `/events/evt_f01_review/manage`.
- **Status/resposta:** as quatro tentativas retornaram `404` com `{"error":"not_found"}`. Não houve redirect para autenticação nem resposta explícita de autorização.
- **Evidência concreta:** inspeção das rotas montadas em `src/server.ts` encontrou somente `/`, `/health` e o router `/auth`; não há router de gestão no commit. O F02 ainda está em estado draft e não fornece uma URL concreta de gestão.
- **Conclusão:** nenhum dado de gestão foi exposto nestas URLs, mas `404` por inexistência de rota não comprova que o acesso foi bloqueado por papel/sessão no servidor. A área privada necessária para concluir o critério não está implementada neste commit; portanto, o critério não passa.

### F01-CT3 — Cadastro, sessão/cookie e logout

**Resultado: APROVADO** — PRD F01-AC3 (somente fronteira de identidade/sessão; listagem de tickets permanece fora do gate F01, conforme contrato).

- **Cadastro:** `POST /auth/register` retornou HTTP `201`; principal com role `participant` e campos públicos `id`, `name`, `email`, `role`.
- **Login e cookie:** `POST /auth/login` retornou HTTP `200` para a conta criada e o mesmo principal participante. O cookie `catraca_session` foi recebido; valor omitido. Atributos observados: `HttpOnly`, `SameSite=Lax`, `Path=/` e duração de 604800 segundos (sete dias). Em HTTP local, `Secure` não apareceu, como esperado pela condição HTTPS da spec.
- **Resolução antes do logout:** o token mantido apenas em memória foi passado ao `AuthService.getPrincipal` ligado ao `PostgresAuthStore`; retornou principal `participant`. Consulta de verificação confirmou sessão não expirada e correspondência do token com o digest SHA-256 persistido, sem exibir o digest.
- **Logout:** `POST /auth/logout` com o cookie retornou `204` e cookie de limpeza com expiração no passado.
- **Após logout:** nova chamada a `getPrincipal` com o mesmo token retornou `null`; consulta mostrou zero linhas de sessão correspondente.
- **Falha de autenticação:** tentativa adicional com senha incorreta retornou HTTP `401` e `{"error":"unauthorized"}`.
- **Limite:** não há endpoint HTTP de introspecção do principal nem rota privada implementada neste commit. A resolução do principal foi verificada pelo método de serviço existente e persistência, não por uma página privada; a autorização em rota é tratada em CT2.

## Inspeção dos limites de segurança da spec

- **Observado em código e confirmado parcialmente em execução:** senha derivada com `scrypt`; e-mail normalizado com `trim().toLowerCase()`; token aleatório opaco; persistência do hash SHA-256 do token; expiração de sete dias; cookie `HttpOnly`/`SameSite=Lax`; resposta pública sem hash; login inválido sem resposta de sucesso.
- **Primitives de autorização:** `requireRole` e `requireEventOwner` rejeitam principal ausente, papel incorreto ou proprietário divergente por inspeção do código. A fronteira é criada em `src/server.ts`, mas não está conectada a rotas privadas neste commit; o efeito HTTP real de autorização permanece sem demonstração.
- **HTTPS/Secure:** não verificado em transporte HTTPS real; a requisição local foi HTTP. O código define `Secure` a partir de `request.secure`.
- **Falhas transacionais e cadastro duplicado/inválido:** não foram exercitados neste conjunto de CTs; sem afirmação de aprovação para esses casos.

## Limitações e evidências

- Ambiente local Compose, sem proxy HTTPS; a condição `Secure` em HTTPS não foi exercitada.
- F02/rotas de gestão ausentes no commit alvo, impedindo demonstrar bloqueio de autorização por HTTP. As respostas `404` foram registradas como falha de CT2, não como aprovação de segurança.
- A imagem Compose preexistente era incompatível com o checkout; foi reconstruída. Somente os resultados obtidos após o rebuild foram considerados nos CTs.
- Evidências observadas: código de saída zero e mensagem das duas seeds; três logins HTTP `200` com papéis esperados; registro `201`; login `200`; atributos do cookie; resolução do principal antes e depois do logout; logout `204`; respostas de falha `401`; e quatro respostas `404` nas rotas privadas candidatas.

## Veredito geral

**REPROVADO.** CT1 e CT3 aprovados. CT2 reprovado: não existe rota privada de gestão neste commit e os caminhos tentados resultam em `404`, não em uma decisão de autorização observável. O resultado não afirma exposição de dados; afirma que o critério exigido de controle de acesso em rotas de gestão não pode ser satisfeito/demonstrado no commit avaliado.
