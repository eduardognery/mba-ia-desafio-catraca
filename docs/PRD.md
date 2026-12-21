# PRD — Catraca: MVP de venda e operação de ingressos

**Status:** aprovada como baseline para specs, planos e contratos  
**Versão:** 1.4
**Data:** 2026-12-14  
## 1. Objetivo e contexto

Entregar o MVP da Catraca, sistema para pequenos eventos que permite a organizadores criar e operar eventos, participantes comprarem ingressos pela vitrine e parceiros venderem pela API. As capacidades de compra, check-in, cancelamento e painel devem compartilhar regras e estado; uma feature isolada não pode violar as regras ao integrar-se às demais.

## 2. Usuários e papéis

- **Visitante:** consulta a vitrine pública; não entra na área do organizador.
- **Participante:** cria conta, autentica, compra ingressos pela vitrine e consulta os próprios ingressos.
- **Organizador:** conta criada pela seed; cria e opera somente seus eventos.
- **Parceiro:** sistema externo autenticado por `X-Api-Key`, lista eventos publicáveis, compra ingressos e consulta tickets.

## 3. Decisões de produto e limites

As regras normativas R01–R13 são preservadas e detalhadas nos critérios deste documento. Estados de ticket da API: `pending`, `confirmed`, `declined`, `cancelled`, `refunded`; check-in é o booleano `checkedIn`, separado do status.

### 3.1 Premissas técnicas adotadas

- Node.js/TypeScript, Express e PostgreSQL via `pg`/SQL, executados localmente com Docker Compose; páginas HTML são renderizadas no servidor.
- Eventos são criados e exibidos em `America/Sao_Paulo`; persistir o instante absoluto e serializar `startsAt` em ISO-8601 com o offset local correspondente.
- Compras de todos os canais usam o mesmo domínio de tickets e a reserva serializada por evento em transação PostgreSQL.
- Gateway simulado como padrão. A resposta é assíncrona; o aceite da compra não aguarda o gateway.
- Identificadores são strings opacas (`evt_…`, `tkt_…`); código de ingresso é único e distinto do ID.
- Comandos públicos: `docker compose up -d --wait`, `docker compose down` e `npm run gates`.

Estas premissas refletem as decisões técnicas adotadas para este projeto, incluindo Express + `pg` aprovados para o harness e produto.

## 4. Features, contratos providos e consumidos

`Provides` é a interface/regra de domínio publicada para consumidores; `Consumes` explicita as dependências contratuais.

| ID | Feature | Provides | Consumes | Regras principais |
|---|---|---|---|---|
| F01 | Identidade e acesso | Cadastro/login/logout de participante; sessão e identidade autenticada; papéis; seed idempotente de dois organizadores e participante; verificação de propriedade/autorização reutilizável | Persistência e configuração da aplicação; nenhuma feature de negócio | R09, R13 |
| F02 | Eventos e gestão | CRUD de evento enquanto permitido; publicação/cancelamento; vitrine; página de gestão por URL; validação de campos/data; consulta de evento e autorização do organizador | F01: identidade, papel e proprietário autenticado; persistência | R01–R04, R11, R13 |
| F03 | Ingressos, capacidade e gateway | Serviço de compra compartilhado; reserva atômica; preço congelado no ticket; código único; estados e transições de gateway; listagem do participante; consulta de ocupação/disponibilidade; mutações cooperam com transação de evento | F01: participante autenticado para vendas na vitrine; F02: evento publicável, preço e capacidade; PostgreSQL | R03, R05–R09, R11 |
| F04 | API de parceiros | Rotas contratuais `GET /api/partner/events`, `POST /api/partner/events/{eventId}/purchases`, `GET /api/partner/tickets/{ticketId}`; autenticação de chave; mapeamento de erros/status HTTP | F02: eventos vendáveis; F03: compra/ocupação/ticket compartilhados; segredo de parceiro configurado | R02, R05–R08, R11; contrato API |
| F05 | Check-in e painel | Check-in com mensagens/prioridade fixas; painel com métricas e receita | F01: organizador autenticado/proprietário; F02: estado do evento; F03: tickets, estados, origem, preço pago e check-in | R04, R05, R10–R12 |
| F06 | Harness e entrega | Comandos de subir/derrubar/gates; seed e verificações de integração; README, `AGENTS.md`, mapa de artefatos, PRD, arquivo de estado e referências dos PRs | Artefatos e interfaces de F01–F05; runtime Node LTS, Docker e Git | Requisitos de harness, avaliação, estado e entrega |

