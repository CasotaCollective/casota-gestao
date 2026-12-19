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
2. Claude corre `scripts/importacao/atualizar.sh <pasta>`: extrai, gera os SQL e confirma num PostgreSQL de teste que os totais batem com os Excel
   (incluindo o resumo do exercício de 2026 comparado com o 00_RESUMO).
3. Importar na app (Faturação) o SAF-T do ano inteiro de 2026.
4. Colar no SQL Editor do Supabase, por ordem: `1_horas_2026.sql`, `2_despesas_2026.sql`, `3_orcamentos_ativos_2026.sql`,
   `4_faturacao_2026.sql`, `5_despesas_fixas_2026.sql`, `6_gestao_2026.sql` (outros proveitos, previstos por projeto e ativos, incluindo os provisórios
   lançados só na gestão).
   Cada ficheiro termina com uma tabela de contagens; se algum nome não tiver correspondência, não grava nada e diz qual é.
5. A partir daí tudo é registado só na app.

## Passagem para a app (21/12/2026)

- A partir de **21/12/2026** horas e despesas registam-se só na app. Na importação final, do Excel só entram:
  horas de dias anteriores a 21/12 (mais as férias e feriados já marcados depois) e despesas registadas no Excel antes de 21/12.
  O `gerar_sql.py` avisa ("ATENÇÃO") das linhas do Excel que ficaram de fora, para se lançarem na app.
- A migração **0023** marca tudo o que é criado ou mexido na app (`editado_na_app`; nas horas, `atualizado_por`; nos orçamentos,
  `orcamento_versao.atualizado_por`). As importações 1–6 nunca apagam nem substituem esses registos: fica a versão da app.
- No fim de cada ficheiro há linhas «ATENÇÃO · …» com possíveis duplicados (dias com horas da app e do Excel; despesas lançadas
  na app com o mesmo valor e data de uma do Excel). Ver uma a uma.
- `tests/passagem.test.ts` simula: importar, mexer na app, voltar a importar, e confirma que nada do que foi feito na app se perde.
