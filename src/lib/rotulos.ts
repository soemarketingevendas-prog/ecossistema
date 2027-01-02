export const VIA = "via-direta";

export const ETAPAS_INSTRUTOR = [
  "interessado",
  "triagem",
  "documentos",
  "aprovado",
  "ativo",
  "suspenso",
  "inativo",
] as const;

export const ROTULO_ETAPA_INSTRUTOR: Record<string, string> = {
  interessado: "Interessado",
  triagem: "Triagem",
  documentos: "Documentos",
  aprovado: "Aprovado",
  ativo: "Ativo",
  suspenso: "Suspenso",
  inativo: "Inativo",
};

export const ROTULO_PERFIL: Record<string, string> = {
  super: "Diretor do grupo",
  gestor_crm: "Implantador",
  admin: "Diretor da empresa",
  gestor_comercial: "Gestor comercial",
  comercial: "Executivo comercial",
  suporte: "Suporte",
  financeiro: "Financeiro",
  trafego: "Gestor de tráfego",
  estrategista: "Estrategista",
  consultor: "Consultor externo",
  socio: "Sócio",
  supervisor: "Coordenador de área",
  personalizado: "Cargo criado",
  cs: "Sucesso do cliente (CS)",
  social_media: "Social media",
  treinador: "Treinador comercial",
  instrutor: "Instrutor",
  aluno: "Aluno",
};

export const ROTULO_SETOR: Record<string, string> = {
  comercial: "Comercial",
  marketing: "Marketing e tráfego",
  design: "Design",
  sucesso: "Sucesso do cliente",
  treinamento: "Treinamento",
  atendimento: "Atendimento",
  financeiro: "Financeiro",
  operacao: "Operação",
  tecnologia: "Tecnologia",
};

export const ROTULO_NIVEL: Record<string, string> = {
  gestor: "Coordenador ou gestor",
  equipe: "Equipe",
};

export const ROTULO_CAMBIO: Record<string, string> = {
  manual: "Manual",
  automatico: "Automático",
  tanto_faz: "Tanto faz",
};

export const ROTULO_FORMA: Record<string, string> = { pix: "Pix", cartao: "Cartão" };

export const ROTULO_PACOTE: Record<string, string> = {
  aguardando: "Aguardando pagamento",
  pago: "Pago",
  cancelado: "Desfeita",
  estornado: "Estornado",
};

export const ROTULO_AULA: Record<string, string> = {
  agendada: "Espera o instrutor confirmar",
  confirmada: "Confirmada",
  aguardando_validacao: "Aguardando validação",
  concluida: "Concluída",
  divergente: "Divergente",
  falta_aluno: "Falta do aluno",
  falta_instrutor: "Falta do instrutor",
  cancelada: "Cancelada",
  cancelada_tardia: "Cancelada fora do prazo",
};

/** Estados da agenda, na ordem da legenda. */
export const ROTULO_AGENDA = {
  livre: "Disponível",
  reservada: "Reservada",
  aguardando: "Aguardando validação",
  concluida: "Concluída",
  divergente: "Divergente",
  cancelada: "Cancelada",
  falta: "Falta",
} as const;

export const ROTULO_REPASSE: Record<string, string> = {
  aberto: "A aprovar",
  aprovado: "A pagar",
  pago: "Repasse feito",
};

export const TIPOS_DOCUMENTO = [
  "autorizacao_detran",
  "cnh",
  "antecedentes",
  "identificacao",
  "endereco",
  "contrato",
  "curso_atualizacao",
] as const;

export const ROTULO_DOCUMENTO: Record<string, string> = {
  autorizacao_detran: "Autorização do Detran",
  cnh: "CNH",
  antecedentes: "Certidão de antecedentes",
  identificacao: "Documento de identificação",
  endereco: "Comprovante de endereço",
  contrato: "Contrato assinado",
  curso_atualizacao: "Curso de atualização (opcional)",
};

export const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function rotulo(mapa: Record<string, string>, chave: string | null | undefined): string {
  if (!chave) return "—";
  return mapa[chave] ?? chave;
}

/** Explica em palavras simples cada item que pendencias_instrutor() devolve. */
export function explicarPendencia(item: string): string {
  if (item.startsWith("documento:")) {
    const doc = rotulo(ROTULO_DOCUMENTO, item.slice("documento:".length));
    return `${doc}: precisa estar conferido e dentro da validade.`;
  }
  if (item === "chave_pix") return "Falta cadastrar a chave Pix.";
  if (item === "entrevista") return "Falta a entrevista e a aula de teste.";
  if (item === "veiculo") {
    return "Falta um veículo com CRLV, faixa, estado e seguro conferidos (carro com até 12 anos, moto com até 8).";
  }
  return item;
}
