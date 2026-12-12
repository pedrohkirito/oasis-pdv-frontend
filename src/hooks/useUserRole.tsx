import { ehNivelProprio } from '@/lib/implantacao';
import { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { api } from '@/lib/api';
import { useAuth } from './useAuth';
import { useEmpresa } from './useEmpresa';
import { registrarErro } from '@/lib/logSeguro';
import { podeNoModulo, type AcaoModulo, type ModuloAcao } from '@/lib/permissoes';

export type AppRole = 'admin' | 'manager' | 'seller' | 'viewer';

interface RolePermissions {
  canViewDashboard: boolean;
  canViewVendas: boolean;
  canCreateVendas: boolean;
  canEditVendas: boolean;
  canDeleteVendas: boolean;
  canViewProdutos: boolean;
  canManageProdutos: boolean;
  canViewServicos: boolean;
  canManageServicos: boolean;
  canViewClientes: boolean;
  canManageClientes: boolean;
  canViewFornecedores: boolean;
  canManageFornecedores: boolean;
  canViewContasPagar: boolean;
  canManageContasPagar: boolean;
  canViewRelatorios: boolean;
  canManageUsers: boolean;
}

// Define permissions for each role
const rolePermissions: Record<AppRole, RolePermissions> = {
  admin: {
    canViewDashboard: true,
    canViewVendas: true,
    canCreateVendas: true,
    canEditVendas: true,
    canDeleteVendas: true,
    canViewProdutos: true,
    canManageProdutos: true,
    canViewServicos: true,
    canManageServicos: true,
    canViewClientes: true,
    canManageClientes: true,
    canViewFornecedores: true,
    canManageFornecedores: true,
    canViewContasPagar: true,
    canManageContasPagar: true,
    canViewRelatorios: true,
    canManageUsers: true,
  },
  manager: {
    canViewDashboard: true,
    canViewVendas: true,
    canCreateVendas: true,
    canEditVendas: true,
    canDeleteVendas: true,
    canViewProdutos: true,
    canManageProdutos: true,
    canViewServicos: true,
    canManageServicos: true,
    canViewClientes: true,
    canManageClientes: true,
    canViewFornecedores: true,
    canManageFornecedores: true,
    canViewContasPagar: true,
    canManageContasPagar: true,
    canViewRelatorios: true,
    canManageUsers: false,
  },
  seller: {
    canViewDashboard: true,
    canViewVendas: true,
    canCreateVendas: true,
    canEditVendas: true,
    canDeleteVendas: true,
    canViewProdutos: true,
    canManageProdutos: false,
    canViewServicos: true,
    canManageServicos: false,
    canViewClientes: true,
    canManageClientes: true,
    canViewFornecedores: false,
    canManageFornecedores: false,
    canViewContasPagar: false,
    canManageContasPagar: false,
    canViewRelatorios: false,
    canManageUsers: false,
  },
  viewer: {
    canViewDashboard: true,
    canViewVendas: true,
    canCreateVendas: false,
    canEditVendas: false,
    canDeleteVendas: false,
    canViewProdutos: true,
    canManageProdutos: false,
    canViewServicos: true,
    canManageServicos: false,
    canViewClientes: true,
    canManageClientes: false,
    canViewFornecedores: false,
    canManageFornecedores: false,
    canViewContasPagar: false,
    canManageContasPagar: false,
    canViewRelatorios: false,
    canManageUsers: false,
  },
};

interface CustomPermission {
  module: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

// Map custom module permissions to the legacy RolePermissions interface
function mapCustomToLegacy(custom: CustomPermission[]): RolePermissions {
  const find = (mod: string) => custom.find(c => c.module === mod);
  // Níveis criados antes do módulo de serviços não têm a linha 'servicos':
  // nesse caso herdam a permissão de produtos.
  const servicos = find('servicos') ?? find('produtos');
  // O backend agrupa o financeiro no módulo 'financeiro': níveis sem os módulos
  // granulares (dashboard, contas_pagar, fornecedores, relatorios) herdam dele.
  const financeiro = find('financeiro');
  const dashboard = find('dashboard') ?? financeiro;
  const contasPagar = find('contas_pagar') ?? financeiro;
  const fornecedores = find('fornecedores') ?? financeiro;
  const relatorios = find('relatorios') ?? financeiro;
  return {
    canViewDashboard: dashboard?.can_view ?? false,
    canViewVendas: find('vendas')?.can_view ?? false,
    canCreateVendas: find('vendas')?.can_create ?? false,
    canEditVendas: find('vendas')?.can_edit ?? false,
    canDeleteVendas: find('vendas')?.can_delete ?? false,
    canViewProdutos: find('produtos')?.can_view ?? false,
    canManageProdutos: find('produtos')?.can_edit ?? false,
    canViewServicos: servicos?.can_view ?? false,
    canManageServicos: servicos?.can_edit ?? false,
    canViewClientes: find('clientes')?.can_view ?? false,
    canManageClientes: find('clientes')?.can_edit ?? false,
    canViewFornecedores: fornecedores?.can_view ?? false,
    canManageFornecedores: fornecedores?.can_edit ?? false,
    canViewContasPagar: contasPagar?.can_view ?? false,
    canManageContasPagar: contasPagar?.can_edit ?? false,
    canViewRelatorios: relatorios?.can_view ?? false,
    canManageUsers: find('usuarios')?.can_edit ?? false,
  };
}

interface UserRoleContextType {
  role: AppRole | null;
  loading: boolean;
  permissions: RolePermissions;
  hasPermission: (permission: keyof RolePermissions) => boolean;
  canViewModule: (moduleId: string) => boolean;
  /** Criar, editar ou excluir em um módulo: nível de acesso próprio, se houver; senão, o papel. */
  pode: (modulo: ModuloAcao, acao: AcaoModulo) => boolean;
  refetchRole: () => Promise<void>;
  customPermissions: CustomPermission[] | null;
  /** O papel atual já é o da empresa ativa (na troca de empresa, o anterior vale por um instante). */
  papelPronto: boolean;
  temNivelProprio: boolean;
}

const defaultPermissions: RolePermissions = {
  canViewDashboard: false,
  canViewVendas: false,
  canCreateVendas: false,
  canEditVendas: false,
  canDeleteVendas: false,
  canViewProdutos: false,
  canManageProdutos: false,
  canViewServicos: false,
  canManageServicos: false,
  canViewClientes: false,
  canManageClientes: false,
  canViewFornecedores: false,
  canManageFornecedores: false,
  canViewContasPagar: false,
  canManageContasPagar: false,
  canViewRelatorios: false,
  canManageUsers: false,
};

const defaultContextValue: UserRoleContextType = {
  role: null,
  loading: true,
  permissions: defaultPermissions,
  hasPermission: () => false,
  canViewModule: () => true,
  pode: () => false,
  refetchRole: async () => {},
  customPermissions: null,
  papelPronto: false,
  temNivelProprio: false,
};

const UserRoleContext = createContext<UserRoleContextType>(defaultContextValue);

export const UserRoleProvider = ({ children }: { children: React.ReactNode }) => {
  const { user, loading: authLoading } = useAuth();
  const { companyId, loading: empresaLoading } = useEmpresa();
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [customPerms, setCustomPermissions] = useState<CustomPermission[] | null>(null);
  const [temNivelProprio, setTemNivelProprio] = useState(false);
  const [carregadoPara, setCarregadoPara] = useState<string | null>(null);

  const fetchRole = useCallback(async () => {
    if (!user) {
      setRole(null);
      setCustomPermissions(null);
      setLoading(false);
      return;
    }

    const chave = `${user.id}:${companyId}`;
    try {
      setTemNivelProprio(false);
      // First try to get role from user_empresas (context-aware per empresa)
      if (companyId) {
        const { data: empresaRole, error: empresaError } = await api
          .from('company_user')
          .select('role, access_level_id')
          .eq('user_id', user.id)
          .eq('company_id', companyId)
          .single();

        if (!empresaError && empresaRole) {
          setRole((empresaRole.role as AppRole) || null);
          // O administrador padrão tem o nível "Administrador", do sistema: não conta como próprio.
          // Sem resposta sobre o nível, considera próprio.
          const nivelId = (empresaRole as { access_level_id?: string | null }).access_level_id;
          if (nivelId) {
            const { data: nivel } = await api.from('access_level').select('is_system').eq('id', nivelId).maybeSingle();
            setTemNivelProprio(ehNivelProprio(nivelId, nivel as { is_system?: boolean } | null));
          }

          // If user has "__no_access__" level, block all permissions
          if (empresaRole.access_level_id === '__no_access__') {
            setCustomPermissions([]);
            setLoading(false);
            return;
          }

          // If user has custom access level, fetch its permissions
          if (empresaRole.access_level_id) {
            const { data: permData } = await api
              .from('access_level_permission')
              .select('module, can_view, can_create, can_edit, can_delete')
              .eq('access_level_id', empresaRole.access_level_id);

            if (permData) {
              setCustomPermissions(permData);
            }
          } else {
            setCustomPermissions(null);
          }

          setLoading(false);
          return;
        }
      }

      // Fallback to global user_roles table
      const { data, error } = await api
        .from('user_role')
        .select('role')
        .eq('user_id', user.id)
        .single();

      if (error) {
        registrarErro('Error fetching user role:', error);
        setRole(null);
      } else {
        setRole(data?.role as AppRole || null);
      }
      setCustomPermissions(null);
    } catch (error) {
      registrarErro('Error fetching user role:', error);
      setRole(null);
      setCustomPermissions(null);
    } finally {
      setCarregadoPara(chave);
      setLoading(false);
    }
  }, [user, companyId]);

  useEffect(() => {
    if (!authLoading && !empresaLoading) {
      fetchRole();
    }
  }, [authLoading, empresaLoading, fetchRole]);

  // Use custom permissions if available, otherwise use role-based defaults
  const permissions = customPerms
    ? mapCustomToLegacy(customPerms)
    : (role ? rolePermissions[role] ?? defaultPermissions : defaultPermissions);

  const hasPermission = (permission: keyof RolePermissions): boolean => {
    return permissions[permission] ?? false;
  };

  // Check if user can view a specific sub-module (for granular chart permissions)
  // If no custom permissions are set, default to true (role-based access handles the parent)
  const canViewModule = (moduleId: string): boolean => {
    if (!customPerms) return true; // No custom level = default role behavior
    const perm = customPerms.find(c => c.module === moduleId);
    if (!perm) return true; // Module not configured = allowed by default
    return perm.can_view;
  };

  const pode = (modulo: ModuloAcao, acao: AcaoModulo) => podeNoModulo(role, customPerms, modulo, acao);

  return (
    <UserRoleContext.Provider value={{ 
      role, 
      loading: loading || authLoading || empresaLoading, 
      papelPronto: !loading && !!user && carregadoPara === `${user.id}:${companyId}`,
      temNivelProprio,
      permissions, 
      hasPermission,
      canViewModule,
      pode,
      refetchRole: fetchRole,
      customPermissions: customPerms,
    }}>
      {children}
    </UserRoleContext.Provider>
  );
};

export const useUserRole = () => {
  const context = useContext(UserRoleContext);
  return context;
};
