// Leitura do SAF-T (PT) de faturação exportado pelo TOConline. Funciona no browser e nos testes (sem DOM).
import { XMLParser } from 'fast-xml-parser';

export interface SaftLido {
  nif_empresa: string; ano: number; data_saft: string;
  clientes: { id: string; nif: string | null; nome: string; morada: string | null; email: string | null }[];
  faturas: { id: string; tipo: string; atcud: string | null; data: string; cliente_saft: string; cliente_nome: string | null; cliente_nif: string | null;
    descricao: string; base: number; iva: number; total: number; anulada: boolean }[];
  recebimentos: { id: string; recibo: string; data: string; fatura_id: string | null; base: number; total: number; anulado: boolean }[];
}
const lista = <T,>(x: T | T[] | undefined | null): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);
const n = (x: unknown) => Number(x ?? 0);
const t = (x: unknown) => (x == null ? '' : String(x)).trim();
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Os SAF-T dizem «windows-1252», mas há cópias que chegam em UTF-8: tenta UTF-8 estrito e, se falhar, windows-1252. */
export function descodificar(bytes: Uint8Array): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

export function lerSaft(xml: string): SaftLido {
  const p = new XMLParser({ ignoreAttributes: true, removeNSPrefix: true, parseTagValue: false, trimValues: true });
  const doc = p.parse(xml.replace(/^<\?xml[^>]*\?>/, ''));
  const a = doc.AuditFile;
  if (!a?.Header) throw new Error('Este ficheiro não parece um SAF-T.');
  const h = a.Header;
  const clientes = lista(a.MasterFiles?.Customer).map((c: any) => ({
    id: t(c.CustomerID), nif: t(c.CustomerTaxID) || null, nome: t(c.CompanyName),
    morada: [t(c.BillingAddress?.AddressDetail).replace(/\s+/g, ' '), t(c.BillingAddress?.PostalCode), t(c.BillingAddress?.City)].filter(Boolean).join(', ') || null,
    email: t(c.Email) || null,
  }));
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const faturas = lista(a.SourceDocuments?.SalesInvoices?.Invoice).map((f: any) => {
    const tipo = t(f.InvoiceType); const sinal = tipo === 'NC' ? -1 : 1; const cli = porId.get(t(f.CustomerID));
    const linhas = lista(f.Line);
    const descricao = [...new Set(linhas.map((l: any) => t(l.Description) || t(l.ProductDescription)).filter(Boolean).map((d: string) => d.replace(/\s+/g, ' ')))].join(' · ');
    return {
      id: t(f.InvoiceNo), tipo, atcud: t(f.ATCUD) || null, data: t(f.InvoiceDate), cliente_saft: t(f.CustomerID), cliente_nome: cli?.nome ?? null, cliente_nif: cli?.nif ?? null,
      descricao, base: r2(sinal * n(f.DocumentTotals?.NetTotal)), iva: r2(sinal * n(f.DocumentTotals?.TaxPayable)), total: r2(sinal * n(f.DocumentTotals?.GrossTotal)),
      anulada: t(f.DocumentStatus?.InvoiceStatus) === 'A',
    };
  });
  const recebimentos = lista(a.SourceDocuments?.Payments?.Payment).flatMap((pg: any) => lista(pg.Line).map((l: any) => {
    const base = n(l.CreditAmount) - n(l.DebitAmount); const taxa = n(l.Tax?.TaxPercentage) / 100;
    return {
      id: `${t(pg.PaymentRefNo)}#${t(l.LineNumber) || 1}`, recibo: t(pg.PaymentRefNo), data: t(pg.TransactionDate),
      fatura_id: t(lista(l.SourceDocumentID)[0]?.OriginatingON) || null, base: r2(base), total: r2(base * (1 + taxa)), anulado: t(pg.DocumentStatus?.PaymentStatus) === 'A',
    };
  }));
  return { nif_empresa: t(h.TaxRegistrationNumber), ano: n(h.FiscalYear), data_saft: t(h.DateCreated), clientes, faturas, recebimentos };
}
