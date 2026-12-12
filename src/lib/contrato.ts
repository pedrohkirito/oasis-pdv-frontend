// Serviço recorrente: a venda cobra o primeiro período e o servidor gera uma conta para
// cada período seguinte, com o valor do item (desconto do item, sem o desconto geral).

const centavos = (valor: number) => Math.round(valor * 100) / 100;

export interface ItemContrato {
  /** Valor do item já com o desconto do próprio item. */
  liquido: number;
  periodos?: number | null;
}

/** null quando nenhum item cobra mais de um período. */
export function resumoContrato(valorVenda: number, itens: ItemContrato[]) {
  const proximas = centavos(itens.reduce(
    (soma, item) => soma + centavos(item.liquido) * Math.max(0, (Number(item.periodos) || 1) - 1), 0));
  if (proximas <= 0) return null;
  return { proximas, total: centavos(valorVenda + proximas) };
}
