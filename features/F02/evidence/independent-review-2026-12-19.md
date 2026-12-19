# Avaliação independente — F02 Eventos e gestão

## Identificação

- Data: 2026-12-19 (America/Sao_Paulo)
- Commit avaliado: `0a262dfb482f79d1093d3dff41a7789fa462d035`
- Branch: `feature/F02-eventos-gestao`
- Avaliador: Codex, agente independente desta execução
- Ferramenta/modelo: Codex via VS Code Agent Host, GPT-6
- Ambiente: Windows PowerShell 5.1; Docker Compose; Node.js local com dependências presentes. Aplicação e PostgreSQL foram iniciados com `docker compose up -d --wait` e ambos ficaram healthy; depois os containers/network iniciados foram encerrados com `docker compose down`.
- Baseline consultado: `docs/PRD.md` (F02-AC1–AC6 e cross-feature), `docs/features/F02/spec.md`, `docs/features/F02/contrato.md`, README, AGENTS e contratos de F01/F03/F04/F05.
- Integridade inicial: `git status --short --branch` mostrou checkout limpo; `git rev-parse HEAD` retornou exatamente o commit solicitado.

## Resumo do veredito

**REPROVADO.** A validação isolada de dados contém regras úteis, mas a aplicação em execução não monta o router de eventos: as rotas de vitrine, gestão e API respondem `404`. Não foi possível criar eventos novos nem exercitar os ciclos contratuais de publicação, ocupação/preço histórico, cancelamento ou autorização. O entrypoint serve somente `/` e `/health` e encaminha o restante para `404 not_found`. Assim, a implementação disponível neste commit não satisfaz os critérios observáveis F02 nem suas integrações. Os bloqueios de execução dos fluxos são defeitos reproduzidos na build; ausência dos provedores F01/F03/F04/F05 é também uma limitação de pré-requisito para verificar certos critérios cross-feature, registrada abaixo, mas não converte os fluxos F02 ausentes em aprovação.

## Resultados por item

### F02-CT1 — Campos, datas, criação e edição

**REPROVADO** (criação/edição pelo produto indisponíveis; validação pura parcialmente verificada).

- Ação realmente feita: submeti uma criação válida inédita (`F02-Teste-Independente`, início `2027-01-10T20:30`, local `Arena`, capacidade `3`, preço `1000`) por `POST /manage/events`; também conferi a rota de formulário `GET /manage/events/new`. Ambas responderam `404`. Executei separadamente `validateEventInput` diretamente com horário de referência `2026-12-19T12:00:00Z`, cobrindo caso futuro válido, início passado, nome/local vazios, capacidade 0 e fracionária, preço 0 e fracionário e data civil impossível.
- Observado: POST `404` (corpo vazio); GET `404`. A validação pura aceitou o futuro e serializou `2027-01-10T20:30:00-03:00`; rejeitou todos os casos inválidos com erros nos campos esperados.
- Evidência: saída HTTP da avaliação: `POST /manage/events => 404`; `GET /manage/events/new => 404`. Saída do comando Node mostrou `valid {"ok":true,"startsAt":"2027-01-10T20:30:00-03:00"}`, `past-create` com `startsAt: O início deve ser no futuro.`, e erros para `name`, `location`, `capacity`, `priceCents` e `startsAt` nos respectivos casos.
- PRD relacionado: F02-AC1/R01. A validação de função existe, mas não é alcançável pela interface HTTP e não foi possível provar persistência/criação nem a edição de data passada. Falha funcional reproduzida: a rota contratual de gestão não existe no servidor em execução.

### F02-CT2 — Rascunho, vitrine e API; publicação e venda

**REPROVADO.**

- Ação realmente feita: consultei `GET /events`, `GET /api/partner/events`, `GET /manage/events` e tentei `POST /manage/events/{id}/publish` para um ID de teste novo (`evt_independent_f02`).
- Observado: todos responderam `404`; os GETs de vitrine e API retornaram corpo vazio; publicação também `404`. Não foi possível criar o evento de teste, portanto nenhuma alegação sobre conteúdo de lista ou venda foi inferida.
- Evidência concreta: registro HTTP desta execução: `/events => 404`, `/api/partner/events => 404`, `/manage/events => 404`, `POST /manage/events/evt_independent_f02/publish => 404`. O entrypoint `src/server.ts` possui fallback `404 {error: "not_found"}` e não registra router de eventos.
- PRD relacionado: F02-AC2/R02 e cross F02→F03/F04. Defeito reproduzido de produto: nem vitrine nem caminho de publicação/API estão servidos. Limitação adicional: não há implementação F03 para compra real nem F04 integrado, logo a vendabilidade não pôde ser confirmada independentemente.

### F02-CT3 — Capacidade, ocupação e preço histórico

**REPROVADO.**

