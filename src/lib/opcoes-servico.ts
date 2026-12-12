import { api } from '@/lib/api';
import type { OpcaoServico } from '@/lib/servicos';

export async function buscarOpcoes(productId: string): Promise<OpcaoServico[]> {
  const { data, error } = await (api
    .from('service_option')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: true }) as any);
  if (error) throw error;
  return (data || []) as OpcaoServico[];
}

/** Opção ainda não gravada usa id começando por "novo-". */
export const opcaoNova = (opcao: { id: string }) => opcao.id.startsWith('novo-');

/** O servidor substitui a lista inteira numa transação: nunca fica gravada pela metade. */
export async function salvarOpcoes(productId: string, atuais: OpcaoServico[]) {
  const { error } = await api.rpc('save_service_options', {
    p_product_id: productId,
    p_options: atuais.map((o) => ({
      id: opcaoNova(o) ? null : o.id,
      kind: o.kind,
      name: o.name,
      price: o.price,
      // A tela não mostra o custo, mas sem ele aqui o servidor apagaria o valor já gravado.
      cost: o.cost ?? null,
      included_quantity: o.included_quantity,
    })),
  });
  if (error) throw error;
}
