// Regras de saldo usadas na venda, na edição da venda e na lista de produtos.

type Numero = number | string | null | undefined;

/** Soma do estoque das variações, por produto. */
export function somarVariacoes(variacoes: { product_id: string; estoque: Numero }[]): Record<string, number> {
  const saldos: Record<string, number> = {};
  for (const v of variacoes) saldos[v.product_id] = (saldos[v.product_id] ?? 0) + (Number(v.estoque) || 0);
  return saldos;
}

/** Produto com variações: vale a soma delas, não o saldo do cadastro. */
export function estoqueDoProduto(
  produto: { id: string; estoque: Numero; has_variants?: boolean | null },
  saldoVariacoes: Record<string, number>,
): number {
  if (produto.has_variants) return saldoVariacoes[produto.id] ?? 0;
  return Number(produto.estoque) || 0;
}

/** Linhas do mesmo produto e da mesma variação dividem o mesmo saldo. */
export const chaveEstoque = (item: { product_id: string; variant_id?: string | null }) =>
  `${item.product_id}|${item.variant_id ?? ''}`;

export function quantidadesPorChave(
  itens: { product_id: string; variant_id?: string | null; quantidade: Numero }[],
): Record<string, number> {
  const total: Record<string, number> = {};
  for (const item of itens) {
    const chave = chaveEstoque(item);
    total[chave] = (total[chave] ?? 0) + (Number(item.quantidade) || 0);
  }
  return total;
}

/**
 * Total que a venda pode levar quando o pedido não cabe no saldo; null quando cabe.
 * `jaBaixado` é o que esta mesma venda já tirou do estoque (edição): volta ao saldo ao salvar.
 * Saldo nulo = produto sem controle de estoque.
 */
export function limiteEstoque(
  { saldo, noCarrinho, adicionar, jaBaixado = 0 }:
  { saldo: Numero; noCarrinho: number; adicionar: number; jaBaixado?: number },
): number | null {
  if (saldo == null) return null;
  const limite = Number(saldo) + jaBaixado;
  return noCarrinho + adicionar > limite ? limite : null;
}
