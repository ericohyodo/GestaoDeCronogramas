// =====================================================================================================
// Ambiente do app. `next dev` (npm run dev) roda com NODE_ENV=development; o app instalado usa o export
// estático, sempre "production". O Next troca `process.env.NODE_ENV` pelo valor na hora de montar.
// =====================================================================================================

/** O app está rodando em modo de desenvolvimento (npm run dev, banco `dados-dev`)? */
export const EH_MODO_DEV = process.env.NODE_ENV === 'development';

/** Prefixo do título da janela no modo de desenvolvimento. */
export const PREFIXO_DO_TITULO_DEV = '[DEV] ';
