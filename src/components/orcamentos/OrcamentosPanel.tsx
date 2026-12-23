import { resumoOpcoes, type RetratoServico } from '@/lib/servicos'
import { useState, useMemo, useEffect } from 'react'
import { useOrcamentos } from '@/hooks/useOrcamentos'
import { api } from '@/lib/api'
import { buscarVariacoes, rotuloVariacao } from '@/components/vendas/SeletorVariacao'
import { itensSemVariacao, sugerirVariacao } from '@/lib/variacaoOrcamento'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { NovoOrcamentoDialog } from './NovoOrcamentoDialog'
import { PDFOrcamento } from './PDFOrcamento'
import { useUserRole } from '@/hooks/useUserRole'
import { useToast } from '@/hooks/use-toast'
import {
  Plus, FileText, Send, CheckCircle2, XCircle, ShoppingCart, Trash2, List, Columns3, AlertTriangle, Clock,
} from 'lucide-react'
import { format, isPast, parseISO, differenceInDays, differenceInCalendarDays, endOfDay } from 'date-fns'
import { cn } from '@/lib/utils'
import { BotaoFiltros, CampoBusca, FaixaAviso, GrupoFiltro, TelaPagina, Th, linhaClicavel, useOrdenacao } from '@/components/telas/Tela'
import { ptBR } from 'date-fns/locale'

// ─── Types ────────────────────────────────────────────────────────────────────

type StatusOrcamento =
  | 'rascunho' | 'enviado' | 'aprovado'
  | 'recusado' | 'expirado' | 'convertido'

interface OrcamentoItem {
  options?: RetratoServico | null
  id: string
  product_name: string
  variacao?: string
  quantidade: number
  unit_price: number
  item_discount?: number
  total: number
  product_id?: string
  variant_id?: string | null
}

/** Item de orçamento antigo que precisa dizer a variação antes de virar venda. */
interface Pendencia {
  item: OrcamentoItem
  opcoes: { id: string; rotulo: string; estoque: number }[]
}

interface Orcamento {
  id: string
  numero: string
  status: StatusOrcamento
  customer_name?: string
  customer_email?: string
  customer_phone?: string
  validade?: string
  subtotal: number
  desconto?: number
  total: number
  observacoes?: string
  payment_terms?: string
  created_at: string
  sale_id?: string
  orcamento_itens?: OrcamentoItem[]
}

// ─── Config de status ─────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<StatusOrcamento, { label: string; cor: string; bg: string }> = {
  rascunho:   { label: 'Rascunho',   cor: '#6B7280', bg: 'rgba(107,114,128,0.1)' },
  enviado:    { label: 'Enviado',    cor: '#3B82F6', bg: 'rgba(59,130,246,0.1)'  },
  aprovado:   { label: 'Aprovado',   cor: '#10B981', bg: 'rgba(16,185,129,0.1)'  },
  recusado:   { label: 'Recusado',   cor: '#EF4444', bg: 'rgba(239,68,68,0.1)'   },
  expirado:   { label: 'Vencido',    cor: '#F59E0B', bg: 'rgba(245,158,11,0.1)'  },
  convertido: { label: 'Convertido', cor: '#8E5FCF', bg: 'rgba(142,95,207,0.1)'  },
}


// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtBRL  = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtData = (iso: string) => { try { return format(parseISO(iso), 'dd/MM/yyyy', { locale: ptBR }) } catch { return iso } }

const getValidadeColor = (val: string | undefined, status: StatusOrcamento): string => {
  if (!val) return '#9CA3AF'
  if (status === 'convertido' || status === 'aprovado') return '#10B981'
  const date = parseISO(val)
  if (isPast(date)) return '#EF4444'
  if (differenceInDays(date, new Date()) <= 7) return '#F59E0B'
  return '#10B981'
}

// ─── Situação com bolinha (lista e kanban) ─────────────────────────────────────

const COR_SITUACAO: Record<StatusOrcamento, string> = {
  rascunho: 'var(--ot-cinza)', enviado: 'var(--ot-azul)', aprovado: 'var(--ot-verde)',
  convertido: 'var(--roxo-300)', recusado: 'var(--ot-vermelho)', expirado: 'var(--ot-sol)',
}

const SituacaoOrc = ({ status }: { status: StatusOrcamento }) => (
  <span className="ot-situacao" style={{ ['--d' as string]: COR_SITUACAO[status] ?? COR_SITUACAO.rascunho }}>
    {(STATUS_CONFIG[status] ?? STATUS_CONFIG.rascunho).label}
  </span>
)

// ─── BadgeStatus ──────────────────────────────────────────────────────────────

