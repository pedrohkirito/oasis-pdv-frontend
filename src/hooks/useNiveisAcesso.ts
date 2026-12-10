import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useEmpresa } from './useEmpresa';
import { toast } from 'sonner';
import { registrarErro } from '@/lib/logSeguro';

// All available modules in the system
export const MODULOS_SISTEMA = [
  { id: 'dashboard', label: 'Painel' },
  { id: 'dashboard_kpis', label: 'KPIs (faturamento, ticket, lucro)', parent: 'dashboard' },
  { id: 'dashboard_fluxo_caixa', label: 'Fluxo de caixa', parent: 'dashboard' },
  { id: 'dashboard_operacoes_pendentes', label: 'Operações pendentes', parent: 'dashboard' },
  { id: 'dashboard_contas_vencendo', label: 'Contas vencendo', parent: 'dashboard' },
  { id: 'dashboard_receber_vencidas', label: 'A receber vencidas', parent: 'dashboard' },
  { id: 'dashboard_vendas_recentes', label: 'Vendas recentes', parent: 'dashboard' },
  { id: 'dashboard_saude_financeira', label: 'Saúde financeira', parent: 'dashboard' },
  { id: 'vendas', label: 'Vendas' },
  { id: 'orcamentos', label: 'Orçamentos' },
  { id: 'produtos', label: 'Produtos' },
  { id: 'servicos', label: 'Serviços' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'comissoes', label: 'Comissões' },
  { id: 'notas_fiscais', label: 'Notas fiscais' },
  { id: 'operacoes', label: 'Operações' },
  { id: 'contas_pagar', label: 'Contas a pagar' },
  { id: 'contas_receber', label: 'Contas a receber' },
  { id: 'fornecedores', label: 'Fornecedores' },
  { id: 'fechamento', label: 'Fechamento de comissões' },
  { id: 'relatorios', label: 'Relatórios' },
  { id: 'relatorios_graficos', label: 'Gráficos e análises', parent: 'relatorios' },
  { id: 'relatorios_dre', label: 'DRE', parent: 'relatorios' },
  { id: 'relatorios_curva_abc', label: 'Curva ABC', parent: 'relatorios' },
  { id: 'relatorios_vendas_vendedor', label: 'Vendas por vendedor', parent: 'relatorios' },
  { id: 'relatorios_vendas_pagamento', label: 'Vendas por pagamento', parent: 'relatorios' },
  { id: 'relatorios_despesas', label: 'Despesas por categoria', parent: 'relatorios' },
  { id: 'caixa', label: 'Caixa (PDV)' },
  { id: 'metas', label: 'Metas' },
  { id: 'contas_bancarias', label: 'Contas bancárias' },
  { id: 'usuarios', label: 'Gerenciamento de usuários' },
  { id: 'config_fiscal', label: 'Configurações fiscais' },
  { id: 'pedidos_compra', label: 'Pedidos de compra' },
] as const;

export type ModuloId = typeof MODULOS_SISTEMA[number]['id'];

