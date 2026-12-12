/** Lembra quais categorias do menu lateral estão abertas, por navegador. */

export const CHAVE_MENU = 'oasis:menu-categorias';

export type CategoriasAbertas = Record<string, boolean>;

type Armazenamento = Pick<Storage, 'getItem' | 'setItem'>;

export function lerCategorias(armazenamento?: Armazenamento): CategoriasAbertas {
  try {
    const salvo: unknown = JSON.parse((armazenamento ?? localStorage).getItem(CHAVE_MENU) ?? '{}');
    if (!salvo || typeof salvo !== 'object' || Array.isArray(salvo)) return {};
    return Object.fromEntries(
      Object.entries(salvo).filter(([, aberta]) => typeof aberta === 'boolean'),
    ) as CategoriasAbertas;
  } catch {
    return {};
  }
}

export function salvarCategorias(categorias: CategoriasAbertas, armazenamento?: Armazenamento): void {
  try {
    (armazenamento ?? localStorage).setItem(CHAVE_MENU, JSON.stringify(categorias));
  } catch {
    // Armazenamento bloqueado: o menu continua funcionando, só não lembra.
  }
}
