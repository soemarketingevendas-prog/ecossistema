import { dataSP, somarDias } from "@/lib/formato";

/** Colega da equipe ou convidado de fora (banco/70). */
export interface Participante {
  email: string;
  de_fora: boolean;
  visto_em: string | null;
}

export interface Reuniao {
  id: string;
  /** Vem do banco; os testes antigos montam a reunião sem ela. */
  empresa_id?: string;
  cancelada_em?: string | null;
  participantes?: Participante[];
  /** O evento no Google Agenda do responsável, quando ele ligou a conta (banco/74). */
  google_evento?: string | null;
  titulo: string;
  contato_id: string | null;
  contato: { nome: string } | null;
  inicio: string;
  fim: string;
  responsavel: string;
  /** Link da chamada ou endereço. */
  local: string | null;
  observacao: string | null;
  realizada_em: string | null;
}

interface TarefaComPrazo {
  id: string;
  titulo: string;
  vence_em: string | null;
  responsavel: string;
  feita_em: string | null;
  contato_id: string | null;
  contato: { nome: string } | null;
}

interface NegocioComRetorno {
  id: string;
  titulo: string;
  situacao: string;
  proximo_contato: string | null;
  responsavel: string | null;
  contato_id: string;
  contato: { nome: string };
}

export interface ItemDaAgenda {
  /** Única entre os três tipos. */
  chave: string;
  tipo: "reuniao" | "tarefa" | "contato";
  /** Id da reunião, da tarefa ou da oportunidade, conforme o tipo. */
  id: string;
  titulo: string;
  contato_id: string | null;
  contato: string | null;
  inicio: string;
  responsavel: string | null;
  concluido: boolean;
  atrasado: boolean;
  /** Só quando o tipo é reunião. */
  reuniao: Reuniao | null;
}

/** Junta as três fontes, da mais cedo para a mais tarde. Reunião que passou não conta como atraso. */
export function montarAgenda(
  reunioes: Reuniao[],
  tarefas: TarefaComPrazo[],
  negocios: NegocioComRetorno[],
  agora: Date,
): ItemDaAgenda[] {
  const passou = (quando: string) => new Date(quando) < agora;
  const itens: ItemDaAgenda[] = reunioes.map((r) => ({
    chave: `reuniao-${r.id}`,
    tipo: "reuniao",
    id: r.id,
    titulo: r.titulo,
    contato_id: r.contato_id,
    contato: r.contato?.nome ?? null,
    inicio: r.inicio,
    responsavel: r.responsavel,
    concluido: r.realizada_em !== null,
    atrasado: false,
    reuniao: r,
  }));
  for (const t of tarefas)
    if (t.vence_em)
      itens.push({
        chave: `tarefa-${t.id}`,
        tipo: "tarefa",
        id: t.id,
        titulo: t.titulo,
        contato_id: t.contato_id,
        contato: t.contato?.nome ?? null,
        inicio: t.vence_em,
        responsavel: t.responsavel,
        concluido: t.feita_em !== null,
        atrasado: t.feita_em === null && passou(t.vence_em),
        reuniao: null,
      });
  for (const n of negocios)
    if (n.proximo_contato && n.situacao === "aberto")
      itens.push({
        chave: `contato-${n.id}`,
        tipo: "contato",
        id: n.id,
        titulo: n.titulo,
        contato_id: n.contato_id,
        contato: n.contato.nome,
        inicio: n.proximo_contato,
        responsavel: n.responsavel,
        concluido: false,
        atrasado: passou(n.proximo_contato),
        reuniao: null,
      });
  return itens.sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
}

/** Sete dias a partir da segunda-feira, cada um com os seus itens. */
export function diasDaSemana(itens: ItemDaAgenda[], segunda: string) {
  return Array.from({ length: 7 }, (_, n) => somarDias(segunda, n)).map((dia) => ({
    dia,
    itens: itens.filter((i) => dataSP(new Date(i.inicio)) === dia),
  }));
}

/** Atrasados que a semana aberta não mostra. */
export const atrasadosAntesDe = (itens: ItemDaAgenda[], segunda: string) =>
  itens.filter((i) => i.atrasado && dataSP(new Date(i.inicio)) < segunda);

/** Outras reuniões da mesma pessoa no mesmo horário. Uma acabar quando a outra começa não é conflito. */
export function conflitos(
  itens: ItemDaAgenda[],
  nova: { id?: string; inicio: string; fim: string; responsavel: string },
): Reuniao[] {
  const [de, ate] = [new Date(nova.inicio), new Date(nova.fim)];
  return itens
    .flatMap((i) => (i.reuniao ? [i.reuniao] : []))
    .filter(
      (r) =>
        r.id !== nova.id &&
        r.realizada_em === null &&
        !r.cancelada_em &&
        r.responsavel === nova.responsavel &&
        new Date(r.inicio) < ate &&
        new Date(r.fim) > de,
    );
}

/** O que impede salvar a reunião, ou null. */
export function erroDaReuniao(r: {
  titulo: string;
  inicio: string | null;
  fim: string | null;
}): string | null {
  if (!r.titulo.trim()) return "Escreva o título.";
  if (!r.inicio || !r.fim) return "Informe o início e o fim.";
  if (new Date(r.fim) <= new Date(r.inicio)) return "O fim precisa ser depois do início.";
  return null;
}

/** A pessoa foi incluída na reunião (não é a responsável). */
export const participaDa = (r: Reuniao | null, email: string) =>
  !!r?.participantes?.some((p) => p.email === email && !p.de_fora);

/** Foi incluída e ainda não abriu. */
export const novaPara = (r: Reuniao | null, email: string) =>
  !!r?.participantes?.some((p) => p.email === email && !p.de_fora && !p.visto_em);

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** O e-mail do convidado, limpo, ou null quando não é um e-mail. */
export const emailDoConvidado = (texto: string) => {
  const e = texto.trim().toLowerCase();
  return EMAIL.test(e) ? e : null;
};

/** O endereço, quando o local é um link seguro de abrir. Texto comum devolve null. */
export function linkDoLocal(local: string | null): string | null {
  return local && /^https:\/\/\S+$/i.test(local.trim()) ? local.trim() : null;
}
