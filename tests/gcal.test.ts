import { it, expect } from 'vitest';
import { linkGoogleCalendar } from '../src/lib/producao';
it('link do Google Calendar: dia inteiro (fim exclusivo) e com horas, convidados e local', () => {
  const a = new URL(linkGoogleCalendar({ nome: 'Rodagem Madeira', inicio: '2027-05-09', fim: '2027-05-10', local: 'Funchal' }, ['pedro.marques@casota.pt'], 'Pestana'));
  expect(a.searchParams.get('dates')).toBe('20270509/20270511');
  expect(a.searchParams.get('add')).toBe('pedro.marques@casota.pt');
  expect(a.searchParams.get('location')).toBe('Funchal');
  const b = new URL(linkGoogleCalendar({ nome: 'Reunião', inicio: '2027-01-12', hora_inicio: '10:00:00', hora_fim: '11:30', convidados: 'a@x.pt, b@y.pt', links: 'https://meet.google.com/x' }, [], 'P'));
  expect(b.searchParams.get('dates')).toBe('20270112T100000/20270112T113000');
  expect(b.searchParams.get('add')).toBe('a@x.pt,b@y.pt');
  expect(b.searchParams.get('details')).toContain('https://meet.google.com/x');
  expect(b.searchParams.get('ctz')).toBe('Europe/Lisbon');
});
