import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, ShoppingBag, Banknote, LockKeyhole, Unlock, Lock, ArrowDown, ArrowUp, ArrowRight, AlertTriangle,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useCaixa } from '@/hooks/useCaixa';
import { deOutroDia } from '@/lib/datas';
import { useEmpresa } from '@/hooks/useEmpresa';
import { useUserRole } from '@/hooks/useUserRole';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { NovaVendaDialog } from '@/components/vendas/NovaVendaDialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { TelaPagina, Th, useOrdenacao, type Ordem } from '@/components/telas/Tela';
import { format, differenceInCalendarDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface VendaDia {
  id: string;
  created_at: string;
  valor: number;
  payment_method: string | null;
  customer_name: string | null;
}

interface TotaisVendas {
  total: number;
  dinheiro: number;
  debito: number;
  credito: number;
  pix: number;
}

interface MovimentacaoDia {
  id: string;
  kind: 'sangria' | 'suprimento';
  valor: number;
  motivo: string | null;
  created_at: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtBRL = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const fmtHora = (iso: string) =>
  format(new Date(iso), 'HH:mm', { locale: ptBR });

const normalizaMetodo = (m: string | null): keyof TotaisVendas | null => {
  const s = (m ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!s) return null;
  if (s.includes('dinheiro') || s.includes('especie')) return 'dinheiro';
  if (s.includes('debito')) return 'debito';
  if (s.includes('credito')) return 'credito';
  if (s.includes('pix')) return 'pix';
  return null;
};

// ─── Shared styles ────────────────────────────────────────────────────────────

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 14px',
  fontSize: 14,
  border: '1px solid rgba(142,95,207,0.2)',
  borderRadius: 10,
  background: 'rgba(255,255,255,0.6)',
  outline: 'none',
  fontFamily: 'Gilroy',
  color: '#1F2937',
  boxSizing: 'border-box',
  transition: 'border-color 0.2s, box-shadow 0.2s',
};

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: '#6B7280',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  display: 'block',
  marginBottom: 4,
  fontFamily: 'Gilroy',
};

// ─── Página ───────────────────────────────────────────────────────────────────

