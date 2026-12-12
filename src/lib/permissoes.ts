// Permissão por ação (criar, editar, excluir) nos módulos dos níveis de acesso.

export type AcaoModulo = 'create' | 'edit' | 'delete';
export type ModuloAcao =
  | 'vendas' | 'orcamentos' | 'produtos' | 'servicos' | 'clientes' | 'fornecedores' | 'contas_pagar' | 'contas_receber'
  | 'metas' | 'contas_bancarias' | 'financeiro';

interface LinhaPermissao {
  module: string;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

// Níveis antigos podem não ter a linha do módulo: herdam do mais próximo, como no menu.
const HERDA: Partial<Record<ModuloAcao, string[]>> = {
  orcamentos: ['vendas'],
  servicos: ['produtos'],
  fornecedores: ['financeiro'],
  contas_pagar: ['financeiro'],
  contas_receber: ['contas_pagar', 'financeiro'],
  contas_bancarias: ['financeiro'],
  financeiro: ['contas_bancarias'],
};

const ADMIN_E_GERENTE = ['admin', 'manager'];
const COM_VENDEDOR = [...ADMIN_E_GERENTE, 'seller'];
const PAPEIS: Record<ModuloAcao, string[]> = {
  vendas: COM_VENDEDOR,
  orcamentos: COM_VENDEDOR,
  // Catálogo: o servidor só aceita administrador e gerente.
  produtos: ADMIN_E_GERENTE,
  servicos: ADMIN_E_GERENTE,
  clientes: COM_VENDEDOR,
  fornecedores: ADMIN_E_GERENTE,
  contas_pagar: ADMIN_E_GERENTE,
  contas_receber: ADMIN_E_GERENTE,
  metas: ADMIN_E_GERENTE,
  contas_bancarias: ADMIN_E_GERENTE,
  financeiro: ADMIN_E_GERENTE,
};

/** `nivel` nulo = usuário sem nível de acesso próprio: vale o papel. */
export function podeNoModulo(
  papel: string | null,
  nivel: LinhaPermissao[] | null,
  modulo: ModuloAcao,
  acao: AcaoModulo,
): boolean {
  if (papel === 'viewer') return false; // nem com nível de acesso, como no servidor
  if (!nivel) return papel != null && PAPEIS[modulo].includes(papel);
  for (const id of [modulo, ...(HERDA[modulo] ?? [])]) {
    const linha = nivel.find((p) => p.module === id);
    if (linha) return Boolean(linha[`can_${acao}`]);
  }
  return false;
}
