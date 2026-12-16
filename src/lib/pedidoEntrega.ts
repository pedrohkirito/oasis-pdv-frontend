/**
 * Identificação do pedido de entrega. O servidor não numera os pedidos (grava 0): nesse caso
 * vale o começo do id, como nos pedidos de compra, que é único e não muda.
 */
export function numeroDoPedido(pedido: { id: string; order_number?: number | string | null }): string {
  const numero = Number(pedido.order_number) || 0;
  return numero > 0 ? String(numero).padStart(5, '0') : pedido.id.slice(0, 8).toUpperCase();
}
