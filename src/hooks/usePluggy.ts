import { useState } from 'react'
import { api } from '@/lib/api'
import { registrarErro } from '@/lib/logSeguro';

/**
 * Hook Pluggy — TODO o tráfego com a API Pluggy é proxied via Edge Functions.
 * O navegador nunca recebe a API key (apenas connect tokens efêmeros do widget).
 */
export function usePluggy() {
  const [loading, setLoading] = useState(false)
  const [importando, setImportando] = useState(false)

  /** Solicita um connect token (curto, seguro) para abrir o widget Pluggy. */
  const criarConnectToken = async (): Promise<string | null> => {
    setLoading(true)
    try {
      const { data, error } = await api.functions.invoke('pluggy-token')
      if (error) throw error
      return (data?.connectToken as string) ?? null
    } catch (err) {
      registrarErro('Erro ao obter connect token Pluggy:', err)
      return null
    } finally {
      setLoading(false)
    }
  }

  /**
   * Após conectar via Open Finance, dispara a importação dos últimos 90 dias
   * de transações via Edge Function (server-side). A API key Pluggy permanece
   * sempre no servidor.
   */
  const importarTransacoesPluggy = async (
    itemId: string,
    contaBancariaId: string,
    companyId: string,
  ): Promise<{ importadas: number; saldo: number | null; error?: string }> => {
    setImportando(true)
    try {
      const { data, error } = await api.functions.invoke('pluggy-sync', {
        body: {
          itemId,
          contaId: contaBancariaId,
          companyId,
        },
      })
      if (error) {
        return { importadas: 0, saldo: null, error: error.message }
      }
      return {
        importadas: data?.importadas ?? 0,
        saldo: data?.saldoAtual ?? null,
        error: data?.error,
      }
    } catch (err) {
      registrarErro('Erro ao importar transações Pluggy:', err)
      return { importadas: 0, saldo: null, error: (err as Error).message }
    } finally {
      setImportando(false)
    }
  }

  /** Sincronização recorrente — mesma rota server-side. */
  const sincronizarTransacoes = async (
    itemId: string,
    contaBancariaId: string,
    companyId: string,
  ) => importarTransacoesPluggy(itemId, contaBancariaId, companyId)

  return {
    loading,
    importando,
    criarConnectToken,
    importarTransacoesPluggy,
    sincronizarTransacoes,
  }
}
