// Rótulo + campo SEM envolver o campo num <label>: alguns browsers (Safari, Chrome no Mac) voltam a abrir
// o calendário ou a lista quando se clica dentro de um <label> que contém o campo.
export function Campo({ rotulo, id, children, style }: { rotulo: string; id?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div className="campo" style={style}>
      {id ? <label htmlFor={id}>{rotulo}</label> : <span className="rot">{rotulo}</span>}
      {children}
    </div>
  );
}
