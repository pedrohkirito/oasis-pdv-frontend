// Domínios aceitos para documentos externos (PDF/XML fiscais), separados por vírgula.
// Ex.: VITE_DOMINIOS_DOCUMENTOS=becoming.com.br,api.oasis.com.br (subdomínios incluídos).
const DOMINIOS = String(import.meta.env.VITE_DOMINIOS_DOCUMENTOS ?? '')
  .split(',')
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean);

/**
 * Só https e só os domínios da allowlist. Em produção, sem allowlist nada abre
 * (falha fechada); em desenvolvimento, sem allowlist aceita qualquer host https.
 */
export function urlExternaSegura(valor: unknown): string | null {
  if (!DOMINIOS.length && !import.meta.env.DEV) return null;
  if (typeof valor !== 'string') return null;
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase();
  if (DOMINIOS.length && !DOMINIOS.some((d) => host === d || host.endsWith(`.${d}`))) return null;
  return url.href;
}

/** Abre a URL numa nova aba sem dar à página aberta acesso a esta (noopener). */
export function abrirUrlExterna(valor: unknown): boolean {
  const url = urlExternaSegura(valor);
  if (!url) return false;
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}
