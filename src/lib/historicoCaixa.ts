export interface PeriodoSessao { opened_at: string; closed_at: string | null }

/** O histórico é de caixas fechados: vale a data do fechamento (ou a da abertura, se faltar). */
export const dataDoHistorico = (s: PeriodoSessao) => s.closed_at ?? s.opened_at;

/**
 * Sessões do período, do fechamento mais recente para o mais antigo. No banco as datas são texto,
 * com fusos diferentes: a busca traz um dia a mais de cada lado e o corte exato é feito aqui.
 */
export function historicoDoPeriodo<T extends PeriodoSessao>(sessoes: T[], inicio: Date, fim: Date): T[] {
  const quando = (s: T) => new Date(dataDoHistorico(s)).getTime();
  return sessoes
    .filter((s) => quando(s) >= inicio.getTime() && quando(s) <= fim.getTime())
    .sort((a, b) => quando(b) - quando(a));
}
