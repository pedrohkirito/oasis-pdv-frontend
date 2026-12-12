import { resumoOpcoes, type RetratoServico } from '@/lib/servicos';
import { brutoDaConta } from '@/lib/contas-receber';
import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Package, CreditCard, Truck, ClipboardList, Percent, MessageSquare, ChevronDown } from 'lucide-react';
import { useEmpresa } from '@/hooks/useEmpresa';
import { ResumoContrato } from '@/components/vendas/ResumoContrato';
import { ContratosDaVenda } from '@/components/vendas/ContratosDaVenda';
import { descreverRegra, semFim, type RegraRecorrencia } from '@/lib/recorrencia';

interface VendaDetailProps {
  saleId: string;
  produtos: string;
  paymentMethod: string;
  parcelas: number | null;
  valor: number;
  valorBruto: number | null;
  desconto: number | null;
  finalAmount: number | null;
  observacoes: string | null;
  bandeira: string | null;
  valorLiquido: number | null;
  isAdmin: boolean;
}

interface ItemVendaDetail {
  product_id: string;
  quantidade: number;
  unit_price: number;
  subtotal: number;
  product_name: string;
  desconto?: number;
  discount_kind?: 'percentual' | 'amount';
  observacao?: string;
  options?: RetratoServico | null;
  periodos?: number | null;
  regra?: RegraRecorrencia | null;
}

interface OperacaoDetail {
  id: string;
  kind: string;
  status: string;
  expected_on: string | null;
  delivered_on: string | null;
  assembly_on: string | null;
  observacoes: string | null;
}

interface ComissaoDetail {
  id: string;
  percentual: number;
  base_amount: number;
  commission_amount: number;
  seller_id: string;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const statusLabels: Record<string, string> = {
  venda_confirmada: 'Venda Confirmada',
  pedido_enviado: 'Pedido Enviado',
  produto_recebido: 'Produto Recebido',
  entrega_agendada: 'Entrega Agendada',
  entregue: 'Entregue',
  montagem_agendada: 'Montagem Agendada',
  montagem_concluida: 'Montagem Concluída',
  finalizado: 'Finalizado',
};

const tipoLabels: Record<string, string> = {
  entrega: 'Entrega',
  entrega_montagem: 'Entrega + Montagem',
  montagem: 'Montagem',
};

export const VendaDetailAccordion: React.FC<VendaDetailProps> = ({
  saleId,
  paymentMethod,
  parcelas,
  valor,
  valorBruto,
  desconto,
  finalAmount,
  observacoes,
  bandeira,
  valorLiquido,
  isAdmin,
}) => {
  const { companyId } = useEmpresa();
  const [proximasGravadas, setProximasGravadas] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [itens, setItens] = useState<ItemVendaDetail[]>([]);
  const [obsAberta, setObsAberta] = useState<Record<string, boolean>>({});
  const [operacao, setOperacao] = useState<OperacaoDetail | null>(null);
  const [comissao, setComissao] = useState<ComissaoDetail | null>(null);
  const [mesFechado, setMesFechado] = useState(false);
  const [encerrados, setEncerrados] = useState<string[]>([]);

  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true);

      if (!companyId) return;

      // Fetch all in parallel - all queries filter by empresa context
      const [itensRes, operacaoRes, comissaoRes, periodosRes] = await Promise.all([
        api
          .from('sale_item')
          .select('product_id, quantity, unit_price, subtotal, discount, discount_kind, note, options, recurrence_periods, recurrence_rule')
          .eq('sale_id', saleId),
        api
          .from('operation')
          .select('id, kind, status, expected_on, delivered_on, assembly_on, observacoes')
          .eq('sale_id', saleId)
          .eq('company_id', companyId)
          .maybeSingle(),
        api
          .from('commission')
          .select('id, percentual, base_amount, commission_amount, seller_id')
          .eq('sale_id', saleId)
          .eq('company_id', companyId)
          .maybeSingle(),
        api
          .from('receivable')
          .select('amount, gross_amount')
          .eq('sale_id', saleId)
          .eq('company_id', companyId)
          .eq('category', 'servico_recorrente'),
      ]);

      // Sem acesso ao financeiro (ou sem contas), a tela calcula o contrato pelos itens.
      const periodos = (periodosRes.data ?? []) as { amount: number | string; gross_amount: number | string | null }[];
      setProximasGravadas(periodos.length > 0 ? periodos.reduce((soma, c) => soma + brutoDaConta(c), 0) : null);

      const itensData: any[] = itensRes.data || [];

