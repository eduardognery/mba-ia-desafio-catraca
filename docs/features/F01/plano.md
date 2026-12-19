# F01 — Plano de implementação

1. Persistir sessões opacas de sete dias em PostgreSQL, armazenando somente o hash SHA-256 do token.
2. Implementar normalização/unicidade de e-mail, cadastro de participante, hash de senha com `scrypt` e autenticação.
3. Implementar `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` e exportar primitives de principal, papel e propriedade com injeção explícita.
4. Manter a seed idempotente dos dois organizadores e do participante usando credenciais do ambiente.
5. Validar a fronteira de identidade/sessão para consumidores; CT3 cobre login/logout e proteção por sessão, sem implementar/listar tickets (listagem pertence a F03).
6. Executar testes focados e gates; registrar evidências em artefato F01 existente, sem editar relatórios de avaliação anteriores.
7. Tratar achados de avaliação em revisão futura, sem editar relatórios anteriores.

**Dependências:** interfaces de F01/F02 alinhadas em W0; F06 fornece aplicação/persistência.  
**Saída:** serviço e sessão utilizáveis pelos consumidores, seed repetível e contrato F01 aprovado por avaliador independente.