const BadgeStatus = ({ status }: { status: StatusOrcamento }) => {
  const c = STATUS_CONFIG[status] ?? STATUS_CONFIG.rascunho
  return (
    <span style={{
      color: c.cor, background: c.bg,
      border: `1px solid ${c.cor}40`,
      padding: '4px 12px', borderRadius: 20,
      fontSize: 12, fontWeight: 700, fontFamily: 'Gilroy',
      whiteSpace: 'nowrap' as const,
    }}>
      {c.label}
    </span>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function OrcamentosPanel() {
  const { orcamentos, loading, criarOrcamento, atualizarStatus, converterEmVenda, excluirOrcamento } = useOrcamentos()
  const { toast } = useToast()
  const { pode } = useUserRole()
  // Converter muda o orçamento e cria uma venda.
  const podeConverter = pode('orcamentos', 'edit') && pode('vendas', 'create')

  const [novoOpen,        setNovoOpen]        = useState(false)
  const [filtroSituacao,  setFiltroSituacao]  = useState<(StatusOrcamento | 'vencido')[]>([])
  const [filtroClientes,  setFiltroClientes]  = useState<string[]>([])
  const [visao,           setVisao]           = useState<'lista' | 'kanban'>('lista')
  const [busca,           setBusca]           = useState('')
  const [dataInicio,      setDataInicio]      = useState('')
  const [dataFim,         setDataFim]         = useState('')

  const [detalhesOrc,     setDetalhesOrc]     = useState<Orcamento | null>(null)
  const [pdfOrc,          setPdfOrc]          = useState<Orcamento | null>(null)
  const [aprovarOrc,      setAprovarOrc]      = useState<Orcamento | null>(null)
  const [marcarConcluida, setMarcarConcluida] = useState(false)
  const [convertendo,     setConvertendo]     = useState(false)

  // null = ainda conferindo.
  const [pendencias,      setPendencias]      = useState<Pendencia[] | null>(null)
  const [escolhas,        setEscolhas]        = useState<Record<string, string>>({})
  const [erroPendencias,  setErroPendencias]  = useState(false)

  useEffect(() => {
    setPendencias(null)
    setEscolhas({})
    setErroPendencias(false)
    if (!aprovarOrc) return
    let cancelado = false
    const conferir = async (): Promise<Pendencia[]> => {
      const itens = aprovarOrc.orcamento_itens ?? []
      const ids = [...new Set(itens.filter(i => i.product_id && !i.variant_id).map(i => i.product_id!))]
      if (ids.length === 0) return []
      const { data, error } = await api.from('product').select('id, has_variants').in('id', ids)
      if (error) throw error
      const comGrade = new Set(((data ?? []) as any[]).filter(p => p.has_variants).map(p => p.id as string))
      const opcoes = new Map(await Promise.all([...comGrade].map(async id =>
        [id, (await buscarVariacoes(id)).map(v => ({ id: v.id, rotulo: rotuloVariacao(v), estoque: v.estoque }))] as const)))
      return itensSemVariacao(itens, comGrade).map(item => ({ item, opcoes: opcoes.get(item.product_id!) ?? [] }))
    }
    conferir().then(lista => {
      if (cancelado) return
      setEscolhas(Object.fromEntries(lista.map(p => [p.item.id, sugerirVariacao(p.item.variacao, p.opcoes)])))
      setPendencias(lista)
    }).catch(() => { if (!cancelado) setErroPendencias(true) })
    return () => { cancelado = true }
  }, [aprovarOrc])

  const podeConfirmar = !convertendo && pendencias !== null && pendencias.every(p => escolhas[p.item.id])

  // ── Ações ────────────────────────────────────────────────────────────────

  const handleConverter = async () => {
    if (!aprovarOrc || !pendencias || !podeConfirmar) return
    setConvertendo(true)
    const falhou = (mensagem: string) => {
      setConvertendo(false)
      toast({ title: 'Erro ao converter', description: mensagem, variant: 'destructive' })
    }
    // Se a venda não sair, o item volta ao que era e a variação é pedida de novo.
    const desfazer = () => Promise.all(pendencias.map(({ item }) =>
      api.from('quote_item').update({ variant_id: null, variacao: item.variacao ?? null }).eq('id', item.id)))
    for (const { item, opcoes } of pendencias) {
      const escolhida = opcoes.find(v => v.id === escolhas[item.id])
      const { data, error } = await api.from('quote_item')
        .update({ variant_id: escolhas[item.id], variacao: escolhida?.rotulo ?? null })
        .eq('id', item.id)
        .select('id')
      if (error || !(data as any[] | null)?.length) {
        await desfazer()
        return falhou(error?.message ?? 'Não foi possível gravar a variação do item.')
      }
    }
    const { error } = await converterEmVenda(aprovarOrc.id)
    if (error && pendencias.length > 0) {
      await desfazer()
      return falhou(String(error))
    }
    setConvertendo(false)
    setAprovarOrc(null)
    if (error) {
      toast({ title: 'Erro ao converter', description: String(error), variant: 'destructive' })
    } else {
      toast({ title: 'Venda criada com sucesso!', description: `Orçamento ${aprovarOrc.numero} convertido.` })
    }
  }

  const handleExcluir = async (o: Orcamento) => {
    if (!confirm(`Excluir o orçamento ${o.numero}? Esta ação não pode ser desfeita.`)) return
    await excluirOrcamento(o.id)
    toast({ title: 'Orçamento excluído' })
  }

  // ── Situação mostrada: rascunho ou enviado com a validade passada conta como vencido ──

  const vencido = (o: Orcamento) =>
    (o.status === 'rascunho' || o.status === 'enviado') && !!o.validade && isPast(endOfDay(parseISO(o.validade)))
  const diasVencido = (o: Orcamento) => (o.validade ? differenceInCalendarDays(new Date(), parseISO(o.validade)) : 0)

  // ── Filtros ──────────────────────────────────────────────────────────────

  const clientes = useMemo(
    () => [...new Set((orcamentos as Orcamento[]).map(o => o.customer_name).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [orcamentos],
  )

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return (orcamentos as Orcamento[]).filter(o => {
      if (filtroSituacao.length) {
        const casa = filtroSituacao.some(f => (f === 'vencido' ? vencido(o) || o.status === 'expirado' : o.status === f))
        if (!casa) return false
      }
      if (filtroClientes.length && !filtroClientes.includes(o.customer_name || '')) return false
      if (q && !o.customer_name?.toLowerCase().includes(q) && !o.numero?.toLowerCase().includes(q)) return false
      if (dataInicio && o.created_at < new Date(dataInicio).toISOString()) return false
      if (dataFim    && o.created_at > new Date(dataFim + 'T23:59:59').toISOString()) return false
      return true
    })
    // vencido depende só da data de hoje.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orcamentos, filtroSituacao, filtroClientes, busca, dataInicio, dataFim])

  type ColunaOrc = 'situacao' | 'numero' | 'cliente' | 'validade' | 'total'
  const ordemSituacao: Record<StatusOrcamento, number> = { rascunho: 0, enviado: 1, aprovado: 2, convertido: 3, recusado: 4, expirado: 5 }
  const { ordenados, ordem, alternar } = useOrdenacao<Orcamento, ColunaOrc>(lista, (o, c) => {
    switch (c) {
      case 'situacao': return ordemSituacao[o.status] ?? 9
      case 'numero': return o.numero
      case 'cliente': return o.customer_name
      // Vencidos primeiro; os demais pela data.
      case 'validade': return o.validade ? `${vencido(o) ? 0 : 1}${o.validade}` : null
      case 'total': return Number(o.total)
    }
  }, { coluna: 'validade', direcao: 'asc' })

  const vencidos = (orcamentos as Orcamento[]).filter(vencido)
  const somaVencidos = vencidos.reduce((acc, o) => acc + Number(o.total ?? 0), 0)
  const avisoAtivo = filtroSituacao.length === 1 && filtroSituacao[0] === 'vencido'

  const filtrosAtivos = filtroSituacao.length + filtroClientes.length + (dataInicio ? 1 : 0) + (dataFim ? 1 : 0)
  const limparFiltros = () => { setFiltroSituacao([]); setFiltroClientes([]); setDataInicio(''); setDataFim('') }

  const COLUNAS_KANBAN: StatusOrcamento[] = ['rascunho', 'enviado', 'aprovado', 'convertido', 'recusado',
    ...((orcamentos as Orcamento[]).some(o => o.status === 'expirado') ? ['expirado' as const] : [])]

  const corValidade = (o: Orcamento) =>
    vencido(o) ? 'ot-txt-sol' : ['aprovado', 'convertido', 'recusado', 'expirado'].includes(o.status) ? 'ot-mudo' : undefined

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <TelaPagina
      titulo="Orçamentos"
      subtitulo="Propostas para seus clientes e quantas viraram venda"
      acoes={
        <>
          <div role="group" aria-label="Visualização" className="ot-seg">
            <button type="button" aria-pressed={visao === 'lista'} onClick={() => setVisao('lista')}><List aria-hidden="true" />Lista</button>
            <button type="button" aria-pressed={visao === 'kanban'} onClick={() => setVisao('kanban')}><Columns3 aria-hidden="true" />Kanban</button>
          </div>
          {pode('orcamentos', 'create') && (
            <button type="button" className="ot-btn ot-btn-pri" onClick={() => setNovoOpen(true)}>
              <Plus aria-hidden="true" /> Novo orçamento
            </button>
          )}
        </>
      }
    >
      {!loading && vencidos.length > 0 && (
        <FaixaAviso
          tom="sol"
          icone={AlertTriangle}
          ativo={avisoAtivo}
          onClick={() => setFiltroSituacao(avisoAtivo ? [] : ['vencido'])}
          rotulo="Filtrar a lista: orçamentos vencidos sem resposta"
        >
          <b>{vencidos.length} {vencidos.length === 1 ? 'orçamento vencido' : 'orçamentos vencidos'} sem resposta</b>, somando {fmtBRL(somaVencidos)}
        </FaixaAviso>
      )}

      <section className="ot-cartao" aria-label="Lista de orçamentos">
        <div className="ot-barra-lista">
          <CampoBusca valor={busca} onChange={setBusca} placeholder="Buscar por número ou cliente..." rotulo="Buscar orçamento" />
          <BotaoFiltros ativos={filtrosAtivos} onLimpar={limparFiltros}>
            <GrupoFiltro titulo="Situação" marcados={filtroSituacao} onChange={setFiltroSituacao}
              opcoes={[
                { valor: 'rascunho', rotulo: 'Rascunho' }, { valor: 'enviado', rotulo: 'Enviado' },
                { valor: 'aprovado', rotulo: 'Aprovado' }, { valor: 'convertido', rotulo: 'Convertido' },
                { valor: 'recusado', rotulo: 'Recusado' }, { valor: 'vencido', rotulo: 'Vencido' },
              ]} />
            <fieldset>
              <legend>Período de criação</legend>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="date" className="ot-in sm" aria-label="Criados a partir de" value={dataInicio} onChange={e => setDataInicio(e.target.value)} />
                <span className="ot-mudo" style={{ fontSize: 13 }}>até</span>
                <input type="date" className="ot-in sm" aria-label="Criados até" value={dataFim} onChange={e => setDataFim(e.target.value)} />
              </div>
            </fieldset>
            <GrupoFiltro titulo="Cliente" marcados={filtroClientes} onChange={setFiltroClientes}
              opcoes={clientes.map(c => ({ valor: c, rotulo: c }))} />
          </BotaoFiltros>
          <span className="ot-contagem">{lista.length} {lista.length === 1 ? 'orçamento' : 'orçamentos'}</span>
        </div>

        {loading ? (
          <div className="ot-vazio">Carregando…</div>
        ) : lista.length === 0 ? (
          <div className="ot-vazio">
            <strong>{orcamentos.length === 0 ? 'Nenhum orçamento criado' : 'Nenhum orçamento encontrado'}</strong>
            {orcamentos.length === 0 ? 'Crie propostas para seus clientes e converta em vendas.' : 'Tente ajustar a busca ou os filtros.'}
            {orcamentos.length === 0 && pode('orcamentos', 'create') && (
              <div style={{ marginTop: 16 }}>
                <button type="button" className="ot-btn ot-btn-pri" onClick={() => setNovoOpen(true)}><Plus aria-hidden="true" /> Criar primeiro orçamento</button>
              </div>
            )}
          </div>
        ) : visao === 'lista' ? (
          <div className="ot-rolagem">
            <table className="ot-tabela" style={{ minWidth: 820 }}>
              <thead>
                <tr>
                  <Th coluna="situacao" ordem={ordem} alternar={alternar} largura={150}>Situação</Th>
                  <Th coluna="numero" ordem={ordem} alternar={alternar} largura={170}>Número</Th>
                  <Th coluna="cliente" ordem={ordem} alternar={alternar}>Cliente</Th>
                  <Th coluna="validade" ordem={ordem} alternar={alternar} alinhar="dir" largura={150}>Validade</Th>
                  <Th coluna="total" ordem={ordem} alternar={alternar} alinhar="dir" largura={130}>Total</Th>
                </tr>
              </thead>
              <tbody>
                {ordenados.map(o => (
                  <tr
                    key={o.id}
                    {...linhaClicavel(() => setDetalhesOrc(o), `Abrir orçamento ${o.numero}`)}
                    className={cn('clicavel', vencido(o) && 'baixa')}
                  >
                    <td><SituacaoOrc status={o.status} /></td>
                    <td><span className="ot-codigo">{o.numero}</span></td>
                    <th scope="row"><span className="ot-nome">{o.customer_name || 'Sem cliente'}</span></th>
                    <td className="dir">
                      <span className={cn('ot-num', corValidade(o))} style={{ fontWeight: vencido(o) ? 700 : 600 }}>
                        {o.validade ? fmtData(o.validade) : '—'}
                      </span>
                    </td>
                    <td className="dir"><span className="ot-valor">{fmtBRL(Number(o.total))}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ot-rolagem" style={{ paddingTop: 18 }}>
            <div className="ot-kanban" style={{ gridTemplateColumns: `repeat(${COLUNAS_KANBAN.length}, minmax(200px, 1fr))` }}>
              {COLUNAS_KANBAN.map(status => {
                const doStatus = ordenados.filter(o => o.status === status)
                return (
                  <div key={status} className="ot-kanban-col">
                    <div className="ot-kanban-topo">
                      <SituacaoOrc status={status} />
                      <span className="ot-num ot-mudo" style={{ fontSize: 13 }}>{doStatus.length}</span>
                    </div>
                    {doStatus.length === 0 ? (
                      <p className="ot-kanban-vazio">Nenhum orçamento</p>
                    ) : doStatus.map(o => (
                      <button key={o.id} type="button" className={cn('ot-kartao', vencido(o) && 'vencido')} onClick={() => setDetalhesOrc(o)}>
                        <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%' }}>
                          <span className="ot-codigo">{o.numero}</span>
                          <span className="ot-valor" style={{ fontSize: 15 }}>{fmtBRL(Number(o.total))}</span>
                        </span>
                        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--ot-forte)' }}>{o.customer_name || 'Sem cliente'}</span>
                        {o.validade && <span className="ot-num" style={{ fontSize: 13, fontWeight: 600, color: 'var(--ot-suave)' }}>Validade {fmtData(o.validade)}</span>}
                        {vencido(o) && (
                          <span className="ot-etiqueta sol" style={{ marginTop: 5 }}>
                            <Clock aria-hidden="true" />
                            {diasVencido(o) <= 0 ? 'Vence hoje' : `Vencido há ${diasVencido(o)} ${diasVencido(o) === 1 ? 'dia' : 'dias'}`}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {/* ── Modal Novo Orçamento ───────────────────────────────────────── */}
      <NovoOrcamentoDialog
        open={novoOpen}
        onOpenChange={setNovoOpen}
        onSalvo={() => {}}
        criarOrcamento={criarOrcamento}
      />

      {/* ── Modal Aprovar / Converter ──────────────────────────────────── */}
      <Dialog open={!!aprovarOrc} onOpenChange={v => { if (!v && !convertendo) setAprovarOrc(null) }}>
        <DialogContent style={{
          padding: 0, overflow: 'hidden auto', maxHeight: '90vh', maxWidth: 440,
          background: 'rgba(255,255,255,0.95)',
          backdropFilter: 'blur(30px)',
          border: '1px solid rgba(142,95,207,0.15)',
          borderRadius: 24,
          boxShadow: '0 25px 80px rgba(71,17,143,0.2)',
        }}>
          {/* Header */}
          <div style={{ borderBottom: '1px solid rgba(142,95,207,0.1)', padding: '20px 24px' }}>
            <h2 style={{
              fontFamily: 'Gilroy', fontWeight: 700, fontSize: '1.1rem',
              color: 'var(--titulo)',
              margin: 0,
            }}>
              Aprovar e Converter em Venda
            </h2>
          </div>

          {/* Body */}
          {aprovarOrc && (
            <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Card resumo */}
              <div style={{
                background: 'rgba(16,185,129,0.06)',
                border: '1px solid rgba(16,185,129,0.15)',
                borderRadius: 16, padding: 20,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <p style={{ fontSize: '0.75rem', color: '#9CA3AF', fontFamily: 'Gilroy', margin: '0 0 4px' }}>
                      {aprovarOrc.numero}
                    </p>
                    <p style={{ fontWeight: 700, fontSize: '1rem', fontFamily: 'Gilroy', color: '#1F2937', margin: 0 }}>
                      {aprovarOrc.customer_name || '—'}
                    </p>
                  </div>
                  <BadgeStatus status={aprovarOrc.status} />
                </div>
                <div style={{ borderTop: '1px solid rgba(16,185,129,0.1)', paddingTop: 12 }}>
                  <p style={{ fontSize: '0.8rem', color: '#6B7280', fontFamily: 'Gilroy', margin: '0 0 4px' }}>
                    {aprovarOrc.orcamento_itens?.length ?? 0} {(aprovarOrc.orcamento_itens?.length ?? 0) === 1 ? 'item' : 'itens'}
                  </p>
                  <p style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10B981', fontFamily: 'Gilroy', margin: 0 }}>
                    {fmtBRL(aprovarOrc.total)}
                  </p>
                </div>
              </div>

              {erroPendencias && (
                <p role="alert" className="text-sm text-destructive">
                  Não foi possível conferir os itens. Feche esta janela e tente de novo.
                </p>
              )}
              {!!pendencias?.length && (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Este orçamento não diz a variação destes produtos. Escolha para baixar o estoque certo. O preço orçado não muda.
                  </p>
                  {pendencias.map(({ item, opcoes }) => (
                    <div key={item.id} className="space-y-1.5">
                      <label htmlFor={`variacao-${item.id}`} className="text-sm font-medium">
                        {item.quantidade}x {item.product_name}{item.variacao ? ` (${item.variacao})` : ''}
                      </label>
                      {opcoes.length === 0 ? (
                        <p className="text-sm text-destructive">
                          Este produto não tem variações cadastradas. Cadastre em Produtos para converter.
                        </p>
                      ) : (
                        <select
                          id={`variacao-${item.id}`}
                          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                          value={escolhas[item.id] ?? ''}
                          disabled={convertendo}
                          onChange={e => setEscolhas(atual => ({ ...atual, [item.id]: e.target.value }))}
                        >
                          <option value="">Escolha a variação</option>
                          {opcoes.map(v => (
                            <option key={v.id} value={v.id}>{v.rotulo} ({v.estoque} em estoque)</option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Checkbox */}
              <label style={{
                display: 'flex', alignItems: 'center', gap: 10,
                cursor: 'pointer', userSelect: 'none' as const,
                background: 'rgba(142,95,207,0.04)',
                border: '1px solid rgba(142,95,207,0.12)',
                borderRadius: 10, padding: '10px 14px',
              }}>
                <input
                  type="checkbox"
                  checked={marcarConcluida}
                  onChange={e => setMarcarConcluida(e.target.checked)}
                  style={{ accentColor: '#8E5FCF', width: 16, height: 16, cursor: 'pointer' }}
                />
                <span style={{ fontFamily: 'Gilroy', fontSize: '0.875rem', color: '#374151' }}>
                  Marcar venda como concluída imediatamente
                </span>
              </label>
            </div>
          )}

          {/* Footer */}
          <div style={{ borderTop: '1px solid rgba(142,95,207,0.1)', padding: '16px 24px', display: 'flex', gap: 10 }}>
            <button
              onClick={() => setAprovarOrc(null)}
              disabled={convertendo}
              style={{
                flex: 1, background: 'rgba(107,114,128,0.08)', color: '#6B7280',
                border: '1px solid rgba(107,114,128,0.15)',
                borderRadius: 10, padding: '10px 16px',
                fontFamily: 'Gilroy', fontWeight: 600, fontSize: '0.875rem',
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
            <button
              onClick={handleConverter}
              disabled={!podeConfirmar}
              style={{
                flex: 2, background: 'var(--sucesso)',
                color: 'white', border: 'none',
                borderRadius: 10, padding: '10px 16px',
                fontFamily: 'Gilroy', fontWeight: 700, fontSize: '0.875rem',
                cursor: podeConfirmar ? 'pointer' : 'not-allowed',
                opacity: podeConfirmar ? 1 : 0.7,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              <ShoppingCart size={16} />
              {convertendo ? 'Convertendo…' : 'Confirmar — Converter em Venda'}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Sheet Detalhes ─────────────────────────────────────────────── */}
      <Sheet open={!!detalhesOrc} onOpenChange={v => { if (!v) setDetalhesOrc(null) }}>
        <SheetContent
          className="p-0 overflow-hidden flex flex-col"
          style={{
            width: 520, maxWidth: '95vw',
            background: 'rgba(255,255,255,0.95)',
            backdropFilter: 'blur(30px)',
            borderLeft: '1px solid rgba(142,95,207,0.15)',
          }}
        >
          {detalhesOrc && (
            <>
              {/* Header */}
              <div style={{ borderBottom: '1px solid rgba(142,95,207,0.1)', padding: '24px', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' as const }}>
                  <span style={{ fontFamily: 'Gilroy', fontWeight: 600, fontSize: '0.75rem', color: '#9CA3AF', letterSpacing: '0.05em' }}>
                    {detalhesOrc.numero}
                  </span>
                  <BadgeStatus status={detalhesOrc.status} />
                </div>
                <p style={{ fontFamily: 'Gilroy', fontWeight: 800, fontSize: '1.25rem', color: '#1F2937', margin: '0 0 16px' }}>
                  {detalhesOrc.customer_name || 'Sem cliente'}
                </p>
                <button
                  onClick={() => { setPdfOrc(detalhesOrc); setDetalhesOrc(null) }}
                  style={{
                    background: 'rgba(142,95,207,0.08)', color: '#8E5FCF',
                    border: '1px solid rgba(142,95,207,0.2)',
                    borderRadius: 8, padding: '7px 14px',
                    fontFamily: 'Gilroy', fontWeight: 600, fontSize: '0.8rem',
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                  }}
                >
                  <FileText size={13} /> Gerar PDF
                </button>
                {pode('orcamentos', 'delete') && (
                  <button
                    onClick={() => { const o = detalhesOrc; setDetalhesOrc(null); handleExcluir(o) }}
                    style={{
                      marginLeft: 8, background: 'rgba(239,68,68,0.08)', color: '#EF4444',
                      border: '1px solid rgba(239,68,68,0.2)',
                      borderRadius: 8, padding: '7px 14px',
                      fontFamily: 'Gilroy', fontWeight: 600, fontSize: '0.8rem',
                      cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                    }}
                  >
                    <Trash2 size={13} /> Excluir
                  </button>
                )}
              </div>

              {/* Body */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
                {/* Informações */}
                <p style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.1em', color: '#9CA3AF', fontFamily: 'Gilroy', textTransform: 'uppercase', margin: '0 0 12px' }}>
                  Informações
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
                  <div>
                    <p style={{ fontSize: '0.72rem', color: '#9CA3AF', fontFamily: 'Gilroy', margin: '0 0 4px' }}>Cliente</p>
                    <p style={{ fontWeight: 600, fontFamily: 'Gilroy', color: '#1F2937', margin: 0, fontSize: '0.875rem' }}>
                      {detalhesOrc.customer_name || '—'}
                    </p>
                    {detalhesOrc.customer_phone && (
                      <p style={{ fontSize: '0.78rem', color: '#6B7280', fontFamily: 'Gilroy', margin: '2px 0 0' }}>{detalhesOrc.customer_phone}</p>
                    )}
                    {detalhesOrc.customer_email && (
                      <p style={{ fontSize: '0.78rem', color: '#6B7280', fontFamily: 'Gilroy', margin: '2px 0 0' }}>{detalhesOrc.customer_email}</p>
                    )}
                  </div>
                  <div>
                    <p style={{ fontSize: '0.72rem', color: '#9CA3AF', fontFamily: 'Gilroy', margin: '0 0 4px' }}>Emitido em</p>
                    <p style={{ fontWeight: 600, fontFamily: 'Gilroy', color: '#1F2937', margin: 0, fontSize: '0.875rem' }}>
                      {fmtData(detalhesOrc.created_at)}
                    </p>
                    {detalhesOrc.validade && (
                      <>
                        <p style={{ fontSize: '0.72rem', color: '#9CA3AF', fontFamily: 'Gilroy', margin: '8px 0 4px' }}>Válido até</p>
                        <p style={{ fontWeight: 600, fontFamily: 'Gilroy', color: getValidadeColor(detalhesOrc.validade, detalhesOrc.status), margin: 0, fontSize: '0.875rem' }}>
                          {fmtData(detalhesOrc.validade)}
                        </p>
                      </>
                    )}
                  </div>
                  {detalhesOrc.payment_terms && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <p style={{ fontSize: '0.72rem', color: '#9CA3AF', fontFamily: 'Gilroy', margin: '0 0 4px' }}>Condição de pagamento</p>
                      <p style={{ fontWeight: 600, fontFamily: 'Gilroy', color: '#1F2937', margin: 0, fontSize: '0.875rem' }}>
                        {detalhesOrc.payment_terms}
                      </p>
                    </div>
                  )}
                </div>

                {/* Tabela de itens */}
                <p style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.1em', color: '#9CA3AF', fontFamily: 'Gilroy', textTransform: 'uppercase', margin: '0 0 12px' }}>
                  Itens
                </p>
                <div style={{
                  background: 'rgba(255,255,255,0.6)',
                  border: '1px solid rgba(142,95,207,0.1)',
                  borderRadius: 12, overflow: 'hidden', marginBottom: 20,
                }}>
                  <table style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: 'linear-gradient(135deg, rgba(142,95,207,0.08), rgba(71,17,143,0.05))' }}>
                        {['Produto', 'Qtd', 'Unit.', 'Total'].map((h, i) => (
                          <th key={h} style={{
                            textAlign: i === 0 ? 'left' : 'right',
                            padding: '10px 14px', fontFamily: 'Gilroy',
                            fontWeight: 600, color: '#8E5FCF', fontSize: '0.72rem',
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(detalhesOrc.orcamento_itens ?? []).map((item, idx) => (
                        <tr key={item.id} style={{
                          borderTop: '1px solid rgba(142,95,207,0.06)',
                          background: idx % 2 === 0 ? 'transparent' : 'rgba(142,95,207,0.02)',
                        }}>
                          <td style={{ padding: '10px 14px', fontFamily: 'Gilroy', color: '#374151' }}>
                            {item.product_name}
                            {item.variacao && <span style={{ color: '#9CA3AF', marginLeft: 4 }}>({item.variacao})</span>}
                            {item.options && (
                              <div style={{ color: '#6B7280', fontSize: '0.72rem' }}>{resumoOpcoes(item.options, item.unit_price).join(' · ')}</div>
                            )}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'Gilroy', color: '#6B7280' }}>{item.quantidade}</td>
                          <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'Gilroy', color: '#6B7280' }}>{fmtBRL(item.unit_price)}</td>
                          <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'Gilroy', fontWeight: 600, color: '#1F2937' }}>{fmtBRL(item.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totais */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, marginBottom: 20 }}>
                  <div style={{ display: 'flex', gap: 32, fontSize: '0.85rem' }}>
                    <span style={{ color: '#9CA3AF', fontFamily: 'Gilroy' }}>Subtotal</span>
                    <span style={{ fontFamily: 'Gilroy', color: '#374151', minWidth: 110, textAlign: 'right' }}>{fmtBRL(detalhesOrc.subtotal)}</span>
                  </div>
                  {(detalhesOrc.desconto ?? 0) > 0 && (
                    <div style={{ display: 'flex', gap: 32, fontSize: '0.85rem' }}>
                      <span style={{ color: '#EF4444', fontFamily: 'Gilroy' }}>Desconto</span>
                      <span style={{ fontFamily: 'Gilroy', color: '#EF4444', minWidth: 110, textAlign: 'right' }}>
                        - {fmtBRL(detalhesOrc.desconto!)}
                      </span>
                    </div>
                  )}
                  <div style={{
                    display: 'flex', gap: 32, fontSize: '0.95rem', fontWeight: 700,
                    borderTop: '1px solid rgba(142,95,207,0.1)', paddingTop: 8, marginTop: 4,
                  }}>
                    <span style={{ fontFamily: 'Gilroy', color: '#1F2937' }}>TOTAL</span>
                    <span style={{ fontFamily: 'Gilroy', color: '#8E5FCF', minWidth: 110, textAlign: 'right' }}>{fmtBRL(detalhesOrc.total)}</span>
                  </div>
                </div>

                {detalhesOrc.observacoes && (
                  <div>
                    <p style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.1em', color: '#9CA3AF', fontFamily: 'Gilroy', textTransform: 'uppercase', margin: '0 0 8px' }}>
                      Observações
                    </p>
                    <p style={{ fontSize: '0.85rem', color: '#6B7280', fontFamily: 'Gilroy', whiteSpace: 'pre-wrap', margin: 0 }}>
                      {detalhesOrc.observacoes}
                    </p>
                  </div>
                )}
              </div>

              {/* Footer por status */}
              <div style={{
                borderTop: '1px solid rgba(142,95,207,0.1)',
                padding: '16px 24px', display: 'flex', gap: 10, flexShrink: 0,
              }}>
                {pode('orcamentos', 'edit') && detalhesOrc.status === 'rascunho' && (
                  <button
                    onClick={() => { atualizarStatus(detalhesOrc.id, 'enviado'); setDetalhesOrc(null) }}
                    style={{
                      flex: 1, background: 'var(--acao)',
                      color: 'white', border: 'none', borderRadius: 10,
                      padding: '12px 16px', fontFamily: 'Gilroy', fontWeight: 700,
                      fontSize: '0.875rem', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    }}
                  >
                    <Send size={15} /> Marcar como Enviado
                  </button>
                )}
                {podeConverter && detalhesOrc.status === 'rascunho' && (
                  <button
                    onClick={() => { setAprovarOrc(detalhesOrc); setDetalhesOrc(null) }}
                    style={{
                      flex: 1, background: 'var(--sucesso)',
                      color: 'white', border: 'none', borderRadius: 10,
                      padding: '12px 16px', fontFamily: 'Gilroy', fontWeight: 700,
                      fontSize: '0.875rem', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    }}
                  >
                    <CheckCircle2 size={15} /> Aprovar
                  </button>
                )}
                {pode('orcamentos', 'edit') && detalhesOrc.status === 'enviado' && (
                  <>
                    <button
                      onClick={() => { atualizarStatus(detalhesOrc.id, 'recusado'); setDetalhesOrc(null) }}
                      style={{
                        flex: 1, background: 'rgba(239,68,68,0.08)', color: '#EF4444',
                        border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10,
                        padding: '12px 16px', fontFamily: 'Gilroy', fontWeight: 600,
                        fontSize: '0.875rem', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                      }}
                    >
                      <XCircle size={15} /> Recusar
                    </button>
                    {podeConverter && (
                      <button
                        onClick={() => { setAprovarOrc(detalhesOrc); setDetalhesOrc(null) }}
                        style={{
                          flex: 1, background: 'var(--sucesso)',
                          color: 'white', border: 'none', borderRadius: 10,
                          padding: '12px 16px', fontFamily: 'Gilroy', fontWeight: 700,
                          fontSize: '0.875rem', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        }}
                      >
                        <CheckCircle2 size={15} /> Aprovar
                      </button>
                    )}
                  </>
                )}
                {podeConverter && detalhesOrc.status === 'aprovado' && (
                  <button
                    onClick={() => { setAprovarOrc(detalhesOrc); setDetalhesOrc(null) }}
                    style={{
                      flex: 1, background: 'var(--acao)',
                      color: 'white', border: 'none', borderRadius: 10,
                      padding: '12px 16px', fontFamily: 'Gilroy', fontWeight: 700,
                      fontSize: '0.875rem', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    }}
                  >
                    <ShoppingCart size={15} /> Converter em Venda
                  </button>
                )}
                {(detalhesOrc.status === 'recusado' || detalhesOrc.status === 'expirado' || detalhesOrc.status === 'convertido') && (
                  <button
                    onClick={() => setDetalhesOrc(null)}
                    style={{
                      flex: 1, background: 'rgba(107,114,128,0.08)', color: '#6B7280',
                      border: '1px solid rgba(107,114,128,0.15)', borderRadius: 10,
                      padding: '12px 16px', fontFamily: 'Gilroy', fontWeight: 600,
                      fontSize: '0.875rem', cursor: 'pointer',
                    }}
                  >
                    Fechar
                  </button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Modal PDF ──────────────────────────────────────────────────── */}
      <Dialog open={!!pdfOrc} onOpenChange={v => { if (!v) setPdfOrc(null) }}>
        <DialogContent style={{
          maxWidth: 768, maxHeight: '92vh', overflow: 'auto',
          background: 'rgba(255,255,255,0.97)',
          backdropFilter: 'blur(30px)',
          border: '1px solid rgba(142,95,207,0.15)',
          borderRadius: 20,
          padding: 0,
        }}>
          <div style={{ borderBottom: '1px solid rgba(142,95,207,0.1)', padding: '16px 24px' }}>
            <h2 style={{
              fontFamily: 'Gilroy', fontWeight: 700, fontSize: '1rem',
              color: 'var(--titulo)',
              margin: 0,
            }}>
              Pré-visualização PDF
            </h2>
          </div>
          <div style={{ padding: '0 24px 24px' }}>
            {pdfOrc && <PDFOrcamento orcamento={pdfOrc} onClose={() => setPdfOrc(null)} />}
          </div>
        </DialogContent>
      </Dialog>
    </TelaPagina>
  )
}
