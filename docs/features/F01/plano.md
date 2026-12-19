# F01 — Plano de implementação

1. Integrar configuração de persistência e schema de usuário/sessão com F06; acordar os nomes finais dos campos antes da migração.
2. Implementar normalização/unicidade de e-mail, cadastro de participante, hash de senha e autenticação.
3. Implementar sessão opaca/cookie e operações `getPrincipal`, `requireRole` e `requireEventOwner`.
4. Criar seed idempotente dos dois organizadores e do participante; documentar as credenciais de demonstração no README.
5. Integrar com F02 (owner guard) e F03 (participant principal); executar os itens de contrato e anexar evidências.
6. Tratar achados de avaliação e gerar relatório novo, sem editar relatórios anteriores.

**Dependências:** interfaces de F01/F02 alinhadas em W0; F06 fornece aplicação/persistência.  
**Saída:** serviço e sessão utilizáveis pelos consumidores, seed repetível e contrato F01 aprovado por avaliador independente.
