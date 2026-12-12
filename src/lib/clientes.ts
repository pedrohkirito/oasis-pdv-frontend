import { apiFetch } from '@/lib/api';

/** Ramo da empresa: decide as seções da tela do cliente. */
export type RamoEmpresa = 'servico' | 'loja' | 'ambos';

export const RAMO_OPCOES: { value: RamoEmpresa; label: string; descricao: string }[] = [
  { value: 'servico', label: 'Serviço', descricao: 'A tela do cliente mostra as assinaturas e os boletos de cada uma.' },
  { value: 'loja', label: 'Loja', descricao: 'A tela do cliente mostra as compras realizadas e os produtos de cada compra.' },
  { value: 'ambos', label: 'Serviço e loja', descricao: 'A tela do cliente mostra as duas seções.' },
];

export const mostraAssinaturas = (ramo: RamoEmpresa) => ramo === 'servico' || ramo === 'ambos';
export const mostraCompras = (ramo: RamoEmpresa) => ramo === 'loja' || ramo === 'ambos';

export interface ClienteDetalhe {
  id: string;
  nome: string;
  cpfCnpj: string | null;
  email: string | null;
  telefone: string | null;
  telefoneAdicional: string | null;
  dataNascimento: string | null;
  cep: string | null;
  endereco: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  observacoes: string | null;
  ativo: boolean;
  asaasCustomerId: string | null;
  criadoEm: string;
}

export interface ClienteResposta {
  cliente: ClienteDetalhe;
  ramo: RamoEmpresa;
  /** Integração com o Asaas configurada na empresa: sem ela, a tela esconde as ações de boleto. */
  asaasConfigurado: boolean;
  resumo: { quantidadeCompras: number; valorTotal: number; ultimaCompra: string | null };
  permissoes: { editarCliente: boolean; verBoletos: boolean; gerarBoleto: boolean; cancelarBoleto: boolean };
}

export interface ItemCompra {
  id: string;
  produto: string;
  tipo: string;
  variacao: string | null;
  quantidade: number;
  precoUnitario: number;
  desconto: number;
  subtotal: number;
}

export interface Compra {
  id: string;
  data: string;
  status: string;
  valorBruto: number;
  desconto: number;
  valorTotal: number;
  formaPagamento: string | null;
  parcelas: number;
  vendedor: string | null;
  resumoProdutos: string | null;
  itens: ItemCompra[];
}

export interface ComprasResposta {
  total: number;
  pagina: number;
  porPagina: number;
  compras: Compra[];
}

export type SituacaoBoleto = 'pago' | 'vencido' | 'pendente' | 'cancelado' | 'estornado';

export interface Boleto {
  contaReceberId: string;
  /** Rótulo curto, ex.: "Período 3 de 6". */
  parcela: string;
  descricao: string;
  valor: number;
  vencimento: string;
  recebidoEm: string | null;
  situacao: SituacaoBoleto;
  temCliente: boolean;
  cobranca: {
    id: string;
    status: string;
    billingType: string;
    invoiceUrl: string | null;
    bankSlipUrl: string | null;
  } | null;
}

export interface Assinatura {
  vendaId: string;
  inicio: string;
  status: 'ativa' | 'encerrada' | 'cancelada';
  servicos: { itemId: string; nome: string; periodicidade: string | null; valorPorPeriodo: number; periodos: number }[];
  valorPorPeriodo: number;
  resumo: { pagos: number; vencidos: number; pendentes: number; total: number; proximoVencimento: string | null } | null;
  boletos: Boleto[] | null;
}

export interface AssinaturasResposta {
  verBoletos: boolean;
  assinaturas: Assinatura[];
}

// Como em lib/asaas.ts: o request() do api.ts já põe Content-Type e o header da empresa.
const json = (body: unknown): RequestInit => ({ body: JSON.stringify(body) });

export const clientesApi = {
  obter: (id: string) => apiFetch<ClienteResposta>(`/clientes/${id}`),
  compras: (id: string, pagina = 1, porPagina = 20) =>
    apiFetch<ComprasResposta>(`/clientes/${id}/compras?pagina=${pagina}&porPagina=${porPagina}`),
  assinaturas: (id: string) => apiFetch<AssinaturasResposta>(`/clientes/${id}/assinaturas`),
};

export const empresaApi = {
  obterRamo: () => apiFetch<{ ramo: RamoEmpresa }>('/empresa/ramo'),
  salvarRamo: (ramo: RamoEmpresa) => apiFetch<{ ramo: RamoEmpresa }>('/empresa/ramo', { method: 'PUT', ...json({ ramo }) }),
};

export const SITUACAO_BOLETO: Record<SituacaoBoleto, { label: string; color: string; bg: string }> = {
  pago: { label: 'Pago', color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  vencido: { label: 'Vencido', color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
  pendente: { label: 'Pendente', color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  cancelado: { label: 'Cancelado', color: '#6B7280', bg: 'rgba(107,114,128,0.1)' },
  estornado: { label: 'Estornado', color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
};

export const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
/** "2026-12-01" → "01/12/2026", sem passar por Date (evita o dia anterior por fuso). */
export const dataBR = (s: string | null | undefined) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '—');
