# F01 — Contrato exercitável

## Pré-requisitos

- Aplicação e PostgreSQL iniciados conforme harness; seed aplicada.
- Credenciais de demonstração disponíveis no ambiente de avaliação; navegador limpo ou cliente HTTP com cookie jar.
- Evidências: saída de comando, status/HTML observado e identificadores sem expor senha/hash.

| Item | Mapeia PRD | Ação/comando | Resultado esperado | Evidência |
|---|---|---|---|---|
| F01-CT1 | F01-AC1; cross F01→F06 | Rodar seed duas vezes via `npm run db:seed` (ou comando final documentado) e autenticar A, B e participante pela interface. | Ambas execuções sem duplicar/falhar; três papéis utilizáveis conforme credenciais do README. | Saídas das duas seeds e captura/registro de login por papel sem exibir segredos. |
| F01-CT2 | F01-AC2; cross F01→F02 | Sem sessão e como participante, tentar abrir a área de organizador e uma URL de gestão. | Não há dados de gestão; resposta é bloqueio/redirect de autenticação/autorização. | URL testada, papel usado, status ou tela apresentada. |
| F01-CT3 | F01-AC3; cross F01→F03 | Registrar novo participante, autenticar, encerrar sessão e tentar consultar tickets próprios/conta privada. | Cadastro e login funcionam; logout encerra sessão; privado exige sessão e lista não contém ticket de outra conta. | Passos/telas e resultado da consulta, com e-mails anonimizados. |

**Aprovação:** todos os itens devem passar; avaliador não pode ser o implementador e registra commit, ferramenta/modelo e evidências em relatório novo.
