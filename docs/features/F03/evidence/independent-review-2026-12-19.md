# Avaliação independente F03 — 2026-12-19

## Identificação

- **Data:** 2026-12-19 (America/Sao_Paulo; execução entre 2026-12-19 e 2026-12-20 UTC)
- **Commit avaliado:** `4a92b7c5d1e46cb013cf803e3c30c9b3afe14597`
- **Branch:** `feature/F03-ingressos-capacidade-gateway`
- **Avaliador:** Codex, avaliação independente nesta sessão
- **Ferramenta/modelo:** Codex via VS Code Agent Host, modelo GPT-6
- **Ambiente:** Windows PowerShell 5.1; Docker Compose; PostgreSQL 17 Alpine; Node.js 24 no build da imagem; projeto no worktree informado
- **Escopo:** execução dos F03-CT1 a F03-CT7; nenhuma alteração de código de produto; sem commit.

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

**Veredito geral: NÃO VERIFICÁVEL — não há evidência runtime suficiente para aprovar ou reprovar os critérios de comportamento.** O bloqueio é concreto e reproduzido: o PostgreSQL inicia, mas a aplicação encerra durante as migrations antes de ficar disponível. Os critérios abaixo não foram substituídos por inferência estática.

## Evidência de execução e bloqueio

1. Confirmei `HEAD` igual ao commit alvo e branch `feature/F03-ingressos-capacidade-gateway`; o checkout estava sem alterações (`git status --short --branch` mostrou somente a linha da branch, sem arquivos modificados).
2. Consultei o contrato F03 e os contratos/PRD cross-feature indicados. O contrato solicita chamadas HTTP/UI, estado persistido, IDs/status, rajadas repetidas, tempos reais do gateway e callback tardio.
3. `npm.cmd run gates` terminou com **exit code 0**: typecheck passou e Node test runner informou **16 testes aprovados, 0 falhos, 0 ignorados**. Isso é evidência de gate automatizado, não comprovação dos cenários de integração/runtime CT1–CT7.
4. `docker compose up -d --wait` inicialmente foi bloqueado pelo sandbox (`permission denied` no Docker API). Após autorização de execução escalada, o comando construiu a imagem, iniciou `catraca-db-1` como healthy e iniciou `catraca-app-1`, que encerrou com código 1.
5. `docker compose ps -a` mostrou o app como `Exited (1)` e o DB como `Up (healthy)`. `docker compose logs --tail 80 app` registrou: `Database migration failed error: relation "events" already exists`, código PostgreSQL `42P07`. O log do DB confirmou a execução do `CREATE TABLE events` e o mesmo erro.
6. O log do PostgreSQL informou `Database directory appears to contain a database; Skipping initialization` e registrou o shutdown anterior em `2026-12-19 22:08:44 UTC`. Portanto, o volume existente não era um banco novo. A migration `db/migrations/0002_create_events.sql` tentou executar `CREATE TABLE events`, mas a relação já existia; a inspeção confirma que há dois arquivos com prefixo `0002`, porém não determina, por si só, o histórico de migrations do volume nem a causa exata de o runner considerar essa migration pendente. Não atribuo a falha a uma causa além do que os logs provam.
7. Depois da coleta, `docker compose down` encerrou e removeu os containers e a rede do projeto; o comando não usou `-v`, portanto não solicitou remoção do volume PostgreSQL.

Não foram criados tickets, não houve respostas HTTP de compra, IDs/status runtime, consultas de ocupação/painel, nem espera de 5/10/45 segundos. Não foi enviado ou persistido número completo de cartão. O número integral não foi incluído neste relatório.

## Resultados por critério

### F03-CT1 — Persistência e ocupação `pending` imediata

**Resultado: NÃO VERIFICÁVEL.**

- **Passos realmente feitos:** tentei iniciar a aplicação e PostgreSQL via `docker compose up -d --wait`; observei o DB healthy e o app encerrado antes de atender requests.
- **Resultado observado:** não houve compra, resposta HTTP/UI, ticket consultável ou contagem de disponibilidade antes/depois.
- **Evidência concreta:** log de startup `relation "events" already exists` / `42P07`; app `Exited (1)`.
- **Dependência/limite:** F01/F02/stack de runtime não ficaram utilizáveis. O teste unitário de reserva no gate não comprova persistência real nem ocupação em PostgreSQL.

### F03-CT2 — Duas rajadas novas de 30 compras, capacidade 5

**Resultado: NÃO VERIFICÁVEL.**

