/** Converte bytes ↔ base64 (o domínio e a aplicação não usam `Buffer`). */
export interface CodificadorBase64 {
  decodificar(base64: string): Uint8Array;
  codificar(bytes: Uint8Array): string;
}
