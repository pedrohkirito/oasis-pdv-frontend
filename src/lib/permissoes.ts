// Permissão por ação (criar, editar, excluir) nos módulos dos níveis de acesso.

export type AcaoModulo = 'create' | 'edit' | 'delete';
export type ModuloAcao =
  | 'vendas' | 'orcamentos' | 'produtos' | 'clientes' | 'fornecedores' | 'contas_pagar' | 'contas_receber';

interface LinhaPermissao {
  module: string;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

// Níveis antigos podem não ter a linha do módulo: herdam do mais próximo, como no menu.
const HERDA: Partial<Record<ModuloAcao, string[]>> = {
  orcamentos: ['vendas'],
  fornecedores: ['financeiro'],
  contas_pagar: ['financeiro'],
  contas_receber: ['contas_pagar', 'financeiro'],
};

const ADMIN_E_GERENTE = ['admin', 'manager'];
const COM_VENDEDOR = [...ADMIN_E_GERENTE, 'seller'];
const PAPEIS: Record<ModuloAcao, string[]> = {
  vendas: COM_VENDEDOR,
  orcamentos: COM_VENDEDOR,
  produtos: COM_VENDEDOR,
  clientes: COM_VENDEDOR,
  fornecedores: ADMIN_E_GERENTE,
  contas_pagar: ADMIN_E_GERENTE,
  contas_receber: ADMIN_E_GERENTE,
};

/** `nivel` nulo = usuário sem nível de acesso próprio: vale o papel. */
export function podeNoModulo(
  papel: string | null,
  nivel: LinhaPermissao[] | null,
  modulo: ModuloAcao,
  acao: AcaoModulo,
): boolean {
  if (!nivel) return papel != null && PAPEIS[modulo].includes(papel);
  for (const id of [modulo, ...(HERDA[modulo] ?? [])]) {
    const linha = nivel.find((p) => p.module === id);
    if (linha) return Boolean(linha[`can_${acao}`]);
  }
  return false;
}
