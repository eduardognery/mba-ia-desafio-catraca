# F05 — Plano de implementação

1. Fixar interface de leitura de evento/ticket com F02/F03 e mensagens literais do check-in.
2. Implementar validação ordenada de código/evento/status e autorização de proprietário.
3. Implementar transição atômica de `checkedIn` e tratamento de repetição.
4. Implementar agregações de painel a partir do serviço/dados únicos de F03, sem somar `refunded` como receita.
5. Integrar painel e formulário/mensagem na página de gestão de F02.
6. Executar contrato com tickets de ambos os canais e estados; corrigir e solicitar avaliação independente.

**Dependências:** F01/F02/F03.  
**Saída:** check-in e painel refletem estado canônico e protegem dados por propriedade.
