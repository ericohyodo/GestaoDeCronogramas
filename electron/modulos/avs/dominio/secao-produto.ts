/** Item já existente parecido com um produto da AV (referência para a Eng. de Processo). */
export interface ItemSimilar {
  texto: string;
  /** Chave do desenho (código) a que se refere; `null` = todos ou não informado. */
  desenho: string | null;
}

export interface SecaoProduto {
  avId: string;
  descritivoTecnicoExistente: boolean | null;
  descritivoTecnicoDisponivel: boolean | null;
  descritivoTecnicoNaoAplica: boolean | null;
  desenho2dExistente: boolean | null;
  desenho2dDisponivel: boolean | null;
  desenho2dNaoAplica: boolean | null;
  desenho3dExistente: boolean | null;
  desenho3dDisponivel: boolean | null;
  desenho3dNaoAplica: boolean | null;
  desenhoInterfacesExistente: boolean | null;
  desenhoInterfacesDisponivel: boolean | null;
  desenhoInterfacesNaoAplica: boolean | null;
  normasTecnicasExistente: boolean | null;
  normasTecnicasDisponivel: boolean | null;
  normasTecnicasNaoAplica: boolean | null;
  requisitosClienteExistente: boolean | null;
  requisitosClienteDisponivel: boolean | null;
  requisitosClienteNaoAplica: boolean | null;
  requisitosGarantiaExistente: boolean | null;
  requisitosGarantiaDisponivel: boolean | null;
  requisitosGarantiaNaoAplica: boolean | null;
  descritivoTecnicoLink: string | null;
  desenho2dLink: string | null;
  desenho3dLink: string | null;
  desenhoInterfacesLink: string | null;
  normasTecnicasLink: string | null;
  requisitosClienteLink: string | null;
  requisitosGarantiaLink: string | null;
  escopoTecnico: string | null;
  riscosProjeto: string | null;
  premissasProjeto: string | null;
  recursosProjeto: string | null;
  restricoesProjeto: string | null;
  infoComplementar: string | null;
  prazoPrototipoDias: number | null;
  /** A peça é parecida com itens já existentes (referência para a Eng. de Processo). */
  itemSimilar: boolean | null;
  /** Itens similares indicados e o desenho da AV a que cada um se refere. */
  itensSimilares: ItemSimilar[];
  complexidade: string | null;
  /** Material principal da peça (lista fixa no contrato); referência para achar AVs parecidas. */
  materialPrincipal: string | null;
  /** Processo principal de fabricação (lista fixa no contrato); referência para achar AVs parecidas. */
  processoPrincipal: string | null;
  atualizadoEm: Date | null;
  atualizadoPor: string | null;
}
