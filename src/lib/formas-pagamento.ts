export const FORMAS_PADRAO = ['Dinheiro', 'PIX', 'Cartão de Crédito', 'Cartão de Débito', 'Boleto'];

/**
 * Nomes das formas ativas, sem repetir. Sem cadastro (a empresa nunca abriu a configuração)
 * ou com todas desativadas, valem as padrão: a venda não pode ficar sem opção.
 */
export function nomesDasFormas(cadastro: { name: string; active: boolean }[] | null | undefined): string[] {
  const ativas = [...new Set((cadastro ?? []).filter((f) => f.active).map((f) => f.name))];
  return ativas.length > 0 ? ativas : FORMAS_PADRAO;
}

/** Acrescenta valores já gravados que saíram do cadastro (ou nunca entraram, como "A definir"). */
export function comValoresAtuais(formas: string[], atuais: (string | null | undefined)[]): string[] {
  return [...new Set([...formas, ...atuais.filter((v): v is string => Boolean(v))])];
}
