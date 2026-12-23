import type { CodificadorBase64 } from '../aplicacao/portas/codificador-base64';

/** Base64 com o `Buffer` do Node (fica na infraestrutura; a aplicação só conhece a porta). */
export const codificadorBase64Node: CodificadorBase64 = {
  decodificar: (base64) => new Uint8Array(Buffer.from(base64, 'base64')),
  codificar: (bytes) => Buffer.from(bytes).toString('base64'),
};
