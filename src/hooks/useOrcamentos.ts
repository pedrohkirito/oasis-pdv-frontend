import { useState, useEffect } from 'react'
import { api } from '@/lib/api'
import { useEmpresa } from './useEmpresa'
import { useAuth } from './useAuth'

export function useOrcamentos() {
  const { companyId, empresaAtiva } = useEmpresa()
  const { user } = useAuth()
  const [orcamentos, setOrcamentos] = useState([])
  const [loading, setLoading] = useState(true)

  const buscarOrcamentos = async () => {
    const { data } = await api
      .from('quote')
      .select('*, quote_item(*)')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
    // A tela e o PDF usam os nomes em português.
    setOrcamentos(((data || []) as any[]).map((o: any) => ({
      ...o,
      numero: o.number,
      desconto: Number(o.discount) || 0,
      orcamento_itens: o.quote_item || [],
    })))
    setLoading(false)
  }

  const gerarNumero = () => {
    const data = new Date()
    const ano = data.getFullYear()
    const mes = String(data.getMonth() + 1).padStart(2, '0')
    const rand = Math.floor(Math.random() * 9000) + 1000
    return `ORC-${ano}${mes}-${rand}`
  }

  const criarOrcamento = async (orcamento: any, itens: any[]) => {
    const { desconto = 0, ...dados } = orcamento
    // O total de cada item já vem com o desconto dele.
    const subtotal = itens.reduce((acc, i) => acc + i.total, 0)
    const total = Math.max(0, subtotal - desconto)

    const { data, error } = await (api
      .from('quote')
      .insert({
        ...dados,
        number: gerarNumero(),
        discount: desconto,
        subtotal,
        total,
        company_id: companyId
      })
      .select().single() as any)
    if (error || !data) return { data, error: error ?? { message: 'Erro ao salvar orçamento' } }

    const { error: erroItens } = await api.from('quote_item').insert(
      itens.map(i => ({ ...i, quote_id: data.id, company_id: companyId }))
    )
    // Orçamento sem itens não serve: desfaz o cabeçalho.
    if (erroItens) await api.from('quote').delete().eq('id', data.id)
    buscarOrcamentos()
    return { data, error: erroItens }
  }

  const atualizarStatus = async (id: string, status: string) => {
    await api.from('quote')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
    buscarOrcamentos()
  }

  const converterEmVenda = async (orcamentoId: string) => {
    // O servidor cria venda, itens, estoque e contas a receber numa só transação.
    const hoje = new Date()
    const { data, error } = await api.rpc('convert_quote', {
      p_quote_id: orcamentoId,
      p_sold_on: `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`,
    })
    buscarOrcamentos()
    return { data, error: error?.message ?? null }
  }

  const excluirOrcamento = async (id: string) => {
    await api.from('quote').delete().eq('id', id)
    buscarOrcamentos()
  }

  useEffect(() => {
    if (companyId) {
      setLoading(true)
      buscarOrcamentos()
    }
  }, [companyId])

  return {
    orcamentos, loading,
    criarOrcamento, atualizarStatus,
    converterEmVenda, excluirOrcamento,
    buscarOrcamentos,
  }
}