### 4.1 Contrato mínimo da API de parceiros

O contrato abaixo é fixo e será exercitado por HTTP/curl.

1. Todas as três rotas exigem `X-Api-Key`; ausente/inválida: `401 {"error":"unauthorized"}`.
2. `GET /api/partner/events` retorna somente eventos publicados e não cancelados, contendo `id`, `name`, `startsAt`, `priceCents` e `availableSeats`.
3. `POST /api/partner/events/{eventId}/purchases` recebe `{buyerEmail, cardNumber}`; validação do corpo vem antes da disponibilidade do evento e da capacidade: corpo inválido `422 invalid_request`; evento ausente/rascunho/cancelado `404 event_not_available`; sem vaga `409 sold_out`; sucesso `202` com `{ticketId, code, status: "pending"}`.
4. `GET /api/partner/tickets/{ticketId}` retorna `{ticketId, code, eventId, status, checkedIn}`; ticket inexistente: `404 ticket_not_found`.
5. Tickets vendidos pela API contam na capacidade, painel, check-in e cancelamento como os vendidos pela vitrine.

### 4.2 Protocolo transacional entre eventos e tickets

- F02 inicia uma transação com um `PoolClient` de `pg` e bloqueia a linha do evento (`SELECT ... FOR UPDATE`) antes de alterar capacidade ou cancelar.
- F03 expõe `countOccupied(eventId, client)` e `cancelForEvent(eventId, client)` para usar esse mesmo cliente/transação. F02 não consulta nem altera a tabela de tickets diretamente.
- `cancelForEvent` altera `confirmed` para `refunded` e `pending` para `cancelled` dentro da transação que marca o evento cancelado.
- A reserva de F03 abre sua própria transação, bloqueia a mesma linha de evento, valida estado/capacidade/preço, conta tickets ocupantes e insere o ticket pendente antes de confirmar.
- A ordem de lock é sempre evento → tickets. O chamador é dono do `BEGIN`/`COMMIT`/`ROLLBACK` quando fornece o cliente; os métodos cooperantes não abrem, confirmam nem encerram essa transação.

## 5. Grafo de dependências e critérios cross-feature

As dependências são de integração/contrato. A Wave 1 desenvolve F01 e F02 em paralelo, em branches separadas, somente após publicar interfaces comuns acordadas (identidade/papéis/propriedade e evento/gestão). A Wave 3 também desenvolve F04 e F05 em paralelo, em branches separadas, sobre F02/F03 integradas. Em cada par, as implementações podem começar e terminar em momentos diferentes; conformidade exige sobreposição temporal dos intervalos de commits, não igualdade de início/fim nem uma ordem específica de commits entre as branches. Uma dependência não autoriza duplicar domínio ou contornar o contrato do provedor.

```mermaid
flowchart LR
  F01["F01 Identidade e acesso"] --> F02["F02 Eventos e gestão"]
  F01 --> F03["F03 Ingressos, capacidade e gateway"]
  F02 --> F03
  F02 --> F04["F04 API de parceiros"]
  F03 --> F04
  F02 --> F05["F05 Check-in e painel"]
  F03 --> F05
  F01 --> F06["F06 Harness e entrega"]
  F02 --> F06
  F03 --> F06
  F04 --> F06
  F05 --> F06
```

