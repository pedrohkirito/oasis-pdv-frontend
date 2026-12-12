// Orçamento antigo não guardava a variação do produto com grade; sem ela a venda não baixa o
// estoque de nenhuma. Antes de converter, a tela pede a variação destes itens.

export interface ItemDoOrcamento {
  id: string;
  product_id?: string | null;
  variant_id?: string | null;
  product_name: string;
  variacao?: string | null;
  quantidade: number;
}

/** Itens de produto com grade que não dizem qual é a variação. */
export function itensSemVariacao<T extends ItemDoOrcamento>(itens: T[], comGrade: ReadonlySet<string>): T[] {
  return itens.filter((i) => !!i.product_id && !i.variant_id && comGrade.has(i.product_id));
}

const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split('/').map((p) => p.trim()).filter(Boolean).sort().join('/');

/** Variação que corresponde ao texto digitado no orçamento ("M / Preto"); só quando há uma única. */
export function sugerirVariacao<T extends { id: string; rotulo: string }>(texto: string | null | undefined, variacoes: T[]): string {
  const procurada = normalizar(texto ?? '');
  if (!procurada) return '';
  const iguais = variacoes.filter((v) => normalizar(v.rotulo) === procurada);
  return iguais.length === 1 ? iguais[0].id : '';
}
