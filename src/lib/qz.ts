// QZ Tray empacotado pelo build (versão fixa do package.json), não carregado de CDN.
import qz from 'qz-tray';

let configurado = false;

/**
 * Modo adotado em todos os ambientes: QZ Tray SEM assinatura.
 * Decisão do projeto: não usamos certificado/chave real; o QZ Tray pede ao
 * usuário que autorize as impressões. Não há fallback: este é o único modo,
 * e o backend não tem (nem precisa de) rotas de certificado ou assinatura.
 * Para passar a assinar, implemente as rotas no backend e troque as duas
 * promises abaixo por chamadas a elas.
 */
export function obterQz() {
  if (configurado) return qz;
  configurado = true;
  qz.security.setSignatureAlgorithm('SHA512');
  qz.security.setCertificatePromise((resolve: (v: string) => void) => resolve(''));
  qz.security.setSignaturePromise(() => (resolve: (v: string) => void) => resolve(''));
  return qz;
}
