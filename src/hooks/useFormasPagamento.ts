import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useEmpresa } from '@/hooks/useEmpresa';
import { registrarErro } from '@/lib/logSeguro';
import { FORMAS_PADRAO, nomesDasFormas } from '@/lib/formas-pagamento';

/** Formas de pagamento ativas da empresa (Configurações > Taxas e métodos). */
export function useFormasPagamento(ativo = true): string[] {
  const { companyId } = useEmpresa();
  const [formas, setFormas] = useState<string[]>(FORMAS_PADRAO);

  const carregar = useCallback(async () => {
    if (!companyId) return;
    const { data, error } = await api
      .from('payment_method')
      .select('name, active')
      .eq('company_id', companyId)
      .order('created_at', { ascending: true });
    if (error) registrarErro('Erro ao buscar formas de pagamento:', error);
    setFormas(nomesDasFormas(error ? [] : (data as { name: string; active: boolean }[])));
  }, [companyId]);

  useEffect(() => { if (ativo) carregar(); }, [ativo, carregar]);

  return formas;
}
