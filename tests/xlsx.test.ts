import { it, expect } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { criarXlsx } from '../src/lib/xlsx';
import { writeFileSync } from 'node:fs';

it('cria um .xlsx válido com texto, datas, euros e caracteres especiais', () => {
  const b = criarXlsx([{ nome: 'Despesas 2026', colunas: [{ titulo: 'N.º' }, { titulo: 'Data', tipo: 'data' }, { titulo: 'Valor', tipo: 'euro' }, { titulo: 'Notas' }],
    linhas: [['MIG-0001', '2026-03-05', 12.5, 'Café & <bolos> «ç»'], ['MIG-0002', '2026-12-31', -3, null]] }, { nome: 'Outra/folha', colunas: [{ titulo: 'A' }], linhas: [] }]);
  const z = unzipSync(b);
  expect(Object.keys(z)).toEqual(expect.arrayContaining(['xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml', 'xl/styles.xml']));
  const s1 = strFromU8(z['xl/worksheets/sheet1.xml']);
  expect(s1).toContain('<v>46086</v>');           // 5/3/2026 em data do Excel
  expect(s1).toContain('Café &amp; &lt;bolos&gt; «ç»');
  writeFileSync('/tmp/teste.xlsx', b);
});
