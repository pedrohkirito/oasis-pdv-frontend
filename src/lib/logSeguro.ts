/**
 * Log de erro sem vazar dados. Em produção registra só o contexto e, do erro,
 * o nome e o código (nunca a mensagem, que pode trazer dados da resposta).
 * O objeto completo aparece apenas em desenvolvimento.
 */
export function registrarErro(contexto: string, ...dados: unknown[]) {
  if (import.meta.env.DEV) {
    console.error(contexto, ...dados);
    return;
  }
  const curto = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 60) : undefined);
  const erro = dados.find((d) => d && typeof d === 'object') as { name?: unknown; code?: unknown } | undefined;
  console.error(contexto, erro ? { nome: curto(erro.name), codigo: curto(erro.code) } : '');
}
