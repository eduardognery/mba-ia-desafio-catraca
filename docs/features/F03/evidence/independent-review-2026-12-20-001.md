# Avaliação independente F03 — 2026-12-20

## Identificação

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `abda60b99cee3c4a98173b75299669781add1b94`
- **Branch:** `main`
- **Avaliador:** Codex (sessão independente de avaliação)
- **Ferramenta/modelo:** Codex via VS Code Agent Host, GPT-6
- **Ambiente:** Windows PowerShell 5.1; Docker Compose; serviço de aplicação e PostgreSQL 17 Alpine; endpoint local `http://localhost:3000`.
- **Escopo:** F03-CT1 a F03-CT7 conforme contrato vigente, confrontados com PRD e contratos F02/F04/F05. Nenhum código de produto foi alterado. Não foi feito commit.

## Resultado executivo

| Critério | Resultado |
|---|---|
| F03-CT1 | **NÃO VERIFICÁVEL** |
| F03-CT2 | **NÃO VERIFICÁVEL** |
| F03-CT3 | **NÃO VERIFICÁVEL** |
| F03-CT4 | **NÃO VERIFICÁVEL** |
| F03-CT5 | **NÃO VERIFICÁVEL** |
| F03-CT6 | **NÃO VERIFICÁVEL** |
| F03-CT7 | **NÃO VERIFICÁVEL** |

**Veredito geral: NÃO VERIFICÁVEL.** O serviço subiu e o healthcheck confirmou aplicação e banco, mas não foi completada uma execução de CT com compras e reconciliação de IDs/estados. Nenhum critério é aprovado por inspeção estática nem reprovado sem resultado contrário observado.

## Preparação e evidência de ambiente

1. Confirmei `HEAD` como `abda60b99cee3c4a98173b75299669781add1b94` e branch `main`. `git status --short` não apresentou alterações antes do relatório.
2. Li o PRD, spec e contrato F03, contratos F02/F04/F05, README e AGENTS.md fornecidos.
3. A primeira chamada `docker compose up -d --wait` falhou com `permission denied while trying to connect to the Docker API` no sandbox. Após autorização escalada, o mesmo comando terminou com código 0: `catraca-db-1` ficou `Healthy` e `catraca-app-1` ficou `Healthy`.
4. `GET http://localhost:3000/health` respondeu **HTTP 200** e corpo **`{"status":"ok","database":"ok"}`**. Cabeçalhos observados incluíram `Content-Type: application/json; charset=utf-8` e `Date: Sun, 20 Dec 2026 05:00:18 GMT`.
5. A tentativa de iniciar a sequência de CTs via script de orquestração não chegou a fazer requisições: a chamada do agente falhou na compilação do comando (`SyntaxError: Unexpected token '{'`). Não houve tentativa subsequente com um harness corrigido nesta avaliação. Assim, saúde do serviço não equivale a execução dos cenários.
6. Não foram criados eventos/tickets por esta avaliação, nem enviados dados de cartão; não há PAN ou finais de cartão runtime a registrar. Não houve esperas de gateway de 5, 10 ou 45 segundos, porque nenhuma compra foi iniciada.

## Resultados por critério

### F03-CT1 — Persistência e ocupação `pending` imediata

**Resultado: NÃO VERIFICÁVEL.**

- **Passos feitos:** iniciei o stack e consultei `/health`.
- **Evidência concreta:** HTTP 200; `{"status":"ok","database":"ok"}`.
- **Não observado:** compra Web, resposta inicial 202, ticket pendente persistido, consulta `/my/tickets` e disponibilidade antes/depois. Portanto, não há ID, código ou transição 5→4 de runtime.
- **Dependência cross-feature:** exige sessão F01 e evento publicado F02, além da reserva F03; healthcheck não comprova essas interfaces.

### F03-CT2 — Duas rajadas novas de 30 compras

**Resultado: NÃO VERIFICÁVEL.**

- **Passos feitos:** stack iniciado; nenhuma rajada foi enviada.
- **Evidência concreta:** healthcheck saudável; não existe vetor de 30 respostas, nem evento/tickets da rodada.
- **Não observado:** cinco 202, 25 `409 sold_out`, IDs/códigos e ocupação final em cada uma das duas rodadas.

