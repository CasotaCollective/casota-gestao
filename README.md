# Casota · Gestão

App de gestão operacional e financeira da Casota Collective (substitui os Google Sheets de Gestão, Orçamentos, Despesas e Horas).

## Estado

| Parte | Estado |
| --- | --- |
| Regras de domínio (`src/domain`) | Orçamento, horas/banco/fecho mensal, despesas, ativos, duplicados de projeto |
| Testes (`npm test`) | 80 testes, incluindo a base de dados num PostgreSQL embutido (PGlite); reproduzem ao cêntimo 12 versões reais de orçamento e os 46 ativos do cadastro de 2026 |
| Esquema da base (`supabase/migrations`) | Base para a Fase 1 e o MVP (projetos, orçamentos, horas, despesas, ativos, produção, auditoria) |
| Interface (Next.js) | Por fazer: começa quando o repositório e o Supabase estiverem criados |

## Como correr os testes

```
npm install
npm test
```

## Regras que estes testes protegem

- Orçamento: modelo LEGADO (imprevistos sobre custos externos, versões anteriores à v2.11) e TOTAL_PROJETO_V211 (imprevistos sobre Serviços + Direitos, desconto sobre Serviços + Direitos + Imprevistos). Subcontratações e custos diretos são valor direto, sem margem.
- Banco de horas: saldo semanal = horas da semana − 35, só semanas fechadas; sem limite; volta a zero a 1 de janeiro.
- Fecho mensal: extra semanal = total da semana − 35; fim de semana tem suplemento de 10 €/h; acima de 21 h no banco pode-se receber 5 €/h. Estes pagamentos não entram no resumo financeiro.
- Despesas: um adiantamento conta uma só vez; “Suportado por sócio” conta como custo da empresa, vai para os Pagamentos de sócios do ano (não é projeto) e pode ser investimento.
- Ativos: duodécimos no ano de aquisição; depois quota anual completa, limitada pelo acumulado confirmado pelo TOC; amortização confirmada substitui a estimativa.
- Projetos: nomes comparados sem acentos, maiúsculas, espaços ou travessões; iguais bloqueiam, parecidos perguntam.

Ver `docs/DECISOES.md`.

## Aplicar o esquema no Supabase

No painel do Supabase: **SQL Editor → New query**, colar `supabase/migrations/0001_base.sql`, correr; depois o mesmo com `0002_acessos.sql`. Nenhuma palavra-passe precisa de sair do painel.

## App (Next.js)

- `npm run dev` — app em http://localhost:3000 (liga ao Supabase de produção com a chave pública).
- `npm test` — regras de cálculo + base de dados (PostgreSQL embutido).
- Ecrãs: `/entrar` (link por email), `/horas` (semana, banco, toda a equipa), `/despesas` e `/despesas/nova`.

## Pôr online (Cloudflare Workers)

Ligado ao GitHub: cada envio para `main` publica a app.
- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx opennextjs-cloudflare deploy`
- No Supabase (Authentication → URL Configuration): Site URL = endereço da app; Redirect URLs = `https://<endereço>/**`.
- Os emails de entrada precisam de SMTP próprio no Supabase (Authentication → Emails → SMTP Settings).

## Migrações por aplicar à mão
Cada ficheiro novo em `supabase/migrations/` é colado uma vez no SQL Editor do Supabase, por ordem.