export interface PermissaoModulo {
  module: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export interface NivelAcesso {
  id: string;
  company_id: string;
  name: string;
  descricao: string | null;
  is_system: boolean;
  created_at: string;
  updated_at: string;
  permissoes: PermissaoModulo[];
}

export interface NivelAcessoInput {
  name: string;
  descricao?: string;
  permissoes: PermissaoModulo[];
}

export function useNiveisAcesso() {
  const { companyId } = useEmpresa();
  const [niveis, setNiveis] = useState<NivelAcesso[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNiveis = useCallback(async () => {
    if (!companyId) {
      setNiveis([]);
      setLoading(false);
      return;
    }

    try {
      const { data: niveisData, error: niveisError } = await api
        .from('access_level')
        .select('*')
        .eq('company_id', companyId)
        .order('is_system', { ascending: false })
        .order('name');

      if (niveisError) throw niveisError;

      if (!niveisData || niveisData.length === 0) {
        setNiveis([]);
        setLoading(false);
        return;
      }

      const nivelIds = niveisData.map(n => n.id);
      const { data: permData, error: permError } = await api
        .from('access_level_permission')
        .select('*')
        .in('access_level_id', nivelIds);

      if (permError) throw permError;

      const niveisComPermissoes: NivelAcesso[] = niveisData.map(nivel => ({
        ...nivel,
        permissoes: (permData || [])
          .filter(p => p.access_level_id === nivel.id)
          .map(p => ({
            module: p.module,
            can_view: p.can_view,
            can_create: p.can_create,
            can_edit: p.can_edit,
            can_delete: p.can_delete,
          })),
      }));

      setNiveis(niveisComPermissoes);
    } catch (error: any) {
      registrarErro('Error fetching niveis_acesso:', error);
      toast.error('Erro ao carregar níveis de acesso');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    fetchNiveis();
  }, [fetchNiveis]);

  const createNivel = async (input: NivelAcessoInput): Promise<string | null> => {
    if (!companyId) return null;

    try {
      const { data: nivel, error: nivelError } = await api
        .from('access_level')
        .insert({
          company_id: companyId,
          name: input.name,
          description: input.descricao || null,
        })
        .select()
        .single();

      if (nivelError) throw nivelError;

      // Insert permissions
      const permissoes = input.permissoes
        .filter(p => p.can_view || p.can_create || p.can_edit || p.can_delete)
        .map(p => ({
          access_level_id: nivel.id,
          module: p.module,
          can_view: p.can_view,
          can_create: p.can_create,
          can_edit: p.can_edit,
          can_delete: p.can_delete,
        }));

      if (permissoes.length > 0) {
        const { error: permError } = await api
          .from('access_level_permission')
          .insert(permissoes);
        if (permError) throw permError;
      }

      toast.success(`Nível "${input.name}" criado com sucesso!`);
      fetchNiveis();
      return nivel.id;
    } catch (error: any) {
      if (error.code === '23505') {
        toast.error('Já existe um nível com este name nesta empresa');
      } else {
        toast.error(error.message || 'Erro ao criar nível de acesso');
      }
      return null;
    }
  };

  const updateNivel = async (id: string, input: NivelAcessoInput): Promise<boolean> => {
    try {
      const { error: nivelError } = await api
        .from('access_level')
        .update({ name: input.name, description: input.descricao || null })
        .eq('id', id);

      if (nivelError) throw nivelError;

      // Delete existing permissions and re-insert
      await api
        .from('access_level_permission')
        .delete()
        .eq('access_level_id', id);

      const permissoes = input.permissoes
        .filter(p => p.can_view || p.can_create || p.can_edit || p.can_delete)
        .map(p => ({
          access_level_id: id,
          module: p.module,
          can_view: p.can_view,
          can_create: p.can_create,
          can_edit: p.can_edit,
          can_delete: p.can_delete,
        }));

      if (permissoes.length > 0) {
        const { error: permError } = await api
          .from('access_level_permission')
          .insert(permissoes);
        if (permError) throw permError;
      }

      toast.success(`Nível "${input.name}" atualizado com sucesso!`);
      fetchNiveis();
      return true;
    } catch (error: any) {
      if (error.code === '23505') {
        toast.error('Já existe um nível com este name nesta empresa');
      } else {
        toast.error(error.message || 'Erro ao atualizar nível de acesso');
      }
      return false;
    }
  };

  const deleteNivel = async (id: string): Promise<boolean> => {
    try {
      const { error } = await api
        .from('access_level')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast.success('Nível de acesso excluído com sucesso!');
      fetchNiveis();
      return true;
    } catch (error: any) {
      toast.error(error.message || 'Erro ao excluir nível de acesso');
      return false;
    }
  };

  return {
    niveis,
    loading,
    createNivel,
    updateNivel,
    deleteNivel,
    refetch: fetchNiveis,
  };
}