| Aresta | Interface consumida | Critério de aceite cross-feature |
|---|---|---|
| F01 → F02 | Sessão autenticada, papel organizador e identidade do proprietário | Organizador A cria E1 e o opera; organizador B não vê dados de E1 pela lista nem URL direta; participante e visitante também não acessam a gestão (R13). |
| F01 → F03 | Identidade do participante para vincular a compra de vitrine | Participante autenticado compra pela vitrine; “Meus ingressos” mostra os tickets desse participante e não os de outra conta; compra da API permanece sem vínculo de participante (R09). |
| F02 → F03 | Estado, capacidade e preço atuais de evento | Rascunho/cancelado não aceita compra; evento publicado aceita; alteração de preço afeta ticket novo sem alterar preço pago pelo anterior; capacidade menor que ocupação é rejeitada (R02, R03, R05). |
| F02 → F04 | Consulta de eventos publicáveis e estado do evento | Evento publicado aparece na API com preço/disponibilidade corretos; evento cancelado some e compra posterior recebe `404 event_not_available` (R02, R11). |
| F03 → F04 | Serviço compartilhado de compra, capacidade e ticket | Compra API retorna `202 pending`, ocupa vaga e pode ser consultada pela rota de tickets; gateways rápidos/lentos atualizam o mesmo ticket; a venda simultânea da API nunca excede capacidade (R05–R08). |
| F02 → F05 | Evento e estado de cancelamento associado à página de gestão | Organizador autorizado abre a página do evento; check-in respeita evento cancelado; painel mostra vagas zero e status de estorno após cancelar (R04, R10–R12). |
| F03 → F05 | Tickets de qualquer canal, estados, preço pago e check-in | Tickets de vitrine e API aparecem no mesmo cálculo do painel; código de ticket API pode passar pelo check-in; receita usa preço pago e exclui `refunded`; contagens correspondem ao estado dos tickets (R05, R09–R12). |
| F01 → F06 | Papéis e credenciais idempotentes da seed | Clone limpo + comando documentado sobe com organizadores A/B e participante autenticáveis; seed pode ser aplicada novamente sem falhar. |
| F02 → F06 | Ciclo de vida e telas/URLs reais de evento | Fluxo de clone limpo verifica criação, publicação, vitrine, cancelamento e URL de gestão sem configuração manual adicional (R01–R04, R11, R13). |
| F03 → F06 | Domínio de ticket, gateway, estados e reserva | Gate executa compra rápida/lenta, cancelamento antes de callback tardio, ausência de oversell e estado final esperado em clone limpo (R05–R09, R11). |
| F04 → F06 | Endpoints e chave de parceiro | Gate de contrato valida sucesso e todos os erros/status/corpos da API; README disponibiliza URL e chave para o avaliador. |
| F05 → F06 | Regras observáveis de check-in e painel | Gate compara métricas, mensagens exatas e receita com tickets de ambos os canais antes e depois de check-in/cancelamento (R10, R12). |

## 6. Waves de implementação

Contratos da wave paralela precisam ser acordados/congelados antes de implementar.

| Wave | Features | Condição de saída |
|---|---|---|
| W0 — Acordo de contratos | F01/F02 publicam contratos de identidade, propriedade e evento para os demais consumidores | Interfaces e critérios cross-feature aprovados; sem implementação de domínio divergente. |
| W1 — Fundacional paralela | F01 + F02, branches separadas e simultâneas | Avaliação independente por contrato; integração via PRs e resolução de incompatibilidades. |
| W2 — Compra e persistência | F03 | Compra unitária e reserva atômica integradas; gates para estados e concorrência. |
| W3 — Canais e operação em paralelo | F04 + F05, branches separadas e simultâneas sobre F02/F03 | Contrato API validado; check-in/painel consistente para tickets dos dois canais; PRs integrados. |
| W4 — Integração e entrega | F06 e regressão ponta a ponta | Fluxo avaliador completo em clone limpo contra `main`; harness, README, estado e evidências entregues. |

