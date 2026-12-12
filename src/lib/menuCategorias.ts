/**
 * Categorias abertas do menu lateral. O sistema sempre abre com todas recolhidas: o estado
 * fica só na memória (vale enquanto a página está aberta) e nada é lido de versões anteriores.
 */

export type CategoriasAbertas = Record<string, boolean>;

let dono: string | undefined;
let abertas: CategoriasAbertas = {};

export function lerCategorias(usuario: string | undefined): CategoriasAbertas {
  // Quem entra depois, na mesma aba, também começa com o menu recolhido.
  if (usuario !== dono) {
    dono = usuario;
    abertas = {};
  }
  return abertas;
}

export function guardarCategorias(categorias: CategoriasAbertas): void {
  abertas = categorias;
}