- **Passos realmente feitos:** nenhuma rajada foi disparada, pois não havia aplicação HTTP disponível.
- **Resultado observado:** não existem códigos HTTP, IDs aceitos, contagens de tickets ou disponibilidade das duas rodadas para relatar.
- **Evidência concreta:** falha de startup registrada acima; `docker compose up -d --wait` retornou exit code 1.
- **Dependência/limite:** não houve cenário executável integrado. Os testes unitários usam pool fake e não testam concorrência real.

### F03-CT3 — Coordenação Web/Partner e ausência de oversell

**Resultado: NÃO VERIFICÁVEL.**

- **Passos realmente feitos:** nenhum pedido de compra Web/Partner ou rajada mista foi executado.
- **Resultado observado:** não há respostas por canal nem ocupação persistida reconciliável.
- **Evidência concreta:** o app não passou do startup; inspeção de `src/server.ts` mostrou que o servidor monta somente router de autenticação, health e fallback 404, sem roteadores de compra/Web ou Partner neste commit. Esta constatação é contexto para a limitação, não prova de comportamento runtime.
- **Dependências cross-feature:** PRD exige domínio compartilhado F02→F03→F04; o contrato F04 define API Partner, mas as rotas não estavam disponíveis neste runtime/commit. Não foi possível avaliar coordenação entre canais.

### F03-CT4 — Aprovação/recusa e tempos do gateway

**Resultado: NÃO VERIFICÁVEL.**

- **Passos realmente feitos:** nenhum ticket foi criado com finais de teste; não foram observados status em até 5 segundos ou após 45 segundos.
- **Resultado observado:** sem timestamps/status de tickets ou alteração de vagas para registrar.
- **Evidência concreta:** falha do app antes de aceitar compras. Nenhum número de cartão foi submetido; portanto não há finais de cartão observados a reportar.
- **Dependência/limite:** comportamento do gateway não foi exercitado. Código/testes estáticos ou unitários não substituem os tempos reais exigidos pelo CT4.

### F03-CT5 — Isolamento de tickets de participante e Partner

**Resultado: NÃO VERIFICÁVEL.**

- **Passos realmente feitos:** não houve login/compra runtime, listagem “Meus ingressos” nem compra/consulta Partner.
- **Resultado observado:** nenhum ticket/código, proprietário ou resultado de tela/API disponível.
- **Evidência concreta:** startup falhou antes de servir HTTP; não foi possível executar os fluxos cross F01/F04.
- **Dependências cross-feature:** F01 identidade/listagem do participante e F04 API Partner. O contrato exige código único e ticket Partner não associado a participante; nada disso foi verificado em runtime.

### F03-CT6 — Preço histórico e receita

**Resultado: NÃO VERIFICÁVEL.**

- **Passos realmente feitos:** não foram criados eventos/tickets, alterado preço ou consultado painel/receita.
- **Resultado observado:** nenhum `priceCents` de ticket ou valor de painel foi observado.
- **Evidência concreta:** app indisponível pelo erro de migration; nenhum dado de compra runtime.
- **Dependências cross-feature:** F02 precisa publicar/alterar preço e F05 precisa mostrar receita. F05/painel não foi exercitado.

### F03-CT7 — Cancelamento de tickets pendente/confirmado e callback tardio

**Resultado: NÃO VERIFICÁVEL.**

- **Passos realmente feitos:** nenhum ticket rápido/lento foi criado; nenhum evento foi cancelado durante pagamento; nenhuma observação até 10 ou 45 segundos foi realizada.
- **Resultado observado:** não há estados antes/depois, callback ou painel pós-cancelamento para registrar.
- **Evidência concreta:** falha no startup impede ticket e cancelamento integrado. Nenhum callback foi aguardado porque não havia operação iniciada.
- **Dependências cross-feature:** F02 cancelamento transacional e F05 painel. A proteção contra callback tardio e idempotência não foi comprovada por runtime.

## Limitações e conclusão

- A indisponibilidade decorreu do erro de migration `42P07 relation "events" already exists` no volume persistente pré-existente usado pelo Compose. Não tentei contornar, renumerar migrations, apagar volume ou editar código porque o pedido limita esta avaliação a evidência e proíbe mudanças no produto. `docker compose down` encerrou containers/rede sem a opção `-v`; o volume não foi solicitado para remoção.
- Há divergência adicional entre o estado da spec F03 (“restante em draft para handoff”) e o PRD/contrato, que exigem cobertura funcional/cross-feature; esta avaliação seguiu os CTs e critérios do PRD, sem ajustar silenciosamente o contrato.
- Todos os critérios permanecem **NÃO VERIFICÁVEIS**, não “aprovados” pelo gate de unidade nem “reprovados” por comportamento de negócio não observado. O bloqueio operacional impede concluir conformidade. Uma nova execução exige resolver a inicialização do schema e disponibilizar as integrações F01/F02/F04/F05 necessárias.
