/** Traduz tabelas/colunas do schema antigo (pt) para o inglês do backend e devolve os dois nomes na resposta. */

const TABLE_ALIASES: Record<string, string> = {
  produtos: 'product',
  clientes: 'customer',
  fornecedores: 'supplier',
  empresas: 'company',
  categorias_produto: 'product_category',
  vendas: 'sale',
  itens_venda: 'sale_item',
  contas_receber: 'receivable',
  contas_pagar: 'payable',
};

const COLUMN_ALIASES: Record<string, string> = {
  nome: 'name',
  preco: 'price',
  custo: 'cost',
  estoque: 'stock',
  ativo: 'active',
  codigo: 'code',
  descricao: 'description',
  tipo: 'kind',
  categoria: 'category',
  cor: 'color',
  recorrente: 'recurring',
  telefone: 'phone',
  telefone_adicional: 'additional_phone',
  cpf: 'tax_id',
  cnpj: 'tax_id',
  endereco: 'street',
  bairro: 'district',
  cidade: 'city',
  estado: 'state',
  cep: 'postal_code',
  observacoes: 'notes',
  origem: 'source',
  valor: 'amount',
  empresa_id: 'company_id',
  quantidade: 'quantity',
  percentual: 'percent',
  titulo: 'title',
  ordem: 'sort_order',
};

const RESPONSE_PAIRS: Array<[string, string]> = [
  ['name', 'nome'],
  ['price', 'preco'],
  ['cost', 'custo'],
  ['stock', 'estoque'],
  ['active', 'ativo'],
  ['code', 'codigo'],
  ['description', 'descricao'],
  ['kind', 'tipo'],
  ['category', 'categoria'],
  ['color', 'cor'],
  ['recurring', 'recorrente'],
  ['phone', 'telefone'],
  ['additional_phone', 'telefone_adicional'],
  ['tax_id', 'cpf'],
  ['tax_id', 'cnpj'],
  ['street', 'endereco'],
  ['district', 'bairro'],
  ['city', 'cidade'],
  ['state', 'estado'],
  ['postal_code', 'cep'],
  ['notes', 'observacoes'],
  ['source', 'origem'],
  ['amount', 'valor'],
  ['company_id', 'empresa_id'],
  ['quantity', 'quantidade'],
  ['percent', 'percentual'],
  ['title', 'titulo'],
  ['sort_order', 'ordem'],
];

/**
 * Tabelas que mudaram de nome e têm colunas próprias: nome antigo -> nome do backend. Fica por
 * tabela porque "padrao" ou "banco" não significam a mesma coisa no resto do sistema.
 */
const TABELAS_RENOMEADAS: Record<string, { table: string; columns: Record<string, string> }> = {
  metas: { table: 'goal', columns: {} },
  contas_bancarias: {
    table: 'bank_account',
    columns: {
      agencia: 'branch', banco: 'bank_name', digito: 'account_digit', padrao: 'isDefault', cor: 'color',
      limite_credito: 'credit_limit', dia_fechamento: 'closing_day', dia_vencimento: 'due_day',
    },
  },
  movimentacoes_bancarias: { table: 'bank_transaction', columns: {} },
  transferencias_bancarias: { table: 'bank_transfer', columns: {} },
  plano_contas: { table: 'account', columns: { natureza: 'nature', sintetica: 'isSummary', padrao: 'isDefault' } },
  lancamentos_contabeis_itens: { table: 'journal_line', columns: {} },
};

const EMBED_ALIASES: Array<[string, string]> = [
  ['supplier', 'fornecedores'],
  ['sale', 'vendas'],
  ['product', 'produtos'],
  ['customer', 'clientes'],
];

function splitSelect(input: string) {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of input) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

type Colunas = Record<string, string>;

function remapColumn(column: string, proprias: Colunas = {}) {
  return column
    .split('.')
    .map((part) => proprias[part] ?? TABLE_ALIASES[part] ?? COLUMN_ALIASES[part] ?? part)
    .join('.');
}

function remapSelect(select: string, proprias: Colunas = {}): string {
  if (!select || select.trim() === '*') return select;
  return splitSelect(select)
    .map((part) => {
      const match = part.match(/^([a-zA-Z0-9_]+)(![a-zA-Z]+)?(:[a-zA-Z0-9_]+)?\((.*)\)$/);
      if (match?.[1] && match[4] != null) {
        const table = TABLE_ALIASES[match[1]] ?? match[1];
        const inner = match[2] ?? '';
        const alias = match[3] ?? '';
        return `${table}${inner}${alias}(${remapSelect(match[4])})`;
      }
      return remapColumn(part, proprias);
    })
    .join(', ');
}

function remapKeys(value: unknown, proprias: Colunas = {}): unknown {
  if (Array.isArray(value)) return value.map((item) => remapKeys(item, proprias));
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    out[proprias[key] ?? COLUMN_ALIASES[key] ?? key] = remapKeys(nested);
  }
  return out;
}

export function remapQuery<T extends {
  table: string;
  select?: string;
  filters?: { op: string; column: string; value: unknown }[];
  nots?: { op: string; column: string; value: unknown }[];
  order?: { column: string; ascending: boolean }[];
  values?: unknown;
}>(query: T): T {
  const renomeada = TABELAS_RENOMEADAS[query.table];
  const proprias = renomeada?.columns ?? {};
  const coluna = (column: string) => remapColumn(column, proprias);
  return {
    ...query,
    table: renomeada?.table ?? TABLE_ALIASES[query.table] ?? query.table,
    select: query.select ? remapSelect(query.select, proprias) : query.select,
    filters: query.filters?.map((filter) => ({ ...filter, column: coluna(filter.column) })),
    nots: query.nots?.map((filter) => ({ ...filter, column: coluna(filter.column) })),
    order: query.order?.map((item) => ({ ...item, column: coluna(item.column) })),
    values: query.values != null ? remapKeys(query.values, proprias) : query.values,
  };
}

export function aliasResponse(data: unknown, table?: string): unknown {
  if (data == null) return data;
  if (Array.isArray(data)) return data.map((item) => aliasResponse(item, table));
  if (typeof data !== 'object') return data;

  const row = data as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = aliasResponse(value);
  }
  for (const [english, portuguese] of RESPONSE_PAIRS) {
    if (out[english] == null && out[portuguese] != null) out[english] = out[portuguese];
    if (out[portuguese] == null && out[english] != null) out[portuguese] = out[english];
  }
  for (const [antigo, atual] of Object.entries((table && TABELAS_RENOMEADAS[table]?.columns) || {})) {
    if (out[antigo] == null && out[atual] != null) out[antigo] = out[atual];
  }
  for (const [english, portuguese] of EMBED_ALIASES) {
    if (out[english] != null && out[portuguese] == null) out[portuguese] = out[english];
    if (out[portuguese] != null && out[english] == null) out[english] = out[portuguese];
  }
  return out;
}
