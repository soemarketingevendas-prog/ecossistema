export interface Automacao {
  id: string;
  nome: string;
  /** Quando começa: chegou um lead por campanha, ou o cliente abriu uma conversa. */
  tipo: "boas_vindas" | "primeira_mensagem";
  /** Um dos dois: o texto que envia (só em boas_vindas) ou o fluxo que começa. */
  texto: string | null;
  fluxo_id: string | null;
  /** Nulo = todas as campanhas da empresa. */
  campanhas: string[] | null;
  ativa: boolean;
}

export interface Execucao {
  id: string;
  automacao_id: string;
  criado_em: string;
  contato: string;
  resultado: string;
  motivo: string | null;
}

/** Como o lead vai ler. Espelha banco/48-automacoes.sql: {nome} vira o primeiro nome. */
export const previa = (texto: string, nome: string) =>
  texto.split("{nome}").join(nome.trim().split(/\s+/)[0] ?? "");

const RESULTADOS: Record<string, string> = {
  na_fila: "Na fila",
  enviada: "Enviada",
  entregue: "Entregue",
  lida: "Lida",
  falhou: "Falhou",
  nao_enviou: "Não enviou",
  apagada: "Mensagem apagada",
};
export const resultadoDa = (e: Pick<Execucao, "resultado" | "motivo">) =>
  [RESULTADOS[e.resultado] ?? e.resultado, e.motivo].filter(Boolean).join(": ");

/** Para quais campanhas a regra vale, em palavras. Campanha apagada some da conta. */
export function alcance(
  a: Pick<Automacao, "campanhas">,
  campanhas: { id: string; nome: string }[],
) {
  if (!a.campanhas) return "Todas as campanhas";
  const nomes = campanhas.filter((c) => a.campanhas!.includes(c.id)).map((c) => c.nome);
  return nomes.length ? `Só: ${nomes.join(", ")}` : "Nenhuma campanha que ainda exista";
}

/** O horário de atendimento e as duas regras de "quando ninguém responde". Espelha banco/51. */
export interface Tempo {
  /** 0 = domingo ... 6 = sábado. */
  dias: number[];
  abre: string;
  fecha: string;
  sem_contato: boolean;
  sem_contato_min: number;
  sem_resposta: boolean;
}
export const TEMPO_PADRAO: Tempo = {
  dias: [1, 2, 3, 4, 5],
  abre: "08:00",
  fecha: "18:00",
  sem_contato: false,
  sem_contato_min: 15,
  sem_resposta: false,
};
export const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export interface ExecucaoDoTempo {
  id: string;
  regra: "sem_contato" | "sem_resposta";
  criado_em: string;
  contato: string;
  de: string | null;
  para: string | null;
  motivo: string | null;
}

/** Uma linha do histórico, em palavras. */
export function linhaDoTempo(h: ExecucaoDoTempo) {
  if (h.regra === "sem_contato")
    return {
      regra: "Lead sem primeiro contato",
      resultado: h.para ? `Passou de ${h.de} para ${h.para}` : `Não passou: ${h.motivo}`,
    };
  return {
    regra: "Cliente esperando resposta",
    resultado: [
      h.para ? `Tarefa para ${h.para}` : "Conversa sem atendente",
      h.motivo ?? "Gestor comercial avisado",
    ].join(". "),
  };
}

/** O agente de IA da empresa. Espelha banco/54. */
export interface AgenteIa {
  nome: string;
  saber: string;
  /** campo: o id de um campo de texto do card, que recebe a resposta. Sem ele, a resposta vai só na nota. */
  perguntas: { pergunta: string; campo?: string | null }[];
  /** Vazio = todos os números de WhatsApp da empresa. */
  canais: string[] | null;
  max_conversa: number;
  max_dia: number;
  ligado: boolean;
}
export const MAX_PERGUNTAS = 8;
export const AGENTE_PADRAO: AgenteIa = {
  nome: "",
  saber: "",
  perguntas: [],
  canais: null,
  max_conversa: 10,
  max_dia: 200,
  ligado: false,
};

/** O que falta para salvar, em palavras. Nulo quando pode salvar. As mesmas regras do banco. */
export function faltaNoAgente(a: AgenteIa): string | null {
  const nome = a.nome.trim().length;
  if (nome < 2 || nome > 60) return "Dê um nome ao agente.";
  if (a.perguntas.some((p) => p.pergunta.trim().length < 3))
    return "Escreva todas as perguntas ou tire as vazias.";
  if (a.canais?.length === 0) return "Marque ao menos um número de WhatsApp.";
  if (!(a.max_conversa >= 1 && a.max_conversa <= 30))
    return "O limite por conversa vai de 1 a 30 mensagens.";
  if (!(a.max_dia >= 1 && a.max_dia <= 5000)) return "O limite por dia vai de 1 a 5000 mensagens.";
  if (a.ligado && a.saber.trim().length < 20)
    return "Para ligar, escreva o que ele deve saber (ao menos uma frase).";
  return null;
}

export const QUANDO: Record<Automacao["tipo"], string> = {
  boas_vindas: "O lead chega por uma campanha",
  primeira_mensagem: "O cliente começa uma conversa",
};
