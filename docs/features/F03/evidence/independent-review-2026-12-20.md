# Avaliação independente F03 — 2026-12-20

## Identificação

- Commit avaliado: `044be48eb95653a346078d79e53269b36fbbfc1b`
- Branch: `main`
- Avaliador: Codex (avaliador independente nesta sessão)
- Ferramenta/modelo: Codex, GPT-6
- Ambiente: Windows PowerShell 5.1; Docker Compose local; aplicação em `http://localhost:3000`; PostgreSQL do Compose.
- Alterações de produto: nenhuma. Não foi feito commit.

## Resultado executivo

**Veredito geral: NÃO VERIFICÁVEL.** O stack local iniciou e o healthcheck confirmou aplicação e banco, mas a execução ponta a ponta dos cenários não foi concluída. Não há base de evidência para aprovar ou reprovar os critérios comportamentais F03-CT1 a F03-CT7. Inspeção de código não foi usada como substituto de evidência de runtime.

## Evidências e resultados por CT

### F03-CT1 — NÃO VERIFICÁVEL

- Executei `docker compose up -d --wait`; os containers `catraca-app-1` e `catraca-db-1` ficaram saudáveis.
- `GET /health` respondeu `HTTP 200` com `{"status":"ok","database":"ok"}`.
- Criei um evento de ensaio via sessão do organizador A; resposta observada: `303`, `Location: /manage/events/evt_f90f775d-66c3-457e-9b56-322ebd0bf497`.
- Tentei uma compra Partner nesse evento ainda não publicado. A resposta foi `500 internal_error`; a chamada não prova reserva `pending`, ocupação imediata nem precedência sobre gateway. Não houve evidência válida de compra Web.

### F03-CT2 — NÃO VERIFICÁVEL

- Não completei duas rajadas novas de 30 compras em eventos novos com capacidade 5.
- Portanto não há vetores de 30 status HTTP, cinco IDs aceitos por rodada ou reconciliação de ocupação por rodada. Nenhum resultado é inferido a partir de código ou dados preexistentes no banco.

### F03-CT3 — NÃO VERIFICÁVEL

- Não executei rajadas intercaladas Web/Partner com capacidade pequena, nem reconciliei cada aceite com ticket persistido.
- A listagem Partner respondeu `200`, mas contém dados que já estavam no banco e não constitui teste de coordenação dos canais. Não usei esses dados como evidência dos critérios F03.

### F03-CT4 — NÃO VERIFICÁVEL

- Não obtive compra válida para os finais `0001`, `0002`, `0003`, `0004` ou um final adicional; logo não observei estados e latências de gateway.
- Não aguardei 45 segundos após uma compra válida. Não afirmo aprovação, recusa, liberação de vaga nem tempos observados.
- Nenhum número completo de cartão foi registrado neste relatório.

### F03-CT5 — NÃO VERIFICÁVEL

- Não concluí compras Web/Partner válidas e não comparei `/my/tickets` com uma consulta Partner usando IDs/códigos novos.
- Assim, unicidade de código, dados exibidos ao participante e isolamento do ticket Partner não foram demonstrados em runtime.

### F03-CT6 — NÃO VERIFICÁVEL

- Não executei compras antes/depois de alteração de preço, confirmação de tickets e reconciliação de receita com o painel.
- A dependência F05 é necessária para comprovar o painel; sem cenário controlado, preço histórico e exclusão de estornados permanecem sem verificação comportamental.

### F03-CT7 — NÃO VERIFICÁVEL

- Não formei o par exigido de ticket lento pendente e ticket confirmado, nem cancelei evento nesse cenário.
- Não houve observação em até 10 segundos nem espera de 45 segundos após callback potencialmente tardio. Não há linha temporal de `cancelled`/`refunded` que permita concluir sobre idempotência ou callback tardio.

## Limitações e dependências

- A permissão elevada permitiu iniciar o Docker Compose e confirmou healthcheck, mas as chamadas iniciais de ensaio não produziram uma compra válida: o evento criado estava em rascunho e a tentativa Partner retornou `500 internal_error`. A tentativa de publicação não forneceu evidência HTTP utilizável. Não prossegui com cenários novos e controlados suficientes para os sete CTs.
- Os critérios cross-feature dependem de F01 (sessões/identidade do participante), F02 (evento publicado, preço/capacidade e cancelamento), F04 (API Partner) e F05 (painel/receita). A presença de endpoints ou implementação no checkout não demonstra conformidade integrada.
- O contrato exige concorrência repetida em eventos novos, resultados/timestamps e observações pós-espera. Esses dados não foram coletados; todos os CTs ficam **NÃO VERIFICÁVEL**, não APROVADO.
- O ambiente permaneceu ligado após o teste para evitar encerrar serviços que podem ter sido iniciados antes da avaliação; nenhum dado preexistente foi usado como evidência.

