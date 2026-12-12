// Taxa da maquininha (tabela payment_fee). No banco as colunas são `installments` e `cardBrand`;
// a API ignora sem avisar nomes que não conhece.

export const COLUNAS_TAXA = 'payment_method, installments, cardBrand, fee_percent, fee_kind, receipt_term';
export const CHAVE_TAXA = 'company_id,payment_method,installments,cardBrand';

export interface Taxa {
  payment_method: string;
  /** 0 = à vista. */
  parcelas: number;
  /** Vazio = vale para todas as bandeiras. */
  bandeira: string;
  fee_percent: number;
  fee_kind: string;
  receipt_term: string;
}

export const lerTaxa = (linha: Record<string, unknown>): Taxa => ({
  payment_method: String(linha.payment_method ?? ''),
  parcelas: Number(linha.installments) || 0,
  bandeira: String(linha.cardBrand ?? ''),
  fee_percent: Number(linha.fee_percent) || 0,
  fee_kind: String(linha.fee_kind || 'percentual'),
  receipt_term: String(linha.receipt_term || 'parcelado'),
});

export const gravarTaxa = ({ parcelas, bandeira, ...resto }: Taxa) => ({ ...resto, installments: parcelas, cardBrand: bandeira });

/** Mesma ordem de busca do servidor: parcelas e bandeira, depois à vista e sem bandeira. */
export function escolherTaxa(taxas: Taxa[], metodo: string, parcelas: number, bandeira: string): Taxa | undefined {
  const achar = (p: number, b: string) =>
    taxas.find((t) => t.payment_method === metodo && t.parcelas === p && t.bandeira === b);
  return achar(parcelas, bandeira) ?? achar(0, bandeira) ?? achar(parcelas, '') ?? achar(0, '');
}

/** Custo da taxa em reais. */
export const custoDaTaxa = (taxa: Taxa | undefined, valor: number) =>
  !taxa ? 0 : taxa.fee_kind === 'fixo' ? Math.min(valor, taxa.fee_percent) : (valor * taxa.fee_percent) / 100;

/** Percentual digitado ("4,5" ou "4.5"), maior que 0 e até 100; null quando não vale. */
export function lerPercentual(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null;
  const valor = Number(limpo);
  return valor > 0 && valor <= 100 ? valor : null;
}
