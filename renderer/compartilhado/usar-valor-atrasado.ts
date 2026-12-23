import { useEffect, useState } from 'react';

/**
 * Devolve o valor só depois que ele para de mudar (busca digitada: uma consulta, não uma por tecla).
 * @param valor valor atual
 * @param esperaMs tempo sem mudança, em milissegundos
 */
export function useValorAtrasado<T>(valor: T, esperaMs = 300): T {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const temporizador = setTimeout(() => setAtrasado(valor), esperaMs);
    return () => clearTimeout(temporizador);
  }, [valor, esperaMs]);
  return atrasado;
}
