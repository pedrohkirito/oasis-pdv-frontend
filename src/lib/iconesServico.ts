/** Ícones que a categoria de serviço pode ter. O banco guarda só o `id`. */
export const ICONES_SERVICO = [
  { id: 'wrench', nome: 'Ferramenta' },
  { id: 'scissors', nome: 'Tesoura' },
  { id: 'sparkles', nome: 'Limpeza e beleza' },
  { id: 'brush', nome: 'Pintura' },
  { id: 'hammer', nome: 'Obra' },
  { id: 'zap', nome: 'Elétrica' },
  { id: 'droplet', nome: 'Hidráulica' },
  { id: 'car', nome: 'Veículo' },
  { id: 'truck', nome: 'Entrega' },
  { id: 'monitor', nome: 'Informática' },
  { id: 'smartphone', nome: 'Celular' },
  { id: 'camera', nome: 'Foto e vídeo' },
  { id: 'graduation-cap', nome: 'Aulas' },
  { id: 'heart-pulse', nome: 'Saúde' },
  { id: 'dumbbell', nome: 'Treino' },
  { id: 'paw-print', nome: 'Animais' },
  { id: 'utensils', nome: 'Alimentação' },
  { id: 'shirt', nome: 'Roupas' },
  { id: 'flower', nome: 'Jardim e flores' },
  { id: 'briefcase', nome: 'Consultoria' },
] as const;

export type IconeServico = (typeof ICONES_SERVICO)[number]['id'];

/** Valor do banco só vale se estiver na lista; qualquer outro usa o ícone padrão da tela. */
export const iconeValido = (valor: unknown): IconeServico | null =>
  ICONES_SERVICO.find((i) => i.id === valor)?.id ?? null;
