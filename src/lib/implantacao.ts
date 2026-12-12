/** Implantação da loja: etapas marcadas só com dados confirmados da empresa ativa. */

export type EstadoEtapa = 'feita' | 'pendente' | 'carregando' | 'erro';

export interface Consulta {
  /** true quando existe ao menos um registro; undefined enquanto não respondeu. */
  data?: boolean;
  isError: boolean;
}

/** Só é "feita" com resposta positiva: carregando ou com falha, nunca. */
export function estadoDaEtapa({ data, isError }: Consulta): EstadoEtapa {
  if (isError) return 'erro';
  if (data === undefined) return 'carregando';
  return data ? 'feita' : 'pendente';
}

/** Nível criado pela empresa; os do sistema não contam. Sem resposta sobre o nível, conta como próprio. */
export function ehNivelProprio(nivelId: string | null | undefined, nivel: { is_system?: boolean } | null) {
  return !!nivelId && nivel?.is_system !== true;
}

/** Só o administrador da conta, sem nível de acesso próprio, e com o papel já confirmado. */
export function veImplantacao(papelPronto: boolean, papel: string | null, temNivelProprio: boolean) {
  return papelPronto && papel === 'admin' && !temNivelProprio;
}
