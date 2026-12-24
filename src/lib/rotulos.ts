export const VIA = "via-direta";

export const ETAPAS_LEAD = [
  "novo",
  "atendimento",
  "proposta",
  "aguardando_pagamento",
  "pago",
  "em_aulas",
  "concluido",
  "nova_categoria",
  "perdido",
] as const;

export const ROTULO_ETAPA_LEAD: Record<string, string> = {
  novo: "Novo",
  atendimento: "Em atendimento",
  proposta: "Proposta",
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pago",
  em_aulas: "Em aulas",
  concluido: "Concluído",
  nova_categoria: "Nova categoria",
  perdido: "Perdido",
};

/**
 * Etapas que a pessoa pode escolher. Aguardando pagamento, pago e em aulas
 * mudam só pelas funções do banco, então nunca aparecem aqui.
 */
export function etapasPermitidas(atual: string): string[] {
  if (atual === "pago" || atual === "em_aulas") return ["concluido", "nova_categoria"];
  if (atual === "concluido") return ["nova_categoria"];
  return ["novo", "atendimento", "proposta", "perdido"].filter((e) => e !== atual);
}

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
  super: "Super administrador",
  admin: "Administrador",
  comercial: "Comercial",
  suporte: "Suporte",
  financeiro: "Financeiro",
  instrutor: "Instrutor",
  aluno: "Aluno",
};

export const ROTULO_CAMBIO: Record<string, string> = {
  manual: "Manual",
  automatico: "Automático",
  tanto_faz: "Tanto faz",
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
