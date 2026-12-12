// Serviço recorrente: a venda cobra o primeiro período e o servidor gera uma conta para cada
// período seguinte. O desconto geral vale em todos eles, na mesma proporção.
// Mesma conta do backend (sincronizarRecebiveisRecorrentes).

const centavos = (valor: number) => Math.round(valor * 100) / 100;

export interface ItemContrato {
  /** Valor do item já com o desconto do próprio item. */
  liquido: number;
  periodos?: number | null;
  /** Datas das cobranças, quando se sabe: itens com agendas diferentes não caem na mesma conta. */
  datas?: string[];
  /** Repetição sem término: o texto da frequência. Não entra em total de contrato. */
  semFim?: string | null;
}

export interface DadosContrato {
  /** Total da venda, com todos os descontos. */
  valorVenda: number;
  /** Soma dos itens e avulsos já com desconto de item, antes do desconto geral. */
  antesDoGeral: number;
  itens: ItemContrato[];
}

/** null quando nenhum item cobra mais de um período nem repete sem término. */
export function resumoContrato({ valorVenda, antesDoGeral, itens }: DadosContrato) {
  const fator = antesDoGeral > 0 ? Math.min(1, Math.max(0, valorVenda / antesDoGeral)) : 1;
  const porPeriodo = new Map<number | string, number>();
  let maximo = 1;
  const semTermino = new Map<string, number>();
  for (const item of itens) {
    if (item.semFim) {
      semTermino.set(item.semFim, (semTermino.get(item.semFim) ?? 0) + item.liquido * fator);
      continue;
    }
    const periodos = Number(item.periodos) || 1;
    maximo = Math.max(maximo, periodos);
    // Sem arredondar por item, como o servidor: o arredondamento é do total de cada vencimento.
    const cobrado = item.liquido * fator;
    for (let n = 2; n <= periodos; n += 1) {
      const chave = item.datas?.[n - 1] ?? n;
      porPeriodo.set(chave, (porPeriodo.get(chave) ?? 0) + cobrado);
    }
  }
  if (maximo <= 1 && semTermino.size === 0) return null;

  const valores = [...porPeriodo.values()].map(centavos);
  const proximas = centavos(valores.reduce((soma, valor) => soma + valor, 0));
  return {
    quantidade: valores.length,
    /** Valor de cada período seguinte; null quando eles não são todos iguais. */
    valorPeriodo: valores.every((valor) => valor === valores[0]) ? valores[0] : null,
    proximas,
    /** Havendo item sem término, o contrato não tem total. */
    total: semTermino.size ? null : centavos(valorVenda + proximas),
    ...(semTermino.size && { semTermino: [...semTermino].map(([frequencia, valor]) => ({ frequencia, valor: centavos(valor) })) }),
  };
}

export interface ItemComDesconto {
  subtotal: number;
  desconto: number;
  discount_kind: 'percentual' | 'amount';
}

export const descontoDoItem = (item: ItemComDesconto) =>
  item.discount_kind === 'percentual'
    ? item.subtotal * (Math.min(item.desconto, 100) / 100)
    : Math.min(item.desconto, item.subtotal);

/** Total da venda na tela de edição, com desconto geral em R$ ou em %. */
export function totalDaVenda(
  itens: ItemComDesconto[],
  avulso: number,
  desconto: number,
  tipo: 'amount' | 'percentual' = 'amount',
) {
  const antesDoGeral = itens.reduce((soma, item) => soma + item.subtotal - descontoDoItem(item), avulso);
  return antesDoGeral - (tipo === 'percentual' ? (antesDoGeral * desconto) / 100 : desconto);
}

/** Mesma tolerância do servidor. */
export const totalMudou = (antes: number, depois: number) => Math.abs(antes - depois) > 0.005;
