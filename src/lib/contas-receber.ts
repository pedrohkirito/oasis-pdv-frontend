type ContaComTaxa = {
  amount?: number | string | null;
  valor?: number | string | null;
  gross_amount?: number | string | null;
  fee_amount?: number | string | null;
};

/** Quanto o cliente deve. Na venda no cartão com taxa, `amount` é o líquido e `gross_amount`, o bruto. */
export function brutoDaConta(conta: ContaComTaxa): number {
  return Number(conta.gross_amount ?? conta.amount ?? conta.valor ?? 0);
}

/** Bruto e taxa da maquininha, ou null quando a conta não tem taxa. */
export function taxaDaConta(conta: ContaComTaxa): { bruto: number; taxa: number } | null {
  const taxa = Number(conta.fee_amount ?? 0);
  return taxa > 0 ? { bruto: brutoDaConta(conta), taxa } : null;
}
