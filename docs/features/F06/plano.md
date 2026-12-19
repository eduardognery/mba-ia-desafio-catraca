# F06 — Plano de implementação

1. Iniciar scaffold mínimo/configuração segura junto da primeira wave para permitir integração contínua.
2. Preparar Docker Compose para app e PostgreSQL, healthchecks e persistência reproduzível.
3. Implementar seed repetível, dados de demo e carregamento automático em clone limpo.
4. Disponibilizar comandos de subir/derrubar e gates com limpeza confiável.
5. Construir testes de contrato, integração, concorrência e fluxo de ponta a ponta com F01–F05.
6. Escrever README e `AGENTS.md`; atualizar estado e apontar artefatos/PRs/relatórios.
7. Após merge, rodar fluxo completo em clone limpo contra principal; confirmar que teardown não deixa recursos ativos.

**Dependências:** artefatos e interfaces de todas as features; scaffold/testes mínimos começam cedo, entrega final na W4.  
**Saída:** um comando por ação, seed pronta, gates verdes e mapa completo para avaliador.
