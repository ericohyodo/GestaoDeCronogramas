import { randomInt } from 'node:crypto';
import type { GeradorDeCodigo } from '../aplicacao/casos-de-uso/redefinir-por-codigo';

/** Código de 6 dígitos com sorteio criptográfico (inclui zeros à esquerda). */
export const gerarCodigoDeSeisDigitos: GeradorDeCodigo = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
