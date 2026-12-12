import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { primeiroVencimento } from '@/lib/recorrencia';

interface Taxa { payment_method: string; parcelas: number | string; bandeira: string | null; receipt_term: string | null }

/** 1º vencimento da venda em edição, com o prazo de recebimento configurado nas taxas. */
export function usePrimeiroVencimento(companyId: string | null, vendidaEm: string, metodo: string, bandeira = '') {
  const [taxas, setTaxas] = useState<Taxa[]>([]);
  useEffect(() => {
    if (!companyId) return;
    api.from('payment_fee').select('payment_method, parcelas, bandeira, receipt_term').eq('company_id', companyId)
      .then(({ data }) => setTaxas((data ?? []) as Taxa[]));
  }, [companyId]);
  const taxa = (b: string) =>
    taxas.find((t) => t.payment_method === metodo && Number(t.parcelas) === 0 && (t.bandeira || '') === b);
  return primeiroVencimento(vendidaEm, metodo, (taxa(bandeira) ?? taxa(''))?.receipt_term);
}
