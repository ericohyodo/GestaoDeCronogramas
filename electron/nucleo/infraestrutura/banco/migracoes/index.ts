import type { Migracao } from '../migrador';
import { migracao0001 } from './0001-cronogramas';
import { migracao0002 } from './0002-tarefas';
import { migracao0003 } from './0003-preferencias';
import { migracao0004 } from './0004-usuarios';
import { migracao0005 } from './0005-responsaveis';
import { migracao0006 } from './0006-fases-e-dependencias';
import { migracao0007 } from './0007-evidencia-das-tarefas';
import { migracao0008 } from './0008-configuracao-ia';
import { migracao0009 } from './0009-arquivo-de-analises';
import { migracao0010 } from './0010-data-efetiva-das-tarefas';
import { migracao0011 } from './0011-avs-perfil-usuario';
import { migracao0012 } from './0012-avs-nucleo';
import { migracao0013 } from './0013-avs-mapa-de-custo';
import { migracao0014 } from './0014-avs-eng-produto-processo';
import { migracao0015 } from './0015-avs-catalogo-materiais';
import { migracao0016 } from './0016-avs-links-de-evidencia';
import { migracao0017 } from './0017-avs-anexos';
import { migracao0018 } from './0018-avs-operacoes-e-templates';
import { migracao0019 } from './0019-sds';
import { migracao0020 } from './0020-avs-grupos';
import { migracao0021 } from './0021-presenca-de-usuarios';
import { migracao0022 } from './0022-avs-contatos';
import { migracao0023 } from './0023-avs-familia';
import { migracao0024 } from './0024-avs-campos-pendentes';
import { migracao0025 } from './0025-avs-pcp-e-complexidade';
import { migracao0026 } from './0026-ia-analises-de-avs';
import { migracao0027 } from './0027-avs-estrutura-de-produto';
import { migracao0028 } from './0028-avs-estrutura-com-componentes';
import { migracao0029 } from './0029-avs-estrutura-materia-prima';
import { migracao0030 } from './0030-controle-de-versao';
import { migracao0031 } from './0031-numeracao-unificada';
import { migracao0032 } from './0032-papeis-especiais';
import { migracao0033 } from './0033-sd-formulario';
import { migracao0034 } from './0034-avs-checklist-nao-aplica';
import { migracao0035 } from './0035-sd-parecer-do-aceite';
import { migracao0036 } from './0036-notificacoes';
import { migracao0037 } from './0037-usuarios-email';
import { migracao0038 } from './0038-responsaveis-usuario';
import { migracao0039 } from './0039-notificacoes-chave';
import { migracao0040 } from './0040-equipe-e-primeiro-acesso';
import { migracao0041 } from './0041-ia-conversas';
import { migracao0042 } from './0042-historico-antes-do-multiusuario';
import { migracao0043 } from './0043-ia-propostas';
import { migracao0044 } from './0044-sd-lead-time';
import { migracao0045 } from './0045-prazos-das-areas';
import { migracao0046 } from './0046-estrutura-pecas-por-embalagem';
import { migracao0047 } from './0047-pcp-sem-alteracoes';
import { migracao0048 } from './0048-reportes';
import { migracao0049 } from './0049-pcp-carga-em-pecas';
import { migracao0050 } from './0050-av-portfolio';
import { migracao0051 } from './0051-templates-de-operacoes';
import { migracao0052 } from './0052-perfil-dos-usuarios';
import { migracao0053 } from './0053-pasta-das-avs';
import { migracao0054 } from './0054-eng-processo-por-blocos';
import { migracao0055 } from './0055-produto-itens-similares';
import { migracao0056 } from './0056-familia-base-de-queimador';
import { migracao0057 } from './0057-croqui-por-operacao';
import { migracao0058 } from './0058-estrutura-qtd-embalagens';
import { migracao0059 } from './0059-email';
import { migracao0060 } from './0060-codigos-de-redefinicao';
import { migracao0061 } from './0061-equipe-padrao-e-embalagem';
import { migracao0062 } from './0062-proposta-design-ferkoda';
import { migracao0063 } from './0063-email-notificacoes';
import { migracao0064 } from './0064-custo-processo-eficiencia';
import { migracao0065 } from './0065-email-por-segmento';
import { migracao0066 } from './0066-pcp-eficiencia-layout-alertas';
import { migracao0067 } from './0067-eficiencia-padrao';
import { migracao0068 } from './0068-aceite-desenho-cliente';
import { migracao0069 } from './0069-av-material-processo-principal';
import { migracao0070 } from './0070-av-verificacoes';
import { migracao0071 } from './0071-av-alertas-justificados-registro';
import { migracao0072 } from './0072-ia-uso';
import { migracao0073 } from './0073-operacao-origem-pecas-hora';
import { migracao0074 } from './0074-operacao-indireta-e-oee-vigente';
import { migracao0075 } from './0075-etapa-finalizacao-comercial';
import { migracao0076 } from './0076-exclusao-de-av-e-cenarios-de-markup';
import { migracao0077 } from './0077-mensagens';
import { migracao0078 } from './0078-avs-tipos-de-composicao';
import { migracao0079 } from './0079-avs-desenhos-por-codigo';
import { migracao0080 } from './0080-avs-alteracoes-de-outros';

export const MIGRACOES: readonly Migracao[] = [
  migracao0001,
  migracao0002,
  migracao0003,
  migracao0004,
  migracao0005,
  migracao0006,
  migracao0007,
  migracao0008,
  migracao0009,
  migracao0010,
  migracao0011,
  migracao0012,
  migracao0013,
  migracao0014,
  migracao0015,
  migracao0016,
  migracao0017,
  migracao0018,
  migracao0019,
  migracao0020,
  migracao0021,
  migracao0022,
  migracao0023,
  migracao0024,
  migracao0025,
  migracao0026,
  migracao0027,
  migracao0028,
  migracao0029,
  migracao0030,
  migracao0031,
  migracao0032,
  migracao0033,
  migracao0034,
  migracao0035,
  migracao0036,
  migracao0037,
  migracao0038,
  migracao0039,
  migracao0040,
  migracao0041,
  migracao0042,
  migracao0043,
  migracao0044,
  migracao0045,
  migracao0046,
  migracao0047,
  migracao0048,
  migracao0049,
  migracao0050,
  migracao0051,
  migracao0052,
  migracao0053,
  migracao0054,
  migracao0055,
  migracao0056,
  migracao0057,
  migracao0058,
  migracao0059,
  migracao0060,
  migracao0061,
  migracao0062,
  migracao0063,
  migracao0064,
  migracao0065,
  migracao0066,
  migracao0067,
  migracao0068,
  migracao0069,
  migracao0070,
  migracao0071,
  migracao0072,
  migracao0073,
  migracao0074,
  migracao0075,
  migracao0076,
  migracao0077,
  migracao0078,
  migracao0079,
  migracao0080,
];
