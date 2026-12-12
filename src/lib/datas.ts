/** "AAAA-MM-DD" é um dia do calendário: `new Date` o leria como UTC e recuaria um dia no Brasil. */
export function formatarData(iso: string): string {
  const dia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (dia) return `${dia[3]}/${dia[2]}/${dia[1]}`;
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? iso : data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** O instante caiu em um dia do calendário local anterior ao de `agora`? */
export function deOutroDia(iso: string, agora = new Date()): boolean {
  const inicioDeHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  return new Date(iso).getTime() < inicioDeHoje.getTime();
}
