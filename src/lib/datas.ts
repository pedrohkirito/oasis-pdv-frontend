/** "AAAA-MM-DD" é um dia do calendário: `new Date` o leria como UTC e recuaria um dia no Brasil. */
export function formatarData(iso: string): string {
  const dia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (dia) return `${dia[3]}/${dia[2]}/${dia[1]}`;
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? iso : data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