export default function Caixa() {
  const { sessaoAtiva, loading, abrirCaixa, fecharCaixa, registrarMovimentacao } = useCaixa();
  const { companyId } = useEmpresa();
  const { pode } = useUserRole();
  const { toast } = useToast();

  const [valorAbertura, setValorAbertura] = useState('');
  const [abrindo, setAbrindo] = useState(false);

  const [vendas, setVendas] = useState<VendaDia[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoDia[]>([]);
  const [loadingDados, setLoadingDados] = useState(false);

  const [modalMov, setModalMov] = useState<'sangria' | 'suprimento' | null>(null);
  const [valorMov, setValorMov] = useState('');
  const [motivoMov, setMotivoMov] = useState('');
  const [salvandoMov, setSalvandoMov] = useState(false);

  const [modalFechar, setModalFechar] = useState(false);
  const [valorFisico, setValorFisico] = useState('');
  const [obsFechar, setObsFechar] = useState('');
  const [fechando, setFechando] = useState(false);

  const [modalVenda, setModalVenda] = useState(false);
  const [filtroMov, setFiltroMov] = useState<'todas' | 'vendas' | 'gaveta'>('todas');

  // ── Busca dados do dia ──────────────────────────────────────────────────────

  const buscarDados = useCallback(async () => {
    if (!sessaoAtiva || !companyId) return;
    setLoadingDados(true);

    const [{ data: vendasData }, { data: movsData }] = await Promise.all([
      api
        .from('sale')
        .select('id, created_at, valor, payment_method, customer_name')
        .eq('company_id', companyId)
        .gte('created_at', sessaoAtiva.opened_at)
        .order('created_at', { ascending: false }),
      api
        .from('cash_movement')
        .select('id, kind, valor, motivo, created_at')
        .eq('cash_session_id', sessaoAtiva.id)
        .order('created_at', { ascending: false }),
    ]);

    setVendas((vendasData ?? []) as VendaDia[]);
    setMovimentacoes((movsData ?? []) as MovimentacaoDia[]);
    setLoadingDados(false);
  }, [sessaoAtiva, companyId]);

  useEffect(() => {
    if (sessaoAtiva) buscarDados();
    else { setVendas([]); setMovimentacoes([]); }
  }, [sessaoAtiva, buscarDados]);

  const handleVendaSalva = useCallback(() => {
    buscarDados();
  }, [buscarDados]);

  // ── Totais calculados ────────────────────────────────────────────────────────

  const totais: TotaisVendas = vendas.reduce(
    (acc, v) => {
      const valor = Number(v.valor ?? 0);
      acc.total += valor;
      const key = normalizaMetodo(v.payment_method);
      if (key && key !== 'total') acc[key] += valor;
      return acc;
    },
    { total: 0, dinheiro: 0, debito: 0, credito: 0, pix: 0 },
  );

  const totalSangrias = movimentacoes
    .filter(m => m.kind === 'sangria')
    .reduce((acc, m) => acc + Number(m.valor), 0);

  const totalSuprimentos = movimentacoes
    .filter(m => m.kind === 'suprimento')
    .reduce((acc, m) => acc + Number(m.valor), 0);

  const saldoEstimado =
    Number(sessaoAtiva?.opening_amount ?? 0) +
    totais.dinheiro +
    totalSuprimentos -
    totalSangrias;

  const valorEsperado = saldoEstimado;
  // Converte string formatada em pt-BR ("2.800,00") para number (2800).
  // Importante: remover separadores de milhar (.) antes de trocar a vírgula por ponto,
  // senão "2.800,00" vira "2.800.00" e parseFloat retorna 2.8.
  const parseBRL = (v: string) => parseFloat((v || '').replace(/\./g, '').replace(',', '.')) || 0;
  const valorFisicoNum = parseBRL(valorFisico);
  const diferenca = valorFisicoNum - valorEsperado;

  
  // ── Ações ────────────────────────────────────────────────────────────────────

  const handleAbrirCaixa = async () => {
    const valor = parseBRL(valorAbertura);
    setAbrindo(true);
    const { error } = await abrirCaixa(valor);
    setAbrindo(false);
    if (error) {
      toast({ title: 'Erro ao abrir caixa', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Caixa aberto com sucesso!' });
      setValorAbertura('');
    }
  };

  const handleRegistrarMov = async () => {
    if (!modalMov) return;
    const valor = parseBRL(valorMov);
    if (!valor || valor <= 0) {
      toast({ title: 'Informe um valor válido', variant: 'destructive' });
      return;
    }
    setSalvandoMov(true);
    const { error } = await registrarMovimentacao(modalMov, valor, motivoMov);
    setSalvandoMov(false);
    if (error) {
      toast({ title: 'Erro ao registrar', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: `${modalMov === 'sangria' ? 'Sangria' : 'Suprimento'} registrado!` });
      setModalMov(null);
      setValorMov('');
      setMotivoMov('');
      buscarDados();
    }
  };

  const handleFecharCaixa = async () => {
    if (!valorFisico) {
      toast({ title: 'Informe o valor contado na gaveta', variant: 'destructive' });
      return;
    }
    setFechando(true);
    const resultado = await fecharCaixa(valorFisicoNum, obsFechar);
    setFechando(false);
    if ('error' in resultado) {
      toast({ title: 'Erro ao fechar caixa', description: resultado.error.message, variant: 'destructive' });
    } else {
      const quebraStr = resultado.quebra >= 0
        ? `+${fmtBRL(resultado.quebra)}`
        : fmtBRL(resultado.quebra);
      toast({
        title: 'Caixa fechado!',
        description: `Total vendas: ${fmtBRL(resultado.totais.total)} | Quebra: ${quebraStr}`,
      });
      setModalFechar(false);
      setValorFisico('');
      setObsFechar('');
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER — Loading
  // ─────────────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="ot-pagina" style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', border: '3px solid var(--ot-borda)', borderTopColor: 'var(--ot-roxo)', animation: 'spin 0.8s linear infinite' }} />
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER — Caixa Fechado
  // ─────────────────────────────────────────────────────────────────────────────

  if (!sessaoAtiva) {
    return (
      <TelaPagina
        titulo="Caixa"
        aoLadoDoTitulo={<span className="ot-tag ot-situacao" style={{ ['--d' as string]: 'var(--ot-cinza)' }}>Caixa fechado</span>}
        subtitulo="Abra o caixa para começar as vendas"
      >
        <section className="ot-painel" style={{ maxWidth: 460 }}>
          <div className="ot-painel-titulo"><LockKeyhole aria-hidden="true" />Abrir o caixa</div>
          <label className="ot-campo" style={{ marginTop: 18 }}>
            <span>Troco inicial na gaveta</span>
            <div className="ot-in ot-pre" style={{ height: 56 }}>
              <i>R$</i>
              <input
                inputMode="numeric"
                placeholder="0,00"
                aria-label="Troco inicial em reais"
                value={valorAbertura}
                style={{ fontSize: 22, fontWeight: 800 }}
                onChange={e => {
                  const digits = e.target.value.replace(/\D/g, '');
                  const num = parseInt(digits || '0', 10) / 100;
                  setValorAbertura(num ? num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
                }}
                onKeyDown={e => e.key === 'Enter' && handleAbrirCaixa()}
              />
            </div>
          </label>
          <button type="button" className="ot-btn ot-btn-pri" style={{ width: '100%', marginTop: 20 }} onClick={handleAbrirCaixa} disabled={abrindo}>
            <Unlock aria-hidden="true" />
            {abrindo ? 'Abrindo...' : 'Abrir caixa'}
          </button>
          <Link to="/caixa/historico" className="ot-btn-link" style={{ marginTop: 12, padding: 0 }}>
            Ver histórico de fechamentos <ArrowRight aria-hidden="true" style={{ width: 16, height: 16 }} />
          </Link>
        </section>
      </TelaPagina>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER — Caixa Aberto
  // ─────────────────────────────────────────────────────────────────────────────

  const abertoOutroDia = deOutroDia(sessaoAtiva.opened_at);
  const diasAberto = differenceInCalendarDays(new Date(), new Date(sessaoAtiva.opened_at));
  const qtd = (kind: MovimentacaoDia['kind']) => movimentacoes.filter(m => m.kind === kind).length;
  const vendasEmDinheiro = vendas.filter(v => normalizaMetodo(v.payment_method) === 'dinheiro').length;
  const ticketMedio = vendas.length ? totais.total / vendas.length : 0;

  const metodos = ([
    { label: 'Crédito',  valor: totais.credito,  cor: '#8E5CD6' },
    { label: 'Pix',      valor: totais.pix,      cor: '#C9B8FF' },
    { label: 'Dinheiro', valor: totais.dinheiro, cor: '#E9C75A' },
    { label: 'Débito',   valor: totais.debito,   cor: '#7FB2F7' },
  ]).sort((a, b) => b.valor - a.valor);

  type Movimento = { id: string; kind: 'venda' | 'sangria' | 'suprimento'; quando: string; descricao: string; pagamento: string; valor: number; entrada: boolean };
  const movimentos: Movimento[] = [
    ...vendas.map(v => ({
      id: v.id, kind: 'venda' as const, quando: v.created_at,
      descricao: v.customer_name || 'Venda sem cliente',
      pagamento: v.payment_method || '—',
      valor: Number(v.valor), entrada: true,
    })),
    ...movimentacoes.map(m => ({
      id: m.id, kind: m.kind, quando: m.created_at,
      descricao: m.motivo || (m.kind === 'sangria' ? 'Sangria' : 'Suprimento'),
      pagamento: 'Dinheiro',
      valor: Number(m.valor), entrada: m.kind === 'suprimento',
    })),
  ].filter(m => filtroMov === 'todas' || (filtroMov === 'vendas' ? m.kind === 'venda' : m.kind !== 'venda'));

  const TIPO: Record<Movimento['kind'], string> = { venda: 'Venda', sangria: 'Sangria', suprimento: 'Suprimento' };
  const hora = (iso: string) => (deOutroDia(iso) ? format(new Date(iso), 'dd/MM HH:mm', { locale: ptBR }) : fmtHora(iso));

  return (
    <OrdenarMovimentos movimentos={movimentos}>
      {(ordenados, ordem, alternar) => (
        <TelaPagina
          titulo="Caixa"
          aoLadoDoTitulo={<span className="ot-tag ot-situacao">Caixa aberto</span>}
          subtitulo={`Aberto em ${new Date(sessaoAtiva.opened_at).toLocaleDateString('pt-BR')} às ${fmtHora(sessaoAtiva.opened_at)}${sessaoAtiva.operator_name ? ` por ${sessaoAtiva.operator_name}` : ''}`}
          acoes={
            <>
              <button type="button" className="ot-btn" onClick={() => setModalMov('sangria')}><ArrowDown aria-hidden="true" />Sangria</button>
              <button type="button" className="ot-btn" onClick={() => setModalMov('suprimento')}><ArrowUp aria-hidden="true" />Suprimento</button>
              <button type="button" className="ot-btn ot-btn-perigo" onClick={() => setModalFechar(true)}><Lock aria-hidden="true" />Fechar caixa</button>
              {pode('vendas', 'create') && (
                <button type="button" className="ot-btn ot-btn-pri" onClick={() => setModalVenda(true)}><Plus aria-hidden="true" />Nova venda</button>
              )}
            </>
          }
        >
          {abertoOutroDia && (
            <div role="status" className="ot-faixa-caixa">
              <AlertTriangle aria-hidden="true" />
              <div style={{ flex: '1 1 360px' }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ot-forte)' }}>
                  Este caixa está aberto há {diasAberto} {diasAberto === 1 ? 'dia' : 'dias'}, desde {new Date(sessaoAtiva.opened_at).toLocaleDateString('pt-BR')}
                </div>
                <div style={{ fontSize: 14, color: 'var(--ot-sol-texto)', marginTop: 2 }}>
                  Os valores abaixo somam tudo desde a abertura. Feche o caixa para conferir a gaveta e começar o próximo dia do zero.
                </div>
              </div>
              <button type="button" className="ot-btn ot-btn-sol" onClick={() => setModalFechar(true)}>Fechar caixa agora</button>
            </div>
          )}

          <div className="ot-grade-2">
            <section className="ot-painel" aria-label="Dinheiro na gaveta">
              <div className="ot-painel-titulo"><Banknote aria-hidden="true" />Dinheiro na gaveta (previsto)</div>
              <div className="ot-grande">{fmtBRL(saldoEstimado)}</div>
              <div className="ot-conta"><span aria-hidden="true"> </span><span>Troco inicial</span><span className="ot-num" style={{ fontWeight: 600 }}>{fmtBRL(Number(sessaoAtiva.opening_amount))}</span></div>
              <div className="ot-conta"><span>+</span><span>Vendas em dinheiro <span className="ot-mudo" style={{ fontSize: 13 }}>({vendasEmDinheiro} {vendasEmDinheiro === 1 ? 'venda' : 'vendas'})</span></span><span className="ot-num" style={{ fontWeight: 600 }}>{fmtBRL(totais.dinheiro)}</span></div>
              <div className="ot-conta"><span>+</span><span>Suprimentos <span className="ot-mudo" style={{ fontSize: 13 }}>({qtd('suprimento')})</span></span><span className="ot-num" style={{ fontWeight: 600 }}>{fmtBRL(totalSuprimentos)}</span></div>
              <div className="ot-conta"><span>−</span><span>Sangrias <span className="ot-mudo" style={{ fontSize: 13 }}>({qtd('sangria')})</span></span><span className="ot-num" style={{ fontWeight: 600 }}>{fmtBRL(totalSangrias)}</span></div>
              <div className="ot-conta"><span>=</span><span>Previsto na gaveta</span><span className="ot-num">{fmtBRL(saldoEstimado)}</span></div>
              <p className="ot-dica" style={{ marginTop: 8 }}>A diferença entre o previsto e o que você contar (quebra de caixa) aparece no fechamento.</p>
            </section>

            <section className="ot-painel" aria-label="Vendas desta sessão">
              <div className="ot-painel-titulo"><ShoppingBag aria-hidden="true" />Vendas desta sessão</div>
              <div className="ot-grande" style={{ marginBottom: 6 }}>{fmtBRL(totais.total)}</div>
              <p className="ot-mudo" style={{ margin: '0 0 18px', fontSize: 14 }}>
                {vendas.length} {vendas.length === 1 ? 'venda' : 'vendas'}{vendas.length > 0 && ` · ticket médio ${fmtBRL(ticketMedio)}`}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {metodos.map(m => {
                  const pct = totais.total > 0 ? Math.round((m.valor / totais.total) * 100) : 0;
                  return (
                    <div key={m.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                        <span className="ot-situacao" style={{ ['--d' as string]: m.cor, fontWeight: 500 }}>{m.label}</span>
                        <span className="ot-num"><b style={{ color: 'var(--ot-forte)' }}>{fmtBRL(m.valor)}</b> <span className="ot-mudo">· {pct}%</span></span>
                      </div>
                      <div className="ot-barrinha" role="presentation"><i style={{ width: `${pct}%`, background: m.cor }} /></div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="ot-cartao" aria-label="Movimentações desta sessão">
            <div className="ot-barra-lista" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, lineHeight: 1.3, letterSpacing: 'normal', color: 'var(--ot-forte)' }}>Movimentações desta sessão</h2>
              <div role="group" aria-label="Filtrar movimentações" className="ot-seg suave">
                <button type="button" aria-pressed={filtroMov === 'todas'} onClick={() => setFiltroMov('todas')}>Todas</button>
                <button type="button" aria-pressed={filtroMov === 'vendas'} onClick={() => setFiltroMov('vendas')}>Vendas</button>
                <button type="button" aria-pressed={filtroMov === 'gaveta'} onClick={() => setFiltroMov('gaveta')}>Sangrias e suprimentos</button>
              </div>
            </div>
            {loadingDados && movimentos.length === 0 ? (
              <div className="ot-vazio">Carregando…</div>
            ) : movimentos.length === 0 ? (
              <div className="ot-vazio">
                <strong>Nenhuma movimentação {filtroMov === 'todas' ? 'ainda' : 'deste tipo'}</strong>
                As vendas, sangrias e suprimentos da sessão aparecem aqui.
              </div>
            ) : (
              <div className="ot-rolagem">
                <table className="ot-tabela" style={{ minWidth: 720 }}>
                  <thead>
                    <tr>
                      <Th coluna="quando" ordem={ordem} alternar={alternar} largura="12%">Hora</Th>
                      <Th coluna="tipo" ordem={ordem} alternar={alternar} largura="15%">Tipo</Th>
                      <Th coluna="descricao" ordem={ordem} alternar={alternar} largura="35%">Cliente ou motivo</Th>
                      <Th coluna="pagamento" ordem={ordem} alternar={alternar} largura="18%">Pagamento</Th>
                      <Th coluna="valor" ordem={ordem} alternar={alternar} alinhar="dir" largura="20%">Valor</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordenados.map(m => (
                      <tr key={`${m.kind}-${m.id}`}>
                        <td><span className="ot-codigo neutro">{hora(m.quando)}</span></td>
                        <td><span className="ot-celula" style={{ fontWeight: 600 }}>{TIPO[m.kind]}</span></td>
                        <th scope="row"><span style={{ fontSize: 15, fontWeight: 600, color: 'var(--ot-forte)' }}>{m.descricao}</span></th>
                        <td><span className="ot-celula">{m.pagamento}</span></td>
                        <td className="dir">
                          <span className={cn('ot-valor', m.entrada ? 'ot-txt-verde' : 'ot-txt-vermelho')}>
                            {m.entrada ? '+' : '−'} {fmtBRL(m.valor)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ── Modal Sangria / Suprimento ── */}
          <Dialog open={!!modalMov} onOpenChange={open => !open && setModalMov(null)}>
            <DialogContent
              className="sm:max-w-sm p-0"
              style={{
                background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(30px)',
                WebkitBackdropFilter: 'blur(30px)',
                border: '1px solid rgba(142,95,207,0.15)', borderRadius: 24,
                boxShadow: '0 25px 80px rgba(71,17,143,0.2)',
              }}
            >
              {/* Header */}
              <div style={{
                padding: '20px 24px 16px',
                borderBottom: '1px solid rgba(142,95,207,0.1)',
                display: 'flex', alignItems: 'center', gap: 12,
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: modalMov === 'sangria' ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
                }}>
                  {modalMov === 'sangria'
                    ? <ArrowDown style={{ width: 18, height: 18, color: '#EF4444' }} />
                    : <ArrowUp style={{ width: 18, height: 18, color: '#10B981' }} />
                  }
                </div>
                <h2 style={{ fontSize: 16, fontWeight: 700, fontFamily: 'Gilroy', color: '#1F2937', margin: 0 }}>
                  {modalMov === 'sangria' ? 'Registrar Sangria' : 'Registrar Suprimento'}
                </h2>
              </div>

              <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={labelStyle}>Valor (R$)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0,00"
                    value={valorMov}
                    onChange={e => {
                      const digits = e.target.value.replace(/\D/g, '');
                      const num = parseInt(digits || '0', 10) / 100;
                      setValorMov(num ? num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
                    }}
                    autoFocus
                    style={{
                      ...inputStyle,
                      fontSize: '2rem', fontWeight: 800, textAlign: 'center', padding: 16,
                      background: modalMov === 'sangria' ? 'rgba(239,68,68,0.04)' : 'rgba(16,185,129,0.04)',
                      border: `2px solid ${modalMov === 'sangria' ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)'}`,
                      borderRadius: 16,
                      color: modalMov === 'sangria' ? '#EF4444' : '#10B981',
                    }}
                    onFocus={e => {
                      const c = modalMov === 'sangria' ? '#EF4444' : '#10B981';
                      const cAlpha = modalMov === 'sangria' ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)';
                      e.target.style.borderColor = c;
                      e.target.style.boxShadow = `0 0 0 3px ${cAlpha}`;
                    }}
                    onBlur={e => { e.target.style.borderColor = modalMov === 'sangria' ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)'; e.target.style.boxShadow = 'none'; }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Motivo</label>
                  <input
                    placeholder="Descreva o motivo..."
                    value={motivoMov}
                    onChange={e => setMotivoMov(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleRegistrarMov()}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ padding: '14px 24px', borderTop: '1px solid rgba(142,95,207,0.1)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  onClick={() => setModalMov(null)}
                  style={{ padding: '9px 18px', fontSize: 13, fontWeight: 600, borderRadius: 10, border: '1px solid rgba(142,95,207,0.2)', background: 'transparent', color: '#6B7280', cursor: 'pointer', fontFamily: 'Gilroy' }}
                >Cancelar</button>
                <button
                  onClick={handleRegistrarMov}
                  disabled={salvandoMov}
                  style={{
                    padding: '9px 20px', fontSize: 13, fontWeight: 700, borderRadius: 10, border: 'none',
                    background: salvandoMov ? 'rgba(0,0,0,0.2)' : modalMov === 'sangria' ? 'var(--erro)' : 'var(--sucesso)',
                    color: '#fff', cursor: salvandoMov ? 'not-allowed' : 'pointer', fontFamily: 'Gilroy',
                  }}
                >{salvandoMov ? 'Salvando...' : 'Confirmar'}</button>
              </div>
            </DialogContent>
          </Dialog>

          {/* ── Modal Fechar Caixa ── */}
          <Dialog open={modalFechar} onOpenChange={open => !open && setModalFechar(false)}>
            <DialogContent
              className="sm:max-w-md p-0"
              style={{
                background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(30px)',
                WebkitBackdropFilter: 'blur(30px)',
                border: '1px solid rgba(142,95,207,0.15)', borderRadius: 24,
                boxShadow: '0 25px 80px rgba(71,17,143,0.2)',
              }}
            >
              <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid rgba(142,95,207,0.1)', display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Lock style={{ width: 18, height: 18, color: '#EF4444' }} />
                </div>
                <h2 style={{ fontSize: 16, fontWeight: 700, fontFamily: 'Gilroy', color: '#1F2937', margin: 0 }}>Fechar Caixa</h2>
              </div>

              <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Resumo em grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[
                    { label: 'Saldo Inicial', value: fmtBRL(Number(sessaoAtiva.opening_amount)), color: '#3B82F6' },
                    { label: 'Entradas',      value: fmtBRL(totais.total + totalSuprimentos),  color: '#10B981' },
                    { label: 'Saídas',        value: fmtBRL(totalSangrias),                    color: '#EF4444' },
                    { label: 'Saldo Esperado',value: fmtBRL(valorEsperado),                    color: '#8E5FCF' },
                  ].map(({ label, value, color }) => (
                    <div key={label} style={{ background: 'rgba(142,95,207,0.04)', border: '1px solid rgba(142,95,207,0.1)', borderRadius: 12, padding: '12px 14px' }}>
                      <p style={{ fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase', color: '#9CA3AF', fontFamily: 'Gilroy', marginBottom: 4 }}>{label}</p>
                      <p style={{ fontSize: '1rem', fontWeight: 800, fontFamily: 'Gilroy', color, margin: 0 }}>{value}</p>
                    </div>
                  ))}
                </div>

                {/* Detalhes de vendas */}
                <div style={{ background: 'rgba(142,95,207,0.04)', border: '1px solid rgba(142,95,207,0.1)', borderRadius: 12, padding: '12px 14px' }}>
                  {[
                    { label: 'Dinheiro',      valor: totais.dinheiro },
                    { label: 'Débito',        valor: totais.debito },
                    { label: 'Crédito',       valor: totais.credito },
                    { label: 'Pix',           valor: totais.pix },
                    { label: 'Sangrias',      valor: totalSangrias },
                    { label: 'Suprimentos',   valor: totalSuprimentos },
                  ].map(({ label, valor }) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '0.8rem', fontFamily: 'Gilroy', borderBottom: '1px solid rgba(142,95,207,0.06)' }}>
                      <span style={{ color: '#6B7280' }}>{label}</span>
                      <span style={{ fontWeight: 600, color: '#1F2937' }}>{fmtBRL(valor)}</span>
                    </div>
                  ))}
                </div>

                {/* Input valor físico */}
                <div>
                  <label style={labelStyle}>Valor em dinheiro contado na gaveta (R$)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0,00"
                    value={valorFisico}
                    onChange={e => {
                      const digits = e.target.value.replace(/\D/g, '');
                      const num = parseInt(digits || '0', 10) / 100;
                      setValorFisico(num ? num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
                    }}
                    autoFocus
                    style={{
                      ...inputStyle,
                      fontSize: '1.75rem', fontWeight: 800, textAlign: 'center', padding: 16,
                      background: 'rgba(142,95,207,0.04)',
                      border: '2px solid rgba(142,95,207,0.2)',
                      borderRadius: 16, color: '#8E5FCF',
                    }}
                    onFocus={e => { e.target.style.borderColor = '#8E5FCF'; e.target.style.boxShadow = '0 0 0 3px rgba(142,95,207,0.15)'; }}
                    onBlur={e => { e.target.style.borderColor = 'rgba(142,95,207,0.2)'; e.target.style.boxShadow = 'none'; }}
                  />
                </div>

                {/* Quebra em tempo real */}
                {valorFisico && (
                  <div style={{
                    padding: 16, borderRadius: 14, transition: 'all 0.3s',
                    background: diferenca === 0 ? 'rgba(16,185,129,0.08)' : diferenca > 0 ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                    border: `1px solid ${diferenca === 0 ? 'rgba(16,185,129,0.2)' : diferenca > 0 ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)'}`,
                  }}>
                    <p style={{
                      fontSize: '1.25rem', fontWeight: 700, fontFamily: 'Gilroy', textAlign: 'center', margin: 0,
                      color: diferenca === 0 ? '#10B981' : diferenca > 0 ? '#10B981' : '#EF4444',
                    }}>
                      {diferenca === 0
                        ? 'Caixa conferido'
                        : diferenca > 0
                          ? `Sobra de ${fmtBRL(diferenca)}`
                          : `Falta de ${fmtBRL(Math.abs(diferenca))}`
                      }
                    </p>
                    <p style={{ fontSize: '0.75rem', color: '#9CA3AF', fontFamily: 'Gilroy', textAlign: 'center', marginTop: 4 }}>
                      Esperado: {fmtBRL(valorEsperado)} · Contado: {fmtBRL(valorFisicoNum)}
                    </p>
                  </div>
                )}

                {/* Observações */}
                <div>
                  <label style={labelStyle}>Observações (opcional)</label>
                  <Textarea
                    placeholder="Alguma observação sobre o fechamento..."
                    value={obsFechar}
                    onChange={e => setObsFechar(e.target.value)}
                    style={{ ...inputStyle, resize: 'none', minHeight: 60 }}
                    rows={2}
                  />
                </div>
              </div>

              <div style={{ padding: '14px 24px', borderTop: '1px solid rgba(142,95,207,0.1)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  onClick={() => setModalFechar(false)}
                  style={{ padding: '9px 18px', fontSize: 13, fontWeight: 600, borderRadius: 10, border: '1px solid rgba(142,95,207,0.2)', background: 'transparent', color: '#6B7280', cursor: 'pointer', fontFamily: 'Gilroy' }}
                >Cancelar</button>
                <button
                  onClick={handleFecharCaixa}
                  disabled={fechando}
                  style={{
                    padding: '14px 24px', fontSize: 13, fontWeight: 700, borderRadius: 14, border: 'none',
                    background: fechando ? 'rgba(239,68,68,0.4)' : 'var(--erro)',
                    color: '#fff', cursor: fechando ? 'not-allowed' : 'pointer', fontFamily: 'Gilroy',
                    width: '100%',
                  }}
                >{fechando ? 'Fechando...' : 'Confirmar Fechamento'}</button>
              </div>
            </DialogContent>
          </Dialog>

          {/* ── Modal Nova Venda ── */}
          <NovaVendaDialog
            open={modalVenda}
            onOpenChange={setModalVenda}
            onVendaSalva={handleVendaSalva}
            dataFixaHoje
          />
        </TelaPagina>
      )}
    </OrdenarMovimentos>
  );
}

/** A ordenação precisa de um hook, e a tela de caixa aberto só existe depois dos returns antecipados. */
type ColunaMov = 'quando' | 'tipo' | 'descricao' | 'pagamento' | 'valor';
type MovimentoLinha = { kind: string; quando: string; descricao: string; pagamento: string; valor: number; entrada: boolean };
function OrdenarMovimentos<M extends MovimentoLinha>({ movimentos, children }: {
  movimentos: M[];
  children: (ordenados: M[], ordem: Ordem<ColunaMov>, alternar: (c: ColunaMov) => void) => React.ReactNode;
}) {
  const { ordenados, ordem, alternar } = useOrdenacao<M, ColunaMov>(movimentos, (m, c) => {
    switch (c) {
      case 'quando': return m.quando;
      case 'tipo': return m.kind;
      case 'descricao': return m.descricao;
      case 'pagamento': return m.pagamento;
      case 'valor': return m.entrada ? m.valor : -m.valor;
    }
  }, { coluna: 'quando', direcao: 'desc' });
  return <>{children(ordenados, ordem, alternar)}</>;
}
