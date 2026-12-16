# Decisões dos sócios (dezembro de 2026)

| Tema | Decisão |
| --- | --- |
| Plataforma | App web própria: Next.js + PostgreSQL (Supabase, UE, plano Pro). Alojamento sem custo comercial (Cloudflare Workers). |
| Calendário | 2026 fecha nos Excel e é importado como histórico; 4–8 jan 2027 = semana de testes e passagem. |
| Horas extra | Acima de 21 h no banco, cada pessoa decide no fecho mensal: receber 5 €/h ou gozar. Valor configurável. |
| Fim de semana | Conta para o saldo semanal e tem suplemento de 10 €/h. 30 h úteis + 8 h fds = 3 h extra + 8 h fds. |
| Banco de horas | Sem limite, pode ser negativo; volta a zero a 1 de janeiro. |
| Pagamentos de horas | Não entram no resumo financeiro. |
| Opções de orçamento | Uma por defeito; até 4 (A–D), criáveis mesmo depois de revisões; só uma adjudicada. |
| Imprevistos | Cobrados ao cliente (regra v2.11). |
| Subcontratações | Sem margem: valor direto. |
| Pagamentos de sócios | Não é projeto. Domínio anual com nome (PAÇO em 2026). Compras com NIF da Casota; podem ser investimento (ex.: telemóvel) amortizado e marcado como pago por sócio. |
| Derrama 2026 | 1,5%. |
| Colaboradora | Lança despesas; vê despesas de projetos e o espaço de produção de todos os projetos; não vê investimentos, fixas, ordenados, resultado nem IRC. |
| BizDocs | Não se guarda link (muda depois de tratado). Guarda-se “scan enviado: sim/não”; pendentes no topo; atalho configurável. |
| Adiantamentos externos | Nome + IBAN validado; IBAN aparece nos reembolsos. |
| Projetos | Escolhidos por ID em horas, orçamentos e despesas; podem nascer antes do orçamento; deteção de duplicados. |
| Produção | Calendar e Drive ligados, notas livres, anexos, gastos em tempo real. Depois do arranque de janeiro. |
| Manutenção | Pelos sócios com o Claude; custo mínimo (≈ 25 $/mês). |

## Em aberto

- Semana que atravessa o ano (ex.: 28/12–03/01): por agora pertence ao ano da segunda-feira.
- Ativos de 2026: a estimativa usa duodécimos, mas o TOC parece aplicar a quota anual completa no ano de aquisição (ver ativos de 2025). Confirmar com a contabilidade.
- Anexos da produção: armazenamento da app ou pasta do Drive.

## Inconsistências encontradas nos Excel (relatório de migração)

- ORC-2026-0014-LAB-DO-BRINCAR-V01 (rascunho): cabeçalho 2625 € / 72,5 h; linhas guardadas 2105 € / 59,5 h.
- Cópia das horas da Adriana no ficheiro dos sócios: IMPORTRANGE até à linha 500 e em #REF! (ela tem 813 registos).
- Banco de horas com valores diferentes em EXPORT_BANCO e RELATÓRIO FINAL.
- Pagamentos e ofertas de horas registados como horas negativas.

## Ligação ao Supabase (16/12/2026)
- Project URL: https://cnkvoryvyxktowmbtuph.supabase.co (a chave publishable entra nas variáveis de ambiente, nunca a secret/service_role).
- Contas: email @casota.pt de cada pessoa; a conta do Supabase Auth liga-se à ficha da pessoa pelo email (migração 0004).
