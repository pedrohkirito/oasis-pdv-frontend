// Regras da importação de produtos por planilha e por XML de nota.

const normalizar = (texto: string) =>
  texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[_\s]+/g, ' ').replace(/['"]/g, '').trim();

const COLUNAS = {
  custo: ['custo', 'preco de custo', 'preco custo', 'valor de custo', 'valor custo', 'cost', 'cost price'],
  preco: ['preco de venda', 'preco venda', 'valor de venda', 'valor venda', 'preco', 'valor unitario', 'price', 'valor', 'amount'],
  nome: ['nome', 'nome do produto', 'produto', 'descricao', 'item', 'mercadoria', 'name', 'description'],
  estoque: ['estoque', 'quantidade', 'qtd', 'qtde', 'quant', 'saldo', 'stock', 'quantity'],
  categoria: ['categoria', 'grupo', 'tipo', 'category', 'kind'],
  fornecedor: ['fornecedor', 'supplier', 'fabricante', 'marca'],
  codigo: ['codigo', 'code', 'sku', 'referencia', 'ref', 'cod'],
} as const;

export type ColunasPlanilha = Record<keyof typeof COLUNAS, number>;

function achar(cabecalhos: string[], nomes: readonly string[], usadas: number[]): number {
  const livre = (teste: (c: string) => boolean) => cabecalhos.findIndex((c, i) => !usadas.includes(i) && teste(c));
  for (const nome of nomes) { const i = livre((c) => c === nome); if (i !== -1) return i; }
  for (const nome of nomes) { const i = livre((c) => c.startsWith(nome)); if (i !== -1) return i; }
  for (const nome of nomes) { const i = livre((c) => c.includes(nome)); if (i !== -1) return i; }
  return -1;
}

/** Índice de cada coluna (-1 = não veio). Aceita cabeçalhos em português ou inglês, com ou sem acento. */
export function localizarColunas(cabecalhos: string[]): ColunasPlanilha {
  const normalizados = cabecalhos.map(normalizar);
  const colunas = {} as ColunasPlanilha;
  // Código e custo saem primeiro: "Código do produto" não é o nome e "Preço de custo" não é o de venda.
  for (const campo of ['codigo', 'custo', 'preco', 'fornecedor', 'categoria', 'estoque', 'nome'] as const) {
    colunas[campo] = achar(normalizados, COLUNAS[campo], Object.values(colunas));
  }
  return colunas;
}

interface ItemXml {
  code: string;
  ean: string;
  name: string;
  ncm: string;
  cfop: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  precoVenda: number;
  origem: string;
  isDuplicate?: boolean;
  existingProductId?: string;
  existingStock?: number;
}

/** O que fazer com um item do XML. `dados` usa os nomes de coluna do servidor. */
export function planejarItemXml(
  item: ItemXml,
  { atualizarExistentes, somarEstoque, temVariacoes }:
  { atualizarExistentes: boolean; somarEstoque: boolean; temVariacoes?: boolean },
): { acao: 'criar' | 'atualizar' | 'pular'; dados: Record<string, unknown>; estoqueNaoSomado?: boolean } {
  const quantidade = Math.floor(item.quantidade);
  const comuns = {
    supplier_code: item.code || null,
    ean: item.ean || null,
    cost: item.valorUnitario,
    ncm: item.ncm || null,
    cfop: item.cfop || '5102',
    origem: item.origem || '0',
    commercial_unit: item.unidade || 'UN',
  };
  if (!item.isDuplicate || !item.existingProductId) {
    return { acao: 'criar', dados: { ...comuns, name: item.name, price: item.precoVenda || item.valorUnitario, stock: quantidade } };
  }
  if (!atualizarExistentes) return { acao: 'pular', dados: {} };
  const dados: Record<string, unknown> = { ...comuns };
  if (item.precoVenda > 0) dados.price = item.precoVenda;
  // A nota não diz de qual variação é a quantidade: o estoque fica para a grade.
  if (somarEstoque && !temVariacoes) dados.stock = (item.existingStock ?? 0) + quantidade;
  return { acao: 'atualizar', dados, estoqueNaoSomado: somarEstoque && Boolean(temVariacoes) };
}