### F03-CT3 — Coordenação Web/Partner e ausência de oversell

**Resultado: NÃO VERIFICÁVEL.**

- **Passos feitos:** nenhuma carga mista de 20 compras por canal foi enviada.
- **Evidência concreta:** somente o healthcheck do serviço.
- **Não observado:** status por canal, tickets persistidos correspondentes, ocupação reconciliada e limite de cinco em duas rodadas. Os contratos F04/F05 definem integração Partner/painel, mas essas dependências não foram exercitadas.

### F03-CT4 — Aprovação/recusa e tempos do gateway

**Resultado: NÃO VERIFICÁVEL.**

- **Passos feitos:** nenhuma compra com os sufixos contratuais foi feita.
- **Evidência concreta:** nenhum ticket nem timestamp de envio/observação produzido.
- **Não observado:** estados iniciais `pending`, resultado rápido em 2–5 s, resultado lento em 30–40 s, observação após 45 s e efeito de ocupação. Nenhum número de cartão foi transmitido.

### F03-CT5 — Isolamento entre tickets de participante e Partner

**Resultado: NÃO VERIFICÁVEL.**

- **Passos feitos:** nenhum login/compra/listagem autenticada ou chamada de consulta Partner foi executado.
- **Evidência concreta:** healthcheck apenas; nenhum ticket ID/código produzido.
- **Não observado:** conteúdo de `/my/tickets`, isolamento do ticket Partner, resposta de consulta Partner válida e `404 ticket_not_found` para ID ausente. Depende de F01 e F04 integrados a F03.

### F03-CT6 — Preço histórico e receita

**Resultado: NÃO VERIFICÁVEL.**

- **Passos feitos:** não criei evento a 1200 centavos, não alterei preço para 2400 e não consultei painel.
- **Evidência concreta:** não há tickets, preços observados ou valores de receita desta execução.
- **Não observado:** preço capturado por compra, preservação do preço antigo, soma de receita confirmada e remoção de receita após estorno. F02 provê edição/publicação e F05 provê painel; nenhum fluxo cross-feature foi exercitado.

### F03-CT7 — Cancelamento, estados e callback tardio

**Resultado: NÃO VERIFICÁVEL.**

- **Passos feitos:** nenhum ticket lento pendente ou rápido confirmado foi criado; nenhum evento foi cancelado.
- **Evidência concreta:** nenhum estado, resposta de cancelamento ou instante de callback observado.
- **Não observado:** `confirmed`→`refunded`, `pending`→`cancelled`, repetição/idempotência do cancelamento, comportamento até 10 s e após 45 s, nem disponibilidade pós-cancelamento. A integração transacional F02↔F03 e o painel F05 ficam sem evidência runtime.

## Limitações e confronto contratual

- O contrato exige cenários com eventos novos publicados, respostas por tentativa, consultas de estado, painel e intervalos reais. Nenhum cenário foi efetivamente submetido nesta avaliação; a especificação dos resultados esperados não serve como prova de execução.
- O único resultado runtime concreto é a prontidão de aplicação e banco. Nenhum gate (`npm run gates`) foi executado e nenhum resultado de teste automatizado é alegado.
- A spec F03 informa que parte da spec permanecia em draft, enquanto o PRD e o contrato exercitável definem os comportamentos avaliados. Para classificar, segui os CTs e critérios do PRD/contrato; a divergência de maturidade não altera as evidências ausentes.
- O ambiente Docker está disponível após autorização escalada. A limitação imediata foi a falha de sintaxe na chamada do script de orquestração, não uma falha demonstrada do produto. É necessária nova execução com ferramenta/harness corrigido para avaliar comportamento.
- Nenhum relatório anterior foi alterado. Nenhum dado de cartão foi registrado.

**Conclusão:** os sete CTs permanecem **NÃO VERIFICÁVEIS**. O healthcheck prova apenas que aplicação e conexão com o banco estavam operacionais naquele instante; não prova persistência de compra, concorrência, gateway, autorização, preço, receita ou cancelamento.
