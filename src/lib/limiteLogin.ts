/** Espera depois de várias senhas erradas: o servidor diz quantos segundos faltam. */
export interface Bloqueio {
  email: string;
  ate: number;
}

const normalizar = (email: string) => email.trim().toLowerCase();

export function novoBloqueio(email: string, segundos: number, agora = Date.now()): Bloqueio {
  return { email: normalizar(email), ate: agora + segundos * 1000 };
}

/** Segundos que faltam para este e-mail; 0 quando já pode tentar (outro e-mail não está bloqueado). */
export function segundosRestantes(bloqueio: Bloqueio | null, email: string, agora = Date.now()) {
  if (!bloqueio || bloqueio.email !== normalizar(email)) return 0;
  return Math.max(0, Math.ceil((bloqueio.ate - agora) / 1000));
}