**Baseline aprovado:** duas waves paralelas (W1: F01+F02 e W3: F04+F05), contratos compartilhados antes de W1, e F06 como integração final embora uma base mínima de harness seja criada no início. Os contratos das features devem seguir este grafo e estas waves; mudanças posteriores devem ser registradas como revisão do PRD.

Para demonstrar paralelismo em cada par, use o intervalo do primeiro ao último commit de cada PR: os intervalos devem se sobrepor. Equivalentemente, o primeiro commit de cada PR deve anteceder o último commit do outro PR. Não importa qual branch recebeu o primeiro commit antes, nem qual recebeu o último commit depois; essa ordem parcial é compatível com trabalho concorrente. Intervalos disjuntos, que caracterizam execução inteiramente sequencial, não atendem à wave paralela.

## 7. Critérios de aceite por feature

### F01 — Identidade e acesso

- **F01-AC1 (R13):** seed cria organizador A, organizador B e participante com credenciais documentadas; pode executar novamente sem erro.
- **F01-AC2 (R13):** organizador só recebe identidade de contexto da própria conta; identidade não autenticada e papel participante não obtêm sessão de organizador.
- **F01-AC3 (R09):** após cadastro/login do participante, sessão persiste o suficiente para comprar e consultar apenas os próprios tickets da vitrine.

### F02 — Eventos e gestão

- **F02-AC1 (R01):** criar e editar evento aceita nome, início futuro, local, lotação inteira ≥1 e preço >0; rejeita início passado, tanto criação como edição.
- **F02-AC2 (R02):** todo evento nasce rascunho; rascunho não aparece na vitrine nem API e não aceita compra; publicar muda a disponibilidade pública sem alterar proprietário.
- **F02-AC3 (R03):** atualização de capacidade menor que ocupação é rejeitada; capacidade igual/maior é aceita; mudança de preço não reescreve compras existentes.
- **F02-AC4 (R04):** evento tem URL própria de gestão com edição, publicação, cancelamento, check-in e painel para o organizador proprietário.
- **F02-AC5 (R11):** cancelamento de evento publicado é irreversível; remove de vitrine/API, bloqueia novas compras e edição/republicação.
- **F02-AC6 (R13):** lista e URL direta verificam autorização no servidor; organizador B, participante e visitante não recebem dados de evento de A.

### F03 — Ingressos, capacidade e gateway

- **F03-AC1 (R05, R06):** compra de um ticket cria `pending` e reserva imediatamente uma vaga; resposta ao comprador não espera gateway.
- **F03-AC2 (R07):** não aceitar reserva quando ocupação atinge capacidade; compra simultânea de 30 tentativas em capacidade 5 resulta exatamente em cinco `202` e 25 `409`, repetida em pelo menos dois eventos novos.
- **F03-AC3 (R07):** reserva de vitrine e API compartilha o mesmo caminho transacional; ocupação nunca supera lotação, também em rajadas repetidas. Cada tentativa aceita corresponde a um ticket pendente/confirmado persistido.
- **F03-AC4 (R08):** gateway simulado aprova/recusa conforme final e atraso do cartão; recusa libera vaga e aprovação confirma ticket.
- **F03-AC5 (R09):** cada ticket recebe código único; participante vê evento, status e código em “Meus ingressos”. Ticket de parceiro não é vinculado a conta participante.
- **F03-AC6 (R03, R12):** ticket conserva preço em centavos da compra; receita de confirmados usa esse valor e nunca conta estornados.
- **F03-AC7 (R11):** callback após cancelamento não muda `cancelled`/`refunded`; transição de cancelamento cobre tickets pendentes e confirmados em até 10 segundos.

### F04 — API de parceiros

