export interface Automacao {
  id: string;
  nome: string;
  texto: string;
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
