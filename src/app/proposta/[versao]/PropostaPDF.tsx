'use client';
// Documento PDF da proposta (vetorial, gerado no browser): mesmo aspeto da proposta da Casota.
import { Document, Page, View, Text, Image, StyleSheet, Font } from '@react-pdf/renderer';

Font.registerHyphenationCallback((palavra) => [palavra]);   // sem hifenização automática

export interface DadosProposta {
  cliente: string; data: string; servico: string; descricao: string; valorServicos: string | null;
  grelha: { duracoes: string[]; meios: { nome: string; valores: string[] }[] } | null;
  linhaDireitos: { texto: string; valor: string } | null; condicoes: string[]; empresa: string[]; origem: string; pagina?: string;
}
const AZUL = '#5872C1'; const mm = (x: number) => x * 2.835;
const s = StyleSheet.create({
  page: { paddingTop: mm(15), paddingLeft: mm(15), paddingRight: mm(13), paddingBottom: mm(40), fontFamily: 'Helvetica', fontSize: 8.6, lineHeight: 1.3, color: '#000' },
  cab: { flexDirection: 'row', justifyContent: 'space-between' },
  empresa: { fontSize: 7.4, lineHeight: 1.25, marginTop: mm(2), width: mm(50) },
  b: { fontFamily: 'Helvetica-Bold' },
  titulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: mm(20), fontSize: 12, lineHeight: 1.25, paddingBottom: mm(3.5), borderBottomWidth: 0.6, borderBottomColor: AZUL },
  linha: { flexDirection: 'row', borderBottomWidth: 0.6, borderBottomColor: AZUL },
  c1: { width: mm(36), paddingRight: mm(5) }, c2: { flexGrow: 1, flexBasis: 0, paddingRight: mm(10) }, c3: { width: mm(30), textAlign: 'right' },
  th: { paddingVertical: mm(3), fontFamily: 'Helvetica-Bold' },
  td: { paddingTop: mm(5), paddingBottom: mm(3) },
  g1: { width: mm(36) }, g2: { width: mm(33), fontFamily: 'Helvetica-Bold' }, gv: { flexGrow: 1, flexBasis: 0 },
  iva: { textAlign: 'right', fontSize: 7, marginTop: mm(3) },
  cond: { fontSize: 6.9, lineHeight: 1.3, marginTop: mm(7), paddingBottom: mm(4), borderBottomWidth: 0.6, borderBottomColor: AZUL },
  rodape: { position: 'absolute', left: mm(15), right: mm(13), bottom: mm(12), flexDirection: 'row', alignItems: 'flex-end', fontSize: 7 },
});

export function PropostaPDF({ d }: { d: DadosProposta }) {
  return (
    <Document title={`Orçamento · ${d.cliente}`} author="Casota Collective" language="pt-PT">
      <Page size="A4" style={s.page}>
        <View style={s.cab}>
          <Image src={`${d.origem}/marca-cc.png`} style={{ height: mm(24), width: mm(24) * 471 / 1305 }} />
          <View style={s.empresa}>{d.empresa.map((l, i) => <Text key={i} style={i === 0 ? s.b : undefined}>{l}</Text>)}</View>
        </View>
        <View style={s.titulo}>
          <View><Text>ORÇAMENTO</Text><Text style={s.b}>{d.cliente.toUpperCase()}</Text></View>
          <Text>{d.data}</Text>
        </View>
        <View style={s.linha}>
          <Text style={[s.c1, s.th]}>Serviço</Text><Text style={[s.c2, s.th]}>Descrição</Text><Text style={[s.c3, s.th]}>Valor</Text>
        </View>
        <View style={[s.linha, { alignItems: 'flex-end' }]} wrap>
          <Text style={[s.c1, s.td, { alignSelf: 'flex-start' }]}>{d.servico}</Text>
          <Text style={[s.c2, s.td, { textAlign: 'justify', alignSelf: 'flex-start' }]}>{d.descricao}</Text>
          <Text style={[s.c3, s.td]}>{d.valorServicos ? `${d.valorServicos} *` : ''}</Text>
        </View>
        {d.grelha && (
          <View style={[s.linha, { flexDirection: 'column', paddingBottom: mm(2) }]} wrap={false}>
            <View style={{ flexDirection: 'row', paddingTop: mm(3.5), paddingBottom: mm(2) }}>
              <Text style={s.g1} /><Text style={s.g2} />{d.grelha.duracoes.map((x) => <Text key={x} style={[s.gv, s.b]}>{x}</Text>)}
            </View>
            {d.grelha.meios.map((m) => (
              <View key={m.nome} style={{ flexDirection: 'row', paddingVertical: mm(2.3) }}>
                <Text style={s.g1} /><Text style={s.g2}>{m.nome}</Text>{m.valores.map((v, i) => <Text key={i} style={s.gv}>{v}</Text>)}
              </View>
            ))}
          </View>
        )}
        {d.linhaDireitos && (
          <View style={[s.linha, { paddingTop: mm(12), paddingBottom: mm(3), paddingLeft: mm(36) }]} wrap={false}>
            <Text style={{ flexGrow: 1, flexBasis: 0 }}>{d.linhaDireitos.texto}</Text><Text style={s.c3}>{d.linhaDireitos.valor} *</Text>
          </View>
        )}
        <Text style={s.iva}>* ao valor acresce IVA à taxa legal em vigor.</Text>
        <View style={s.cond} wrap={false}>
          <Text style={s.b}>CONDIÇÕES GERAIS</Text>
          {d.condicoes.map((c, i) => <Text key={i}>{i + 1}. {c}</Text>)}
        </View>
        <View style={s.rodape} fixed>
          <Image src={`${d.origem}/marca-casota.png`} style={{ height: mm(19), width: mm(19) * 1894 / 646 }} />
          <View style={{ flexGrow: 1 }} />
          <Text style={{ marginRight: mm(12) }}>casota.pt</Text><Text style={{ marginRight: mm(12) }}>info@casota.pt</Text>
          <View style={{ width: mm(16) }} />
        </View>
        {d.pagina && <Text fixed style={{ position: 'absolute', right: mm(13), bottom: mm(12), fontSize: 7 }}>{d.pagina}</Text>}
      </Page>
    </Document>
  );
}
