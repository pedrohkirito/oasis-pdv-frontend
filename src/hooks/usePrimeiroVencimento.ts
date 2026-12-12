import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { primeiroVencimento } from '@/lib/recorrencia';
import { COLUNAS_TAXA, lerTaxa, type Taxa } from '@/lib/taxas';

/** 1º vencimento da venda em edição, com o prazo de recebimento configurado nas taxas. */
export function usePrimeiroVencimento(companyId: string | null, vendidaEm: string, metodo: string, bandeira = '') {
  const [taxas, setTaxas] = useState<Taxa[]>([]);
  useEffect(() => {
    if (!companyId) return;
    api.from('payment_fee').select(COLUNAS_TAXA).eq('company_id', companyId)
      .then(({ data }) => setTaxas(((data ?? []) as Record<string, unknown>[]).map(lerTaxa)));
  }, [companyId]);
  const taxa = (b: string) =>
    taxas.find((t) => t.payment_method === metodo && t.parcelas === 0 && t.bandeira === b);
  return primeiroVencimento(vendidaEm, metodo, (taxa(bandeira) ?? taxa(''))?.receipt_term);
}
