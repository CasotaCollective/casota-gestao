'use client';
// PDFs de produção (gerados no browser, vetoriais), com o aspeto dos documentos da Casota: call sheet, shotlist e casting.
import { Document, Page, View, Text, Image, Link, StyleSheet, Font } from '@react-pdf/renderer';
import type { Style } from '@react-pdf/types';

Font.registerHyphenationCallback((p) => [p]);
const AZUL = '#5872C1'; const mm = (x: number) => x * 2.835;
const s = StyleSheet.create({
  page: { padding: mm(14), paddingBottom: mm(28), fontFamily: 'Helvetica', fontSize: 9, lineHeight: 1.3, color: '#111' },
  b: { fontFamily: 'Helvetica-Bold' },
  titulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: mm(10), paddingBottom: mm(3), borderBottomWidth: 0.8, borderBottomColor: AZUL },
  grande: { fontFamily: 'Helvetica-Bold', fontSize: 22, color: AZUL, letterSpacing: 0.5, lineHeight: 1.15, flexGrow: 1, flexShrink: 1, paddingRight: mm(4) },
  sec: { fontFamily: 'Helvetica-Bold', fontSize: 13, color: AZUL, marginTop: mm(8), marginBottom: mm(2), letterSpacing: 0.4 },
  th: { backgroundColor: AZUL, color: '#fff', fontFamily: 'Helvetica-Bold', padding: mm(1.8), textAlign: 'center' },
  td: { padding: mm(1.8), borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: '#999', textAlign: 'center' },
  tabela: { borderLeftWidth: 0.5, borderTopWidth: 0.5, borderColor: '#999' },
  lk: { color: '#111', textDecoration: 'underline' },
  rodape: { position: 'absolute', left: mm(14), right: mm(14), bottom: mm(10), flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderTopWidth: 0.6, borderTopColor: AZUL, paddingTop: mm(3), fontSize: 8 },
});
const Logo = ({ origem, h = 11 }: { origem: string; h?: number }) => <Image src={`${origem}/marca-casota.png`} style={{ height: mm(h), width: mm(h) * 1894 / 646 }} />;
const Rodape = ({ origem }: { origem: string }) => (
  <View style={s.rodape} fixed>
    <Logo origem={origem} h={10} />
    <View style={{ flexDirection: 'row', gap: mm(6) }}><Link src="https://www.instagram.com/casotacollective" style={{ color: AZUL }}>@casotacollective</Link><Link src="https://casota.pt" style={{ color: AZUL }}>casota.pt</Link></View>
    <Text style={{ width: mm(20), textAlign: 'right' }} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
  </View>
);
const Celula = ({ w, children, style }: { w: number | string; children?: React.ReactNode; style?: Style }) => <View style={[s.td, { width: w as number }, style ?? {}]}>{typeof children === 'string' || typeof children === 'number' ? <Text>{children}</Text> : children}</View>;

// ---------- call sheet ----------
export type Local = { nome: string; tipo: string; regiao: string | null; morada: string | null; mapa_url: string | null; farmacia_url: string | null; hospital_url: string | null };
export type DadosCallsheet = {
  origem: string; projeto: string; periodo: string; locais: Local[]; equipa: { nome: string; funcao: string | null; telefone: string | null }[];
  dias: { data: string; titulo: string | null; objetivo: string | null; cenas: string[]; locais: string[]; horario: string | null; wrap: string | null; scripts: string | null; notas: string | null; linhas: { horas: string; tarefa: string; equipa: string | null }[] }[];
};
const tamanho = (t: string) => ({ fontSize: t.length > 26 ? 15 : t.length > 16 ? 18 : 22 });
const LinkOuTexto = ({ url, t }: { url: string | null; t: string }) => (url ? <Link src={url} style={s.lk}>{t}</Link> : <Text>{t}</Text>);

