# Avaliação independente — F02 Eventos e gestão

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `213aeaa8f6c6b20f5f49ab1a51d69e0f9372833b`
- **Branch:** `main` (HEAD igual ao commit avaliado)
- **Avaliador:** Codex, agente independente nesta conversa (sem contexto/conclusões do implementador)
- **Ferramenta/modelo:** Codex via VS Code Agent Host; modelo GPT-6
- **Ambiente:** Windows/PowerShell 5.1, Node.js 24.22.2, Docker Compose local; app e PostgreSQL iniciados com `docker compose up -d --wait`; seed executada no start do container.
- **Integridade do checkout:** antes da avaliação, `git status --short --branch` mostrou `## main...origin/main` sem alterações; `git rev-parse HEAD` confirmou o commit acima.

## Veredito geral

**APROVADO — 6/6 itens (F02-CT1 a F02-CT6).** Os cenários funcionais contratados foram executados por HTTP contra a aplicação em execução, usando IDs de eventos criados nesta avaliação. Não foram usados relatórios ou conclusões anteriores como prova. Nenhum defeito de F02 foi reproduzido nos cenários cobertos.

## Resultados por item

### F02-CT1 — validação de criação e edição — APROVADO

- **Ação feita:** autentiquei como organizador A (`POST /auth/login`, HTTP 200), criei `IR-F02-CT1` em `POST /manage/events` com data futura, local `Arena IR CT1`, capacidade 3 e preço 1000 centavos. A criação retornou **303** e `Location: /manage/events/evt_aad7f1e9-7691-48b8-b8ad-754885e9f549`. Reutilizei esse ID nas sete edições inválidas pedidas no contrato: início passado, nome vazio, local vazio, capacidade 0 e 1.5, preço 0 e 1.5.
- **Observado:** as sete submissões retornaram **400** e HTML com `role="alert"`; o GET final da URL de gestão retornou **200**. Nenhum dos valores inválidos substituiu o estado utilizável do evento.
- **Evidência concreta:** ID acima; resposta inicial 303; sequências de status das tentativas inválidas `400, 400, 400, 400, 400, 400, 400`; GET final `200`.
- **PRD:** F02-AC1 (R01), incluindo validação da data futura ao criar e editar, nome/local, inteiro ≥1 e preço inteiro >0.

### F02-CT2 — rascunho, publicação, vitrine e API — APROVADO

- **Ação feita:** criei o evento novo `evt_aa74d0fb-7d55-4650-a33f-80c75cb7ddab` (`IR-F02-CT2`) e consultei a vitrine `GET /events` e `GET /api/partner/events` antes de publicar; em seguida publiquei pela rota de gestão e repeti as consultas. Fiz compra Partner com corpo válido.
- **Observado:** enquanto rascunho, não constou na lista API e a página pública não continha o ID. Publicação retornou **303**; após publicar, o ID constou em ambas. A compra retornou **202**.
- **Evidência concreta:** ID acima; `draftAPI=false`, `draftWeb=true` (indicador de ausência), publicação `303`, `liveAPI=true`, `liveWeb=true`, compra `202`.
- **PRD:** F02-AC2 (R02) e cross F02→F03/F04: evento nasce rascunho, não é público/vendável nesse estado e passa a ser publicável/vendável após publicação.

### F02-CT3 — ocupação, capacidade e preço histórico — APROVADO

- **Ação feita:** criei e publiquei `IR-F02-CT3`, ID `evt_998f81d5-822a-4a1a-b8e9-092fe5a9174c`, capacidade 5 e preço 1200 centavos. Com participante autenticado, comprei duas vezes; tentei reduzir a capacidade a 1; depois alterei para capacidade 6 e preço 2400; fiz uma terceira compra e consultei `/my/tickets` com a mesma sessão.
- **Observado:** as três compras retornaram **202**. Redução abaixo das duas reservas retornou **400**. Alteração para 6/2400 retornou **303**. `GET /my/tickets` retornou **200** e mostrou os dois primeiros códigos com `1200 centavos` e o terceiro com `2400 centavos`:
  - `CAT-337EDFE47D3EAA538EFBA66B` — pending — 1200 centavos
  - `CAT-A2F4A492109705DAE7322404` — pending — 1200 centavos
  - `CAT-5431DFEEDEB67C64E18EF1FB` — pending — 2400 centavos