- **F04-AC1 (API-01):** nas três rotas, chave ausente/inválida produz exatamente HTTP 401 e `{"error":"unauthorized"}`.
- **F04-AC2 (R02, API-02):** listagem contém somente eventos publicados/não cancelados e retorna campos/tipos previstos; `availableSeats` segue R05.
- **F04-AC3 (R06, API-03):** compra válida retorna HTTP 202 com `ticketId`, `code` e `status: "pending"` sem aguardar gateway.
- **F04-AC4 (API-03):** validar ordem e resposta: corpo inválido→422 `invalid_request`; evento ausente/rascunho/cancelado→404 `event_not_available`; sem vaga→409 `sold_out`.
- **F04-AC5 (API-04):** consulta de qualquer ticket retorna campos previstos; ticket inexistente→404 `ticket_not_found`.
- **F04-AC6 (R05–R08, R11):** compra pela API ocupa a mesma capacidade e seus estados de gateway/estorno são os mesmos do domínio compartilhado.

### F05 — Check-in e painel

- **F05-AC1 (R10):** check-in verifica na ordem fixada: código inexistente/de outro evento; evento cancelado; ticket não confirmado; já utilizado; entrada liberada. Cada caso produz a mensagem literal do brief.
- **F05-AC2 (R12):** painel conta confirmados (incluindo utilizados), pendentes, check-ins confirmados, vagas disponíveis, receita de tickets confirmados pelo preço da compra e estornados.
- **F05-AC3 (R12):** painel agrega tickets de vitrine e API; os números reconciliam com tickets/status registrados, inclusive depois de check-in, recusa e cancelamento.
- **F05-AC4 (R04, R13):** painel e check-in ficam na página de gestão e só são acessíveis pelo organizador dono do evento.

### F06 — Harness e entrega

- **F06-AC1:** em clone limpo, um comando inicia app e PostgreSQL, aplica seed e deixa produto acessível; outro encerra o que iniciou sem processos/containers residuais.
- **F06-AC2:** `npm run gates` inclui gates automatizados e de integração; conclui com sucesso na `main` após o merge final.
- **F06-AC3:** PRD, specs, planos, contratos, relatórios independentes, estado e `AGENTS.md` estão mapeados no README.
- **F06-AC4:** cada feature possui avaliador separado do implementador e relatório novo com data, commit, ferramenta/modelo, resultado por item e evidência; relatórios não são alterados após commit.
- **F06-AC5:** arquivo de estado reflete todas as features e caminhos existentes dos relatórios mais recentes.
- **F06-AC6:** W1 (F01+F02) e W3 (F04+F05) têm features em branches separadas com intervalos de commits sobrepostos, PRs mergeados/visíveis e histórico temporal que demonstra essa sobreposição; a ordem relativa dos primeiros ou últimos commits não é relevante.
- **F06-AC7:** README documenta pré-requisitos, comandos, URLs, credenciais/chave, mapa de artefatos, links de PR e decisões técnicas.

## 8. Fora de escopo

- Gateway de pagamento real, captura/autorização financeira real, reembolso financeiro real, e-mail ou notificações.
- Venda de mais de um ingresso por compra, carrinho, lotes de preço, cupons ou transferência de titularidade.
- Cadastro público de organizador, gestão de múltiplas organizações/usuários por evento e permissões customizadas.
- Aplicativos nativos, implantação/alta disponibilidade em cloud, domínio público, observabilidade empresarial e integração com provedores externos além do gateway simulado.
- Recursos além dos critérios de produto e do contrato da API definidos neste PRD, ou que contrariem seus critérios.

## 9. Cobertura das regras R01–R13

| Regra | Critério(s) que a cobre(m) |
|---|---|
| R01 | F02-AC1 |
| R02 | F02-AC2, F04-AC2 |
| R03 | F02-AC3, F03-AC6 |
| R04 | F02-AC4, F05-AC4 |
| R05 | F03-AC1, F04-AC2, F05-AC2 |
| R06 | F03-AC1, F04-AC3 |
| R07 | F03-AC2, F03-AC3 |
| R08 | F03-AC4, F04-AC6 |
| R09 | F01-AC3, F03-AC5 |
| R10 | F05-AC1 |
| R11 | F02-AC5, F03-AC7, F04-AC6 |
| R12 | F03-AC6, F05-AC2, F05-AC3 |
| R13 | F01-AC2, F02-AC6, F05-AC4 |