      // Resolve product names
      if (itensData && itensData.length > 0) {
        const produtoIds = itensData.map((i: any) => i.product_id);
        const { data: produtosData } = await api
          .from('product')
          .select('id, name')
          .in('id', produtoIds);

        const produtoMap = new Map(produtosData?.map((p) => [p.id, p.name]) || []);
        setItens(
          itensData.map((item: any) => ({
            ...item,
            unit_price: Number(item.unit_price),
            subtotal: Number(item.subtotal),
            desconto: Number(item.discount) || 0,
            discount_kind: (item.discount_kind as 'percentual' | 'amount') || 'percentual',
            observacao: item.note || '',
            options: item.options ?? null,
            periodos: Number(item.recurrence_periods) || null,
            regra: (item.recurrence_rule ?? null) as RegraRecorrencia | null,
            product_name: produtoMap.get(item.product_id) || 'Produto não encontrado',
          }))
        );
      }

      if (operacaoRes.data) setOperacao(operacaoRes.data as OperacaoDetail);
      if (comissaoRes.data) setComissao(comissaoRes.data as ComissaoDetail);

      // Check if month is closed for commission status
      if (comissaoRes.data && companyId) {
        // We'll derive from fechamento_comissao
        const { data: vendaData } = await api
          .from('sale')
          .select('sold_on')
          .eq('id', saleId)
          .single();
        if (vendaData) {
          const mes = vendaData.sold_on.substring(0, 7);
          const { data: fechamento } = await api
            .from('commission_closing')
            .select('id')
            .eq('company_id', companyId)
            .eq('reference_month', mes)
            .eq('status', 'fechado')
            .maybeSingle();
          setMesFechado(!!fechamento);
        }
      }