- **PRD:** F02-AC3 (R03), cross F02→F03: capacidade menor que ocupação rejeitada, capacidade maior aceita e preço de tickets existentes preservado.

### F02-CT4 — página e ações de gestão — APROVADO

- **Ação feita:** abri `GET /manage/events/evt_998f81d5-822a-4a1a-b8e9-092fe5a9174c` como organizador proprietário.
- **Observado:** HTTP **200**; HTML continha formulário de edição (`Salvar alterações`), publicação, cancelamento, seção de check-in e painel.
- **Evidência concreta:** `edit=true`, `publish=true`, `cancel=true`, `checkin=true`, `panel=true` na resposta HTML 200 da URL específica do evento.
- **PRD:** F02-AC4 (R04), cross F02→F05.

### F02-CT5 — cancelamento terminal, venda e edição — APROVADO

- **Ação feita:** criei/publicei `IR-F02-CT5`, ID `evt_44220b58-1682-427c-b7f2-b37bb285366e`; confirmei presença na API; cancelei; consultei API/vitrine; tentei compra Partner válida, edição e republicação.
- **Observado:** antes do cancelamento estava na API; cancelamento retornou **303**; depois deixou de constar na API e na vitrine. Compra retornou **404** com `{"error":"event_not_available"}`. Edição e republicação retornaram **400**, com HTML indicando evento cancelado.
- **Evidência concreta:** `beforeAPI=true`, `cancel=303`, `afterAPI=false`, `webContains=false`, compra `404 event_not_available`, edição `400`, republicação `400`.
- **PRD:** F02-AC5 (R11), cross F02→F04: cancelamento irreversível, remoção da venda e bloqueio de edição/republicação.

### F02-CT6 — isolamento por proprietário, papel e URL direta — APROVADO

- **Ação feita:** com URL de gestão do evento de A (`IR-F02-CT5`), consultei a URL direta e `/manage/events` como A, organizador B, participante e visitante sem cookie. Também examinei a lista de B para os eventos de A criados nesta rodada.
- **Observado:** A recebeu **200** e o próprio nome do evento. B recebeu **404** na URL direta (sem nome/dados do evento) e **200** na lista, sem os eventos de A. Participante e visitante receberam **403** tanto na URL direta quanto na lista; nenhuma resposta continha o nome de `IR-F02-CT5`.
- **Evidência concreta:** A `direct=200, hasEventName=true`; B `direct=404, hasEventName=false, list=200, listHasOwnerEvent=false`; participante `403/403`, visitante `403/403`, ambos sem nome/dados; verificação adicional da lista de B confirmou ausência de `IR-F02-CT1` e `IR-F02-CT2`.
- **PRD:** F02-AC6 (R13), cross F01→F02: autorização no servidor para lista e URL direta; nenhum vazamento entre proprietários/papéis.

## Limitações e defeitos

- **Limitação de evidência visual:** os resultados da interface foram avaliados pelo status HTTP e conteúdo HTML retornado; não foi feita captura de tela/renderização visual do navegador. Isso não impediu verificar a presença/ausência dos controles e dados especificados no contrato.
- `docker compose ps` executado sem elevação foi bloqueado pela permissão do Docker named pipe. O start com `docker compose up -d --wait` aprovado concluiu, e `GET /health` retornou `200 {"status":"ok","database":"ok"}`; logs confirmaram migrations e seed concluídas. Portanto, essa limitação não bloqueou os cenários HTTP.
- Não foram reproduzidos defeitos nos seis itens. Não se avaliou concorrência/atomicidade sob corrida nem transições assíncronas de gateway além do escopo dos CTs F02; esses aspectos pertencem também aos contratos F03/F04/F05.

