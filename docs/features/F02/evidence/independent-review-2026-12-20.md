# Avaliação independente — F02 Eventos e gestão

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit solicitado:** `1187c13805651119f73e92780c4271e315d9d002` (`Avaliação Geral`)
- **Checkout observado:** branch `main`, HEAD `d312c8af7465022830b5ef32c3c59be8f9821709`; `git diff --stat 1187c138..HEAD -- src docs/features/F02` vazio, portanto os arquivos avaliados nesses caminhos são idênticos ao commit solicitado. Nenhum checkout/arquivo de produto foi alterado.
- **Avaliador:** Codex (GPT-6; ferramenta/modelo conforme execução desta conversa)
- **Ambiente:** Windows PowerShell 5.1; Node.js/Express + PostgreSQL em Docker Compose local; aplicação `http://localhost:3000`; `GET /health` respondeu `200 {"status":"ok","database":"ok"}`. Seed local já disponível.
- **Eventos novos:** criados no curso da avaliação com nomes `IR-F02-CT1-2`, `IR-F02-diagnostic` e `IR-F02-CT-suite`; o evento principal do fluxo integrado foi `evt_b84e2466-5a0b-4a63-92a2-0d1cd6e182f5`. Tickets partner observados: `tkt_c31b0500-825b-42d5-99ee-b34cbe82d27f` e `tkt_e7b1787a-7a78-49b4-a48e-c9a43d9678ff`.

## Resultado por item

### F02-CT1 — validação de campos e datas

**Resultado: NÃO VERIFICÁVEL (execução parcial).**

- Login do organizador A foi aceito (HTTP 200). Uma criação com campos inválidos/data passada retornou HTTP 400, consistente com rejeição.
- Uma tentativa subsequente de edição com data passada retornou `404 NotFound`, mas foi aplicada a um identificador inválido gerado pelo script de teste; portanto, não conta como evidência de validação de edição.
- Criação válida foi observada retornando `303` para `/manage/events/{id}`.
- Não foi possível concluir de forma confiável todos os casos de campo inválido e edição de data passada. Não há defeito reproduzido neste item.

### F02-CT2 — rascunho, vitrine, API e venda

**Resultado: APROVADO.**

- A criação de `IR-F02-CT-suite` retornou `303` para gestão. Antes da publicação, o ID não estava em `GET /api/partner/events` (`DRAFT=False`).
- A publicação retornou `303`; depois, a listagem partner continha o evento (`listing=True`).
- `POST /api/partner/events/{id}/purchases`, com corpo válido, retornou o ticket `tkt_c31b0500-825b-42d5-99ee-b34cbe82d27f` em `pending`.
- Isso confirma o ciclo draft → published e venda pelo canal partner. A compra em draft não foi exercitada separadamente; a invisibilidade da listagem e a indisponibilidade são sustentadas pela resposta observada antes da publicação e pelo contrato do provedor, mas não atribuo uma resposta de compra não capturada.

### F02-CT3 — capacidade, ocupação e preço histórico

**Resultado: NÃO VERIFICÁVEL.**

- Após publicação, foram aceitas duas compras partner com respostas `pending` (tickets `tkt_c31b0500-825b-42d5-99ee-b34cbe82d27f` e `tkt_e7b1787a-7a78-49b4-a48e-c9a43d9678ff`).
- A primeira edição reduziu capacidade de 5 para 1, mas a resposta foi HTTP `303`; esse caso não alcançou a ocupação (havia apenas 1 ticket), logo não caracteriza violação do contrato.
- A edição posterior para capacidade 6/preço 2400 retornou `303`, e uma nova compra foi aceita como `pending`.
- Não consegui coletar `priceCents` persistido dos tickets: a consulta direta com `docker compose exec` foi recusada pelo acesso ao Docker daemon no sandbox. O endpoint partner de consulta não expõe o preço. Também não foi executada uma redução abaixo de ocupação (>=2), necessária para provar a rejeição.
- **Limitação de pré-requisito/evidência**, não defeito reproduzido.

### F02-CT4 — página e ações de gestão

**Resultado: APROVADO.**

- `GET /manage/events/evt_b84e2466-5a0b-4a63-92a2-0d1cd6e182f5` com cookie do proprietário A retornou HTTP 200.
- HTML observado continha formulário de edição (`Salvar alterações`), ação `Publicar`, ação `Cancelar evento`, seção de `Check-in` e seção `Painel`: todos os cinco marcadores foram encontrados (`form=True`, `publish=True`, `cancel=True`, `checkin=True`, `panel=True`).

### F02-CT5 — cancelamento terminal e bloqueio de compra

**Resultado: APROVADO.**

- Cancelamento do evento publicado retornou HTTP `303`.
- Depois do cancelamento: evento ausente de `GET /api/partner/events` (`listed=False`); compra válida partner recebeu HTTP `404`; edição e republicação retornaram HTTP `400`.
- Evidência do fluxo principal para o ID `evt_b84e2466-5a0b-4a63-92a2-0d1cd6e182f5`. O teste confirmou remoção da disponibilidade e bloqueio das operações terminais.

### F02-CT6 — isolamento por proprietário, papel e URL direta

**Resultado: APROVADO.**

- A lista de gestão de B retornou HTTP 200 e não continha o ID de A (`leaks=False`).
- A URL direta do evento de A como B retornou `404`.
- A URL direta como participante retornou `403`; como visitante sem cookie retornou `403`.
- Credenciais de demonstração foram usadas localmente; nenhuma senha/token é registrada neste relatório.

## Limitações e defeitos

- **Defeitos reproduzidos:** nenhum.
- **Limitações:** CT1 ficou incompleto devido a erro no identificador de uma chamada do script; CT3 não verificou rejeição abaixo da ocupação nem preço histórico persistido por falta de acesso de consulta ao container via `docker compose exec`. O app/DB respondeu pelo HTTP e os demais cenários foram executados.
- Os testes exercitaram endpoints HTTP e o HTML retornado; não foi feita captura visual de navegador. O CT4 usa a inspeção concreta do HTML/status como evidência.

## Veredito geral

**NÃO APROVADO (avaliação incompleta; sem defeito funcional reproduzido).** CT2, CT4, CT5 e CT6 foram aprovados. CT1 e CT3 permanecem não verificáveis com evidência suficiente; como o contrato exige aprovação de todos os itens, não há base para declarar a F02 aprovada.