      setLoading(false);
    };

    fetchDetails();
  }, [saleId, companyId]);

  if (loading) {
    return (
      <div className="p-4 space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  }

  const valorParcelaCalc = parcelas && parcelas > 1 ? (finalAmount || valor) / parcelas : null;

  return (
    <div className="px-4 pb-4 pt-1 space-y-4 animate-in fade-in-0 slide-in-from-top-2 duration-200">
      {/* Produtos */}
      {itens.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Package className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">Produtos</h4>
          </div>
          <div className="rounded-lg border divide-y">
            {itens.map((item) => {
              // DB stores subtotal = discounted amount, desconto = discount in R$ (pre-computed)
              const descontoR$ = item.desconto || 0;
              const temDesconto = descontoR$ > 0;
              const precoOriginal = item.subtotal + descontoR$; // gross
              const precoFinal = item.subtotal;                  // after discount
              // Badge label: re-derive % from stored R$ value if kind === 'percentual'
              const badgeLabel = temDesconto
                ? item.discount_kind === 'percentual'
                  ? `-${precoOriginal > 0 ? ((descontoR$ / precoOriginal) * 100).toFixed(1).replace(/\.0$/, '') : 0}%`
                  : `-${formatCurrency(descontoR$)}`
                : '';
              const temObs = !!item.observacao;
              const obsKey = item.product_id;
              return (
                <div key={item.product_id}>
                  <div className="flex items-start justify-between p-3 text-sm">
                    {/* Left: name + badge + qty×price */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium">{item.product_name}</p>
                        {resumoOpcoes(item.options, item.unit_price).map((linha) => (
                          <p key={linha} className="text-xs text-muted-foreground">{linha}</p>
                        ))}
                        {temDesconto && (
                          <Badge variant="outline" style={{ backgroundColor: 'rgba(16,185,129,0.1)', borderColor: 'rgba(16,185,129,0.3)', color: '#10B981', borderRadius: '20px', fontSize: '0.68rem', fontFamily: 'Gilroy', fontWeight: 700, padding: '0 6px' }}>
                            {badgeLabel}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {item.quantidade}x {formatCurrency(item.unit_price)}
                        {item.periodos > 1 && ` · cobrado por ${item.periodos} períodos`}
                        {item.regra && ` · ${descreverRegra(item.regra)}`}
                      </p>
                    </div>
                    {/* Right: original (struck) + final (green), or just final */}
                    <div className="flex items-center gap-2 ml-3 shrink-0">
                      <div className="text-right">
                        {temDesconto ? (
                          <>
                            <p className="text-xs text-muted-foreground line-through leading-tight">
                              {formatCurrency(precoOriginal)}
                            </p>
                            <p className="font-bold leading-tight" style={{ color: '#10B981' }}>
                              {formatCurrency(precoFinal)}
                            </p>
                          </>
                        ) : (
                          <span className="font-semibold">{formatCurrency(precoFinal)}</span>
                        )}
                      </div>
                      {temObs && (
                        <button
                          onClick={() => setObsAberta(prev => ({ ...prev, [obsKey]: !prev[obsKey] }))}
                          className="text-muted-foreground hover:text-primary transition-colors"
                          title="Ver observação"
                        >
                          <ChevronDown
                            className="h-4 w-4 transition-transform duration-200"
                            style={{ transform: obsAberta[obsKey] ? 'rotate(180deg)' : 'rotate(0deg)' }}
                          />
                        </button>
                      )}
                    </div>
                  </div>
                  {temObs && obsAberta[obsKey] && (
                    <div className="px-3 py-2 text-xs text-muted-foreground bg-muted/20 border-t flex items-center gap-1" style={{ fontStyle: 'italic' }}>
                      <MessageSquare className="h-3 w-3 shrink-0" />
                      <span className="leading-none">{item.observacao}</span>
                    </div>
                  )}
                </div>
              );
            })}
            {(valorBruto || desconto) && (
              <>
                {valorBruto != null && (
                  <div className="flex justify-between p-3 text-sm bg-muted/30">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatCurrency(valorBruto)}</span>
                  </div>
                )}
            <ResumoContrato
              valorVenda={finalAmount ?? valor}
              antesDoGeral={(finalAmount ?? valor) + Math.max(0, (desconto || 0) - itens.reduce((soma, i) => soma + (i.desconto || 0), 0))}
              proximasGravadas={proximasGravadas}
              itens={itens.map(i => ({
                liquido: i.subtotal,
                periodos: i.periodos,
                semFim: semFim(i.regra) && !encerrados.includes(i.product_id) ? descreverRegra(i.regra!).replace(', sem término', '') : null,
              }))}
            />
            <ContratosDaVenda saleId={saleId} onEncerrados={setEncerrados} />
                {desconto != null && desconto > 0 && (
                  <div className="flex justify-between p-3 text-sm text-destructive">
                    <span>Desconto</span>
                    <span>- {formatCurrency(desconto)}</span>
                  </div>
                )}
                <div className="flex justify-between p-3 text-sm font-bold bg-primary/5">
                  <span>Total</span>
                  <span className="text-primary">{formatCurrency(finalAmount || valor)}</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Pagamento */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <CreditCard className="h-4 w-4 text-primary" />
          <h4 className="text-sm font-semibold">Pagamento</h4>
        </div>
        <div className="rounded-lg border p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Forma</p>
            <p className="font-medium">{paymentMethod}{bandeira ? ` · ${bandeira}` : ''}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Parcelas</p>
            <p className="font-medium">{parcelas || 1}x</p>
          </div>
          {valorParcelaCalc && (
            <div>
              <p className="text-xs text-muted-foreground">Valor/Parcela</p>
              <p className="font-medium">{formatCurrency(valorParcelaCalc)}</p>
            </div>
          )}
          <div>
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="font-bold text-primary">{formatCurrency(finalAmount || valor)}</p>
          </div>
          {valorLiquido != null && (
            <div className="col-span-full border-t pt-2 mt-1">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">Valor Líquido (após taxas)</p>
                <p className="font-bold text-primary">{formatCurrency(valorLiquido)}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Operação */}
      {operacao && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <ClipboardList className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">Operação</h4>
          </div>
          <div className="rounded-lg border p-3 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Tipo</p>
              <p className="font-medium">{tipoLabels[operacao.kind] || operacao.kind}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <Badge variant="outline" className="text-xs mt-0.5">
                {statusLabels[operacao.status] || operacao.status}
              </Badge>
            </div>
            {operacao.expected_on && (
              <div>
                <p className="text-xs text-muted-foreground">Data Prevista</p>
                <p className="font-medium">
                  {new Date(operacao.expected_on + 'T00:00:00').toLocaleDateString('pt-BR')}
                </p>
              </div>
            )}
            {operacao.delivered_on && (
              <div>
                <p className="text-xs text-muted-foreground">Data Entrega</p>
                <p className="font-medium">
                  {new Date(operacao.delivered_on + 'T00:00:00').toLocaleDateString('pt-BR')}
                </p>
              </div>
            )}
            {operacao.assembly_on && (
              <div>
                <p className="text-xs text-muted-foreground">Data Montagem</p>
                <p className="font-medium">
                  {new Date(operacao.assembly_on + 'T00:00:00').toLocaleDateString('pt-BR')}
                </p>
              </div>
            )}
            {operacao.observacoes && (
              <div className="col-span-full">
                <p className="text-xs text-muted-foreground">Observações</p>
                <p className="text-sm">{operacao.observacoes}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Comissão */}
      {comissao && isAdmin && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Percent className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">Comissão</h4>
          </div>
          <div className="rounded-lg border p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Percentual</p>
              <p className="font-medium">{Number(comissao.percentual).toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Base de Cálculo</p>
              <p className="font-medium">{formatCurrency(Number(comissao.base_amount))}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Valor</p>
              <p className="font-bold text-primary">{formatCurrency(Number(comissao.commission_amount))}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <Badge variant={mesFechado ? 'default' : 'outline'} className="text-xs mt-0.5">
                {mesFechado ? 'Fechada' : 'Aberta'}
              </Badge>
            </div>
          </div>
        </div>
      )}

      {/* Observações */}
      {observacoes && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">Observações</h4>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-sm text-muted-foreground">{observacoes}</p>
          </div>
        </div>
      )}
    </div>
  );
};
