import type { AreaEquipeAvDTO, AvDetalheDTO, AvResumoDTO, MembroAreaDTO } from '@contratos/avs.contrato';
import { AREAS_EQUIPE_AV } from '@contratos/avs.contrato';
import type { Av } from '../dominio/av';
import { obterEtapaAv } from '../dominio/etapa-av';

export function construirMapaDeNomes(usuarios: { id: string; nome: string }[]): Map<string, string> {
  return new Map(usuarios.map((usuario) => [usuario.id, usuario.nome]));
}

function paraMembros(av: Av, nomesPorId: Map<string, string>): Partial<Record<AreaEquipeAvDTO, MembroAreaDTO>> {
  const resultado: Partial<Record<AreaEquipeAvDTO, MembroAreaDTO>> = {};
  const membros = av.membros;
  for (const area of AREAS_EQUIPE_AV) {
    const id = membros[area];
    if (id) resultado[area] = { id, nome: nomesPorId.get(id) ?? id };
  }
  return resultado;
}

export function paraAvResumoDTO(av: Av, nomesPorId: Map<string, string>): AvResumoDTO {
  return {
    id: av.id,
    tipo: av.tipo,
    composicao: av.composicao,
    itemPortfolioId: av.itemPortfolioId,
    numero: av.numero,
    cliente: av.cliente,
    descricao: av.descricao,
    codigo: av.codigo,
    complexidade: av.complexidade,
    prazoCliente: av.prazoCliente,
    etapaAtual: obterEtapaAv(av.etapaAtual),
    membros: paraMembros(av, nomesPorId),
    propostaEnviada: av.propostaEnviada,
    criadoEm: av.criadoEm.toISOString(),
    grupo: av.grupoId ? { id: av.grupoId, nome: av.grupoNome ?? '' } : null,
    historico: av.historico,
  };
}

export function paraAvDetalheDTO(av: Av, nomesPorId: Map<string, string>, versaoComercial: number): AvDetalheDTO {
  return {
    ...paraAvResumoDTO(av, nomesPorId),
    itens: av.itens,
    camposPendentes: av.camposPendentes ?? [],
    pasta: av.pasta,
    criadoPorNome: av.criadoPor ? (nomesPorId.get(av.criadoPor) ?? null) : null,
    codigo: av.codigo,
    solicitante: av.solicitante,
    desenhoClienteRef: av.desenhoClienteRef,
    contatoComercial: av.contatoComercial,
    emailComercial: av.emailComercial,
    foneComercial: av.foneComercial,
    contatoTecnico: av.contatoTecnico,
    dataFechamento: av.dataFechamento,
    programa: av.programa,
    volumeAnual: av.volumeAnual,
    anoSopEop: av.anoSopEop,
    respAbertura: av.respAbertura,
    linha: av.linha,
    origemProjeto: av.origemProjeto,
    familia: av.familia,
    localEntrega: av.localEntrega,
    conceitoLogistico: av.conceitoLogistico,
    respEmbalagem: av.respEmbalagem,
    infoComplementarComercial: av.infoComplementarComercial,
    dataProposta: av.dataProposta ? av.dataProposta.toISOString() : null,
    cronogramaId: av.cronogramaId,
    versaoComercial,
  };
}
