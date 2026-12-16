# Importação final de 2026 (início de janeiro de 2027)

Até ao fim de 2026 a equipa continua a registar **horas e despesas nos Excel/Google Sheets**. No início de janeiro faz-se
uma segunda importação, que **substitui** os dados de 2026 vindos do Excel pela versão atualizada.

## O que fica e o que é substituído
| Dados | Na reimportação |
|---|---|
| Horas com origem `migracao_2026` | substituídas pelas do Excel |
| Pagamentos/acertos do banco e ofertas importados (`criado_por` vazio) | substituídos |
| Pagamentos e ofertas registados na app pelos sócios | ficam |
| Despesas `MIG-…` e `DESP…` | substituídas |
| Despesas de 2026 lançadas na app (`D-2026-…`) | apagadas (2026 fica no Excel) |
| Horas registadas na app com data anterior a 4/1/2027 | apagadas (testes) |
| Orçamentos que vêm do Excel (mesmo ID) | substituídos |
| Orçamentos criados na app | ficam |
| Projetos novos da lista mestra do Excel (`_CASOTA_PROJETOS_GESTAO`) | criados com o mesmo ID |
| Nomes de projeto mudados na app | ficam (o nome antigo é alias e a correspondência continua a funcionar) |
| Ativos do cadastro | substituídos |

Regra: **cada registo num só sítio**. Em dezembro, horas e despesas só no Excel; um orçamento ou está no Excel ou na app.

## Passos
1. Transferir de novo, do Google Sheets (Ficheiro → Transferir → Microsoft Excel), os 5 ficheiros: Registo de Horas, Horas Adriana,
   Despesas Operacional, Orçamentos e Gestão Financeira. Enviar ao Claude.
2. Claude corre `scripts/importacao/atualizar.sh <pasta>`: extrai, gera os 3 SQL e confirma num PostgreSQL de teste que os totais batem com os Excel.
3. Colar no SQL Editor do Supabase, por ordem: `1_horas_2026.sql`, `2_despesas_2026.sql`, `3_orcamentos_ativos_2026.sql`.
   Cada ficheiro termina com uma tabela de contagens; se algum nome não tiver correspondência, não grava nada e diz qual é.
4. A partir daí tudo é registado só na app.
