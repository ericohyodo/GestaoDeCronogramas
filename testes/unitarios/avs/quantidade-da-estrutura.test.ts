/** Quantidade da estrutura: 3 casas fixas e vírgula decimal (grama no kg não pode sumir). */
import { describe, expect, it } from 'vitest';
import { formatarQuantidade, lerQuantidadeDigitada } from '../../../renderer/modulos/avs/quantidade-da-embalagem';

describe('quantidade da estrutura com 3 casas', () => {
  it('formata sempre com 3 casas em pt-BR', () => {
    expect(formatarQuantidade('0.065')).toBe('0,065');
    expect(formatarQuantidade('1')).toBe('1,000');
    expect(formatarQuantidade('1250.5')).toBe('1.250,500');
    expect(formatarQuantidade('')).toBe('');
  });

  it('aceita vírgula ou ponto e até 3 casas', () => {
    expect(lerQuantidadeDigitada('0,065')).toBe('0.065');
    expect(lerQuantidadeDigitada('0.065')).toBe('0.065');
    expect(lerQuantidadeDigitada(',5')).toBe('.5');
    expect(lerQuantidadeDigitada('')).toBe('');
  });

  it('recusa a 4ª casa e texto inválido', () => {
    for (const ruim of ['0,0655', 'abc', '1,2,3', '-1', ',']) expect(lerQuantidadeDigitada(ruim)).toBeNull();
  });
});
