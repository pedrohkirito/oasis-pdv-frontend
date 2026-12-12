export interface RegraComissao {
  valid_from: string;
  valid_until?: string | null;
  percentual: number | string;
}

/** Percentual da regra vigente no dia (AAAA-MM-DD); null quando não há regra, e aí não há comissão. */
export function percentualVigente(regras: RegraComissao[] | undefined, dia: string): number | null {
  const vigente = (regras ?? [])
    .filter((r) => r.valid_from <= dia && (!r.valid_until || r.valid_until >= dia))
    .sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0];
  return vigente ? Number(vigente.percentual) : null;
}

/** Lê o que a pessoa digitou: "5,50" é 5,5 (parseFloat pararia na vírgula). */
export const lerPercentual = (texto: string) => parseFloat(texto.replace(/\./g, '').replace(',', '.'));

export const rotuloPercentual = (percentual: number | null) =>
  percentual == null ? 'Sem regra' : `${percentual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
