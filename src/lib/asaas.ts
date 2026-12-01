import { apiFetch } from '@/lib/api';

export type AsaasAmbiente = 'sandbox' | 'producao';
export type AsaasBillingType = 'UNDEFINED' | 'BOLETO' | 'CREDIT_CARD' | 'PIX';

export interface AsaasConfig {
  configurado: boolean;
  ambiente: AsaasAmbiente | null;
  webhookUrl: string | null;
  webhookRegistrado: boolean;
}

export interface CobrancaAsaas {
  id: string;
  contaReceberId: string;
  asaasPaymentId: string;
  billingType: string;
  status: string;
  valor: number;
  dataVencimento: string;
  invoiceUrl: string | null;
  bankSlipUrl: string | null;
}

export interface PixAsaas {
  encodedImage: string;
  payload: string;
  expirationDate: string;
}

export interface EstornoAsaas {
  valor: number;
  asaasPaymentId: string;
  /** PAYMENT_PARTIALLY_REFUNDED ou PAYMENT_REFUNDED. */
  evento: string;
  registradoEm: string;
}

export type CobrancaAsaasDetalhe = CobrancaAsaas & {
  pix: PixAsaas | null;
  /** Soma estornada, incluindo cobranças anteriores da mesma conta. */
  valorEstornado?: number;
  estornos?: EstornoAsaas[];
};

const json = (body: unknown) => ({ body: JSON.stringify(body) });

export const asaas = {
  obterConfig: () => apiFetch<AsaasConfig>('/asaas/config'),
  salvarConfig: (apiKey: string, ambiente: AsaasAmbiente) =>
    apiFetch<AsaasConfig>('/asaas/config', { method: 'PUT', ...json({ apiKey, ambiente }) }),
  registrarWebhook: () => apiFetch<AsaasConfig>('/asaas/webhook/registrar', { method: 'POST' }),

  gerarCobranca: (contaReceberId: string, billingType: AsaasBillingType = 'UNDEFINED') =>
    apiFetch<CobrancaAsaas>('/asaas/cobrancas', { method: 'POST', ...json({ contaReceberId, billingType }) }),
  /** Retorna null quando a conta ainda não tem cobrança (404). */
  obterCobranca: async (contaReceberId: string): Promise<CobrancaAsaasDetalhe | null> => {
    try {
      return await apiFetch<CobrancaAsaasDetalhe>(`/asaas/cobrancas/${contaReceberId}`);
    } catch (e) {
      if ((e as { status?: number }).status === 404) return null;
      throw e;
    }
  },
  cancelarCobranca: (contaReceberId: string) =>
    apiFetch<{ ok: true }>(`/asaas/cobrancas/${contaReceberId}`, { method: 'DELETE' }),
};

export const STATUS_COBRANCA: Record<string, { label: string; color: string; bg: string }> = {
  PENDING:   { label: 'Aguardando', color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  OVERDUE:   { label: 'Vencida',    color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
  CONFIRMED: { label: 'Paga',       color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  RECEIVED:  { label: 'Paga',       color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  RECEIVED_IN_CASH: { label: 'Paga em dinheiro', color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  REFUNDED:  { label: 'Estornada',  color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
  CHARGEBACK_REQUESTED:         { label: 'Contestação solicitada', color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
  CHARGEBACK_DISPUTE:           { label: 'Em disputa',             color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
  AWAITING_CHARGEBACK_REVERSAL: { label: 'Aguardando reversão da contestação', color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  DELETED:   { label: 'Cancelada',  color: '#6B7280', bg: 'rgba(107,114,128,0.1)' },
};

export const statusCobranca = (s: string) =>
  STATUS_COBRANCA[s] ?? { label: 'Em processamento', color: '#6B7280', bg: 'rgba(107,114,128,0.1)' };

// Mesmas regras do backend (modules/asaas/service.ts).
export const STATUS_PAGOS = new Set(['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH']);
export const STATUS_CONTESTADOS = new Set(['CHARGEBACK_REQUESTED', 'CHARGEBACK_DISPUTE', 'AWAITING_CHARGEBACK_REVERSAL']);
const STATUS_SUBSTITUIVEIS = new Set(['DELETED', 'REFUNDED']);

/** Cobrança cancelada ou estornada no Asaas: a conta pode gerar outra. Em contestação, não. */
export const cobrancaAtiva = (c: { status: string } | null) => !!c && !STATUS_SUBSTITUIVEIS.has(c.status);

/** O backend só cancela cobrança em aberto (não paga, não estornada, não contestada). */
export const podeCancelarCobranca = (c: { status: string }) =>
  !STATUS_PAGOS.has(c.status) && !STATUS_CONTESTADOS.has(c.status) && !STATUS_SUBSTITUIVEIS.has(c.status);