- Ação realmente feita: tentei o formulário de gestão para edição (a página do evento e o ID não puderam ser criados por HTTP); inspecionei o serviço de eventos e as rotas disponíveis no entrypoint. Busquei a execução do cenário com ocupação `>=2`, redução para 1, aumento e compras antes/depois.
- Observado: nenhum endpoint de criação/edição foi montado; a aplicação retorna `404` para `/manage/events/{id}` e para POST de gestão. Não há no commit integração executável do serviço de eventos com provedor F03 de ocupação/tickets/preço histórico no entrypoint. Não foi possível produzir ingressos novos nem observar preço congelado.
- Evidência concreta: `GET /manage/events/evt_independent_f02 => 404`; `POST /manage/events => 404`. No serviço isolado, `updateEvent` recebe `countOccupied` por injeção e bloqueia redução abaixo da ocupação, porém não há roteamento/injeção da dependência no servidor executado; isso não foi contado como teste ponta a ponta aprovado.
- PRD relacionado: F02-AC3/R03 e cross F02→F03. Defeito reproduzido: edição de evento não está acessível pela aplicação. Limitação de pré-requisito para comparação entre tickets: provedor F03 e dados de ticket/preço pago não estão integrados/disponíveis neste commit. Não foi criada capacidade nem ocupação artificial no banco.

### F02-CT4 — URL própria e ações de gestão

**REPROVADO.**

- Ação realmente feita: abri por HTTP a lista e URL direta de gestão para o ID novo de teste e verifiquei o HTML da raiz.
- Observado: `/manage/events` e `/manage/events/evt_independent_f02` retornaram `404`; a raiz retornou `200`, com o texto “Ambiente iniciado. As features do produto serão integradas nas próximas etapas.” Não há captura de tela de gestão porque a página não existe. Check-in/painel também não são fornecidos/integrados pelo servidor.
- Evidência concreta: respostas acima e corpo HTML de `/` obtido nesta execução; `src/server.ts` define somente `/` e `/health` antes do fallback. O router F02 em arquivo separado oferece alguns handlers, mas não está montado.
- PRD relacionado: F02-AC4/R04 e cross F02→F05. Falha F02 reproduzida (URL da gestão não servida). Limitação de integração: extensão de painel/check-in F05 não foi fornecida nesta build.

### F02-CT5 — Cancelamento irreversível e bloqueio de compra

**REPROVADO.**

- Ação realmente feita: consultei a lista pública e API e submeti `POST /manage/events/evt_independent_f02/cancel`; também consultei a URL direta do evento. Não existia evento publicado novo para cancelar, pois a publicação/gestão não funciona por HTTP.
- Observado: listagem web, API, cancelamento e consulta do evento retornaram `404`; não foi possível observar transição de estado, repetição de cancelamento, edição/republicação bloqueadas, nem compra recusada após cancelar.
- Evidência concreta: `GET /events => 404`, `GET /api/partner/events => 404`, `GET /manage/events/evt_independent_f02 => 404`, `POST /manage/events/evt_independent_f02/cancel => 404`.
- PRD relacionado: F02-AC5/R11 e cross F02→F04. Defeito reproduzido: endpoints de ciclo de vida e consulta pública não estão servidos. Limitação de integração: não existe rota API F04 funcional para comprovar desaparecimento e erro de compra `404 event_not_available` após cancelamento.

### F02-CT6 — Isolamento por proprietário, papel e URL direta

**REPROVADO** (autorização positiva/negativa por identidade não verificável nesta build).

- Ação realmente feita: requisitei a lista e URL direta de gestão sem cookie, usando o ID de teste novo. Não havia endpoint de login, criação de evento, sessão A/B ou participante para preparar as identidades contratuais; não inventei cookies/principals.
- Observado: as rotas retornaram `404` inclusive sem sessão, em vez de uma tela/status de autorização ou página de gestão da qual se pudesse avaliar dados. Nenhum dado do evento foi retornado, mas isso se deve ao endpoint inexistente e não prova isolamento correto. O entrypoint não monta F01 nem o router F02.
- Evidência concreta: `GET /manage/events => 404`; `GET /manage/events/evt_independent_f02 => 404`; `GET /manage/events/new => 404`. Código de serviço isolado verifica `principal.role` e proprietário em `getOwnedEvent`, mas não foi integrado a um provedor de principal na aplicação servida.
- PRD relacionado: F02-AC6/R13 e cross F01→F02. Defeito reproduzido: rotas de gestão ausentes. Limitação de pré-requisito: sessões/identidades F01 e evento pertencente a A não estão disponíveis para os ensaios discriminados como A, B, participante e visitante; por isso não afirmo resultado de autorização por papel.

## Limitações e escopo de evidência

- O cenário de navegação foi feito contra a aplicação iniciada pelo comando documentado, com banco healthy; nenhuma evidência de outro avaliador foi usada.
- O README chama a build de “harness inicial” e declara que eventos/compra/check-in/API serão implementados posteriormente. O próprio corpo de `/` apresentou essa informação durante o teste.
- O módulo isolado de validação foi chamado diretamente apenas para obter evidência nova de regras de entrada; não substitui teste de formulário/serviço/persistência.
- Não foram criados registros de evento no banco, pois o único caminho HTTP de criação retornou `404`. Nenhum relatório existente foi editado. Nenhum código de produto foi alterado. Serviços Docker foram encerrados ao final.
- Os CTs 2–6 receberam `REPROVADO` porque as capacidades F02 essenciais foram concretamente testadas por HTTP e retornaram `404`; subcenários dependentes de provedores ausentes estão discriminados como limitações, sem mascarar o defeito observável.

## Veredito geral

**REPROVADO — nenhum CT foi aprovado integralmente.** CT1 confirma validação apenas no helper isolado, enquanto o fluxo da aplicação falha; CT2–CT6 falham nos endpoints necessários e/ou permanecem sem integração essencial. Não atende ao requisito do contrato de aprovação independente com todos os itens aprovados.
