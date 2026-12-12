// Serviços ficam na tabela `produtos` com `tipo = 'servico'`: não têm estoque,
// variações nem dados fiscais de mercadoria, e podem ser recorrentes.

export type TipoItem = 'produto' | 'servico';
export type RecorrenciaTipo = 'mensal' | 'trimestral' | 'semestral' | 'anual';

export const RECORRENCIA_OPCOES: { value: RecorrenciaTipo; label: string; sufixo: string }[] = [
  { value: 'mensal', label: 'Mensal', sufixo: '/mês' },
  { value: 'trimestral', label: 'Trimestral', sufixo: '/trimestre' },
  { value: 'semestral', label: 'Semestral', sufixo: '/semestre' },
  { value: 'anual', label: 'Anual', sufixo: '/ano' },
];

/** Quantidade de períodos sugerida ao vender um serviço recorrente (1 ano). */
export const PERIODOS_PADRAO: Record<RecorrenciaTipo, number> = {
  mensal: 12,
  trimestral: 4,
  semestral: 2,
  anual: 1,
};

export function labelRecorrencia(tipo: string | null | undefined): string {
  if (tipo === 'personalizado') return 'Personalizada';
  return RECORRENCIA_OPCOES.find((o) => o.value === tipo)?.label ?? 'Avulso';
}

/** Sufixo de preço, ex.: "/mês". Vazio para serviço avulso ou produto. */
export function sufixoRecorrencia(item: {
  recurring?: boolean | null;
  recurrence_kind?: string | null;
}): string {
  if (!item.recurring) return '';
  if (item.recurrence_kind === 'personalizado') return '/cobrança';
  return RECORRENCIA_OPCOES.find((o) => o.value === item.recurrence_kind)?.sufixo ?? '';
}

export function isServico(item: { tipo?: string | null; kind?: string | null } | null | undefined): boolean {
  return item?.tipo === 'servico' || item?.kind === 'servico';
}

// Tarifas variáveis: base + unidades acima do incluído + subserviços marcados.
// Mesmo cálculo do backend, que confere o preço ao criar a venda. Chaves em inglês
// porque o compat-dados renomeia chaves em português, inclusive dentro de JSON.

export interface OpcaoServico {
  id: string;
  kind: 'per_unit' | 'addon';
  name: string;
  price: number;
  cost?: number | null;
  included_quantity: number;
}

export interface RetratoServico {
  base_price: number;
  items: {
    option_id: string;
    kind: 'per_unit' | 'addon';
    name: string;
    quantity: number;
    included: number;
    price: number;
    total: number;
  }[];
}

const centavos = (valor: number) => Math.round(valor * 100) / 100;

export function calcularServico(
  precoBase: number,
  opcoes: OpcaoServico[],
  quantidades: Record<string, number>,
): { retrato: RetratoServico; precoUnitario: number } {
  const items = opcoes.flatMap((opcao) => {
    const quantity = Math.max(0, Math.trunc(quantidades[opcao.id] || 0));
    if (quantity === 0) return [];
    const addon = opcao.kind === 'addon';
    const included = addon ? 0 : Number(opcao.included_quantity || 0);
    const price = Number(opcao.price);
    return [{
      option_id: opcao.id,
      kind: opcao.kind,
      name: opcao.name,
      quantity: addon ? 1 : quantity,
      included,
      price,
      total: centavos(Math.max(0, (addon ? 1 : quantity) - included) * price),
    }];
  });
  const retrato = { base_price: Number(precoBase), items };
  return { retrato, precoUnitario: centavos(items.reduce((soma, i) => soma + i.total, retrato.base_price)) };
}

/** O que o create_sale precisa receber: só os ids e quantidades. */
export function selecaoDoRetrato(retrato: RetratoServico | null | undefined) {
  return retrato ? { items: retrato.items.map((i) => ({ option_id: i.option_id, quantity: i.quantity })) } : null;
}

/** Linhas de detalhamento. Sem valores quando o preço do item foi ajustado à mão. */
export function resumoOpcoes(retrato: RetratoServico | null | undefined, precoUnitario?: number): string[] {
  if (!retrato?.items) return [];
  const brl = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const calculado = retrato.items.reduce((soma, i) => soma + Number(i.total), Number(retrato.base_price));
  const comValores = precoUnitario == null || Math.abs(calculado - Number(precoUnitario)) < 0.005;
  const linhas = retrato.items.map((i) => {
    const rotulo = i.kind === 'addon' ? i.name : `${i.quantity} × ${i.name}`;
    if (!comValores) return rotulo;
    return `${rotulo}: ${Number(i.total) > 0 ? `+ ${brl(i.total)}` : 'incluído'}`;
  });
  return comValores && linhas.length > 0 ? [`Base: ${brl(retrato.base_price)}`, ...linhas] : linhas;
}