export function CallsheetPDF({ d }: { d: DadosCallsheet }) {
  const rodagem = d.locais.filter((l) => l.tipo !== 'encontro');
  const encontro = d.locais.filter((l) => l.tipo === 'encontro');
  const Titulo = ({ dir }: { dir: string }) => (
    <View style={s.titulo}><Text style={[s.grande, tamanho(d.projeto)]}>CALL SHEET_{d.projeto.toUpperCase()}</Text><Text style={{ fontSize: 11, flexShrink: 0 }}>{dir}</Text></View>
  );
  return (
    <Document title={`Call sheet · ${d.projeto}`} author="Casota Collective" language="pt-PT">
      <Page size="A4" style={s.page}>
        <Logo origem={d.origem} />
        <Titulo dir={d.periodo} />
        {d.locais.length > 0 && <>
          <Text style={s.sec}>INFOS</Text>
          <View style={s.tabela}>
            <View style={{ flexDirection: 'row' }}>{['Locations', 'Farmácias', 'Hospitais'].map((t) => <View key={t} style={[s.td, s.th, { width: '33.33%' }]}><Text>{t}</Text></View>)}</View>
            {rodagem.map((l, i) => (
              <View key={i} style={{ flexDirection: 'row' }} wrap={false}>
                <Celula w="33.33%"><LinkOuTexto url={l.mapa_url} t={l.nome} /></Celula>
                <Celula w="33.33%">{l.farmacia_url ? <LinkOuTexto url={l.farmacia_url} t={l.regiao ?? l.nome} /> : <Text>—</Text>}</Celula>
                <Celula w="33.34%">{l.hospital_url ? <LinkOuTexto url={l.hospital_url} t={l.regiao ?? l.nome} /> : <Text>—</Text>}</Celula>
              </View>
            ))}
            {encontro.map((l, i) => <View key={`e${i}`} style={{ flexDirection: 'row' }}><Celula w="100%"><LinkOuTexto url={l.mapa_url} t={`Ponto de encontro – ${l.nome}`} /></Celula></View>)}
          </View>
        </>}
        {d.equipa.length > 0 && <>
          <Text style={s.sec}>CREW</Text>
          <View style={s.tabela}>
            <View style={{ flexDirection: 'row' }}>{['Nome', 'Função', 'Contacto'].map((t) => <View key={t} style={[s.td, s.th, { width: '33.33%' }]}><Text>{t}</Text></View>)}</View>
            {d.equipa.map((p, i) => <View key={i} style={{ flexDirection: 'row' }} wrap={false}><Celula w="33.33%">{p.nome}</Celula><Celula w="33.33%">{p.funcao ?? ''}</Celula><Celula w="33.34%">{p.telefone ? <Link src={`tel:${p.telefone.replace(/\s/g, '')}`} style={{ color: '#111' }}>{p.telefone}</Link> : ''}</Celula></View>)}
          </View>
        </>}
        <Rodape origem={d.origem} />
      </Page>
      {d.dias.map((dia, k) => (
        <Page key={k} size="A4" style={s.page}>
          <Logo origem={d.origem} />
          <Titulo dir={dia.data} />
          {dia.titulo && <Text style={[s.b, { textAlign: 'center', fontSize: 13, marginTop: mm(4) }]}>{dia.titulo.toUpperCase()}</Text>}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: mm(4) }}>
            <View style={{ flexGrow: 1, flexBasis: 0 }}>
              <Text style={[s.b, { fontSize: 13, marginBottom: mm(1.5) }]}>RESUMO</Text>
              {dia.objetivo && <Text><Text style={s.b}>Objetivo do dia: </Text>{dia.objetivo}</Text>}
              {dia.cenas.map((c, i) => { const [cod, ...r] = c.split(':'); return <Text key={i}>{r.length ? <><Text style={s.b}>{cod}:</Text>{r.join(':')}</> : c}</Text>; })}
              {dia.locais.map((l, i) => <Text key={`l${i}`}><Text style={s.b}>{dia.locais.length > 1 ? `Local ${i + 1}: ` : 'Local: '}</Text>{l}</Text>)}
              {dia.horario && <Text><Text style={s.b}>Horário previsto de rodagem: </Text>{dia.horario}</Text>}
              {dia.wrap && <Text><Text style={s.b}>Wrap previsto: </Text>{dia.wrap}</Text>}
            </View>
            {dia.scripts && <Link src={dia.scripts} style={{ alignSelf: 'center', backgroundColor: '#eceef6', color: AZUL, fontFamily: 'Helvetica-Bold', fontSize: 12, paddingVertical: mm(2), paddingHorizontal: mm(10), borderRadius: 4, textDecoration: 'none' }}>SCRIPTS</Link>}
          </View>
          {dia.linhas.length > 0 && <>
            <Text style={s.sec}>HORÁRIOS</Text>
            <View style={s.tabela}>
              <View style={{ flexDirection: 'row' }} fixed><View style={[s.td, s.th, { width: '20%' }]}><Text>HORAS</Text></View><View style={[s.td, s.th, { width: '55%' }]}><Text>TAREFA</Text></View><View style={[s.td, s.th, { width: '25%' }]}><Text>EQUIPA</Text></View></View>
              {dia.linhas.map((l, i) => <View key={i} style={{ flexDirection: 'row' }} wrap={false}><Celula w="20%">{l.horas}</Celula><Celula w="55%">{l.tarefa}</Celula><Celula w="25%" style={{ fontSize: 8 }}>{l.equipa ?? ''}</Celula></View>)}
            </View>
          </>}
          {dia.notas && <><Text style={s.sec}>NOTAS</Text><Text>{dia.notas}</Text></>}
          <Rodape origem={d.origem} />
        </Page>
      ))}
    </Document>
  );
}

