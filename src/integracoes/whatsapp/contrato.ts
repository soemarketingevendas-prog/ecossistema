// O que o Ecossistema espera de qualquer fornecedor de WhatsApp.
// Hoje: UAZAPI/Orkesio (QR Code). Depois: API oficial da Meta. O resto do sistema só conhece este arquivo.

export type SituacaoCanal = "desligado" | "conectando" | "ligado" | "erro";
export type SituacaoMensagem = "na_fila" | "enviada" | "entregue" | "lida" | "falhou";
export type TipoMensagem = "texto" | "imagem" | "audio" | "video" | "arquivo";

/** Guardadas no cofre do banco. Nunca vão para a tela, para o log nem para o código. */
export interface ChavesCanal {
  token: string;
  idExterno: string;
  /** Confere a assinatura dos avisos. Vazio até o aviso ser criado. */
  segredoAviso?: string;
}

export interface EstadoConexao {
  situacao: SituacaoCanal;
  /** Imagem pronta para `<img src>`. Troca a cada 20 segundos: mostrar sempre a última. */
  qrCode?: string | undefined;
  numero?: string | undefined;
  /** Explicação para a pessoa, quando há algo a fazer. */
  motivo?: string | undefined;
}

export interface MensagemParaEnviar {
  /** Id da mensagem no nosso banco. Volta no aviso e evita duplicar. */
  id: string;
  /** Id da conversa no fornecedor ou, na primeira mensagem, o telefone com DDI. */
  destino: string;
  tipo: TipoMensagem;
  texto?: string | undefined;
  arquivoUrl?: string | undefined;
  arquivoNome?: string | undefined;
}

export interface ResultadoEnvio {
  idExterno: string;
  situacao: SituacaoMensagem;
}

export type Evento =
  | {
      tipo: "mensagem";
      direcao: "entrada" | "saida";
      idExterno: string;
      conversaExterna: string;
      telefone?: string | undefined;
      nome?: string | undefined;
      conteudo: TipoMensagem;
      texto?: string | undefined;
      temArquivo: boolean;
      arquivoNome?: string | undefined;
      enviadaEm: string;
      /** Veio de um anúncio da Meta. */
      anuncio?: { id?: string | undefined; clique?: string | undefined } | undefined;
      /** Id da mensagem no nosso banco, quando saiu pelo sistema. */
      rastreio?: string | undefined;
    }
  | {
      tipo: "situacao";
      idsExternos: string[];
      rastreio?: string | undefined;
      situacao: SituacaoMensagem;
      erro?: string | undefined;
      criadoEm: string;
    }
  | { tipo: "conexao"; estado: EstadoConexao }
  | { tipo: "ignorado"; motivo: string };

export interface Arquivo {
  url: string;
  mime: string;
}

export interface ConectorWhatsapp {
  criar(nome: string): Promise<ChavesCanal>;
  /** Devolve o segredo da assinatura. */
  ligarAvisos(chaves: ChavesCanal, url: string): Promise<string>;
  conectar(chaves: ChavesCanal): Promise<EstadoConexao>;
  consultar(chaves: ChavesCanal): Promise<EstadoConexao>;
  desconectar(chaves: ChavesCanal): Promise<EstadoConexao>;
  enviar(chaves: ChavesCanal, mensagem: MensagemParaEnviar): Promise<ResultadoEnvio>;
  linkDoArquivo(chaves: ChavesCanal, idExterno: string): Promise<Arquivo>;
  /** Confere a assinatura e traduz. Lança `AvisoInvalido` se não for do fornecedor. */
  lerAviso(chaves: ChavesCanal, cabecalhos: Headers, corpo: string, agora: number): Promise<Evento>;
}

export class AvisoInvalido extends Error {}

export class ErroWhatsapp extends Error {
  codigo: string;
  /** `true` só quando é certo que a mensagem não saiu e vale tentar outra vez. */
  podeRepetir: boolean;
  /** `true` quando não dá para saber se a mensagem saiu. Não reenviar sozinho. */
  incerto: boolean;
  constructor(
    codigo: string,
    mensagem: string,
    opcoes: { podeRepetir?: boolean; incerto?: boolean } = {},
  ) {
    super(mensagem);
    this.codigo = codigo;
    this.podeRepetir = opcoes.podeRepetir ?? false;
    this.incerto = opcoes.incerto ?? false;
  }
}