// ---------- shotlist ----------
export type DadosShotlist = { origem: string; projeto: string; cabecalho: [string, string][]; cenas: { nome: string; shots: { numero: number | null; int_ext: string | null; local: string | null; altura_dia: string | null; tipo_plano: string | null; angulo: string | null; movimento: string | null; audio: string | null; personagens: string | null; descricao: string | null; notas: string | null; imagem: string | null }[] }[] };
const COLS: [string, number][] = [['Shot', 4], ['INT/EXT', 6], ['Local', 9], ['Altura', 7], ['Plano', 9], ['Ângulo', 8], ['Movimento', 8], ['Áudio', 7], ['Personagens', 9], ['Descrição', 19], ['Notas', 9], ['Referência', 13]];
export function ShotlistPDF({ d }: { d: DadosShotlist }) {
  return (
    <Document title={`Shotlist · ${d.projeto}`} author="Casota Collective" language="pt-PT">
      <Page size="A4" orientation="landscape" style={[s.page, { fontSize: 7.4 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flexGrow: 1, flexShrink: 1 }}><Logo origem={d.origem} h={10} /><Text style={[s.grande, tamanho(d.projeto), { marginTop: mm(4) }]}>SHOTLIST_{d.projeto.toUpperCase()}</Text></View>
          <View style={{ fontSize: 8.5, flexShrink: 0, maxWidth: mm(90) }}>{d.cabecalho.map(([k, v]) => <Text key={k}><Text style={s.b}>{k}: </Text>{v}</Text>)}</View>
        </View>
        <View style={[s.tabela, { marginTop: mm(5) }]}>
          <View style={{ flexDirection: 'row' }} fixed>{COLS.map(([t, w]) => <View key={t} style={[s.td, s.th, { width: `${w}%`, fontSize: 7 }]}><Text>{t}</Text></View>)}</View>
          {d.cenas.map((c, ci) => (
            <View key={ci}>
              <View style={{ flexDirection: 'row' }} wrap={false} minPresenceAhead={40}><View style={[s.td, { width: '100%', textAlign: 'left', backgroundColor: '#eceef6' }]}><Text style={s.b}>{c.nome || 'Sem cena'}</Text></View></View>
              {c.shots.map((x, i) => (
                <View key={i} style={{ flexDirection: 'row' }} wrap={false}>
                  {[x.numero ?? '', x.int_ext, x.local, x.altura_dia, x.tipo_plano, x.angulo, x.movimento, x.audio, x.personagens].map((v, j) => <Celula key={j} w={`${COLS[j][1]}%`}>{String(v ?? '')}</Celula>)}
                  <Celula w={`${COLS[9][1]}%`} style={{ textAlign: 'left' }}>{x.descricao ?? ''}</Celula>
                  <Celula w={`${COLS[10][1]}%`} style={{ textAlign: 'left' }}>{x.notas ?? ''}</Celula>
                  <Celula w={`${COLS[11][1]}%`}>{x.imagem ? <Image src={x.imagem} style={{ width: '100%', objectFit: 'contain', maxHeight: mm(26) }} /> : ''}</Celula>
                </View>
              ))}
            </View>
          ))}
        </View>
        <Rodape origem={d.origem} />
      </Page>
    </Document>
  );
}

// ---------- casting ----------
export type DadosCasting = { origem: string; projeto: string; data: string; papeis: { nome: string; perfil: string | null; dias: string | null; cachet: string | null; candidatos: { nome: string; estado: string; detalhes: string[]; notas: string | null; selftape: string | null; fotos: string[] }[] }[] };
export function CastingPDF({ d }: { d: DadosCasting }) {
  return (
    <Document title={`Casting · ${d.projeto}`} author="Casota Collective" language="pt-PT">
      {d.papeis.map((p, k) => (
        <Page key={k} size="A4" style={s.page}>
          <Logo origem={d.origem} />
          <View style={s.titulo}><Text style={[s.grande, tamanho(d.projeto)]}>CASTING_{d.projeto.toUpperCase()}</Text><Text style={{ fontSize: 11, flexShrink: 0 }}>{d.data}</Text></View>
          <Text style={[s.sec, { fontSize: 15 }]}>{p.nome.toUpperCase()}</Text>
          {p.perfil && <Text><Text style={s.b}>Perfil: </Text>{p.perfil}</Text>}
          {(p.dias || p.cachet) && <Text>{p.dias ? <><Text style={s.b}>Dias de rodagem: </Text>{p.dias}   </> : null}{p.cachet ? <><Text style={s.b}>Cachet previsto: </Text>{p.cachet}</> : null}</Text>}
          {p.candidatos.map((c, i) => (
            <View key={i} wrap={false} style={{ flexDirection: 'row', gap: mm(4), marginTop: mm(5), paddingTop: mm(4), borderTopWidth: 0.6, borderTopColor: AZUL }}>
              <View style={{ width: mm(70), flexDirection: 'row', flexWrap: 'wrap', gap: mm(1.5) }}>
                {c.fotos.slice(0, 4).map((f, j) => <Image key={j} src={f} style={{ width: c.fotos.length === 1 ? mm(70) : mm(34), height: c.fotos.length === 1 ? mm(80) : mm(40), objectFit: 'cover' }} />)}
                {!c.fotos.length && <View style={{ width: mm(70), height: mm(40), backgroundColor: '#eceef6', justifyContent: 'center' }}><Text style={{ textAlign: 'center', color: '#888' }}>sem fotos</Text></View>}
              </View>
              <View style={{ flexGrow: 1, flexBasis: 0 }}>
                <Text style={[s.b, { fontSize: 12 }]}>{c.nome}</Text>
                <Text style={{ color: AZUL, marginBottom: mm(1.5) }}>{c.estado}</Text>
                {c.detalhes.map((x, j) => <Text key={j}>{x}</Text>)}
                {c.selftape && <Link src={c.selftape} style={[s.lk, { marginTop: mm(1) }]}>Ver self-tape</Link>}
                {c.notas && <Text style={{ marginTop: mm(2), color: '#444' }}>{c.notas}</Text>}
              </View>
            </View>
          ))}
          {!p.candidatos.length && <Text style={{ marginTop: mm(5), color: '#888' }}>Ainda ninguém proposto para este papel.</Text>}
          <Rodape origem={d.origem} />
        </Page>
      ))}
    </Document>
  );
}
