import { queryOptions, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAcesso } from "@/lib/acesso";
import {
  banco,
  comNomes,
  useGravar,
  useNegociosDa,
  useTarefasDa,
} from "@/modulos/crm/dados/empresa";
import { enviarAoGoogle, estadoDoGoogle } from "@/modulos/crm/dados/google";
import {
  montarAgenda,
  participaDa,
  type ItemDaAgenda,
  type Participante,
  type Reuniao,
} from "@/modulos/crm/regras/agenda";

// "*": as colunas do banco/70 vêm quando o banco já as tem.
const REUNIAO = "*,contato:contatos(nome)";

const reunioesDa = (empresa: string, semContatos: boolean) =>
  queryOptions({
    queryKey: ["crm", empresa, "reunioes"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("reunioes")
        .select(REUNIAO)
        .eq("empresa_id", empresa)
        .order("inicio", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return comNomes(empresa, data as unknown as Reuniao[], semContatos);
    },
  });
type Parte = Participante & { reuniao_id: string };
const participantesDa = (empresa: string) =>
  queryOptions({
    queryKey: ["crm", empresa, "reuniao-participantes"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("reuniao_participantes")
        .select("reuniao_id,email,de_fora,visto_em")
        .eq("empresa_id", empresa);
      if (error) throw error;
      return data as unknown as Parte[];
    },
  });
const comParticipantes = (reunioes: Reuniao[], partes: Parte[]): Reuniao[] =>
  reunioes.map((r) => ({ ...r, participantes: partes.filter((p) => p.reuniao_id === r.id) }));

/** A agenda da entrada da ROTA: as reuniões da pessoa (responsável ou incluída) em várias empresas. */
export function useAgendaDoGrupo(empresas: string[]) {
  const { email, ve } = useAcesso();
  const reunioes = useQueries({ queries: empresas.map((e) => reunioesDa(e, ve(e, "cs"))) });
  const partes = useQueries({ queries: empresas.map(participantesDa) });
  const todas = comParticipantes(
    reunioes.flatMap((q) => q.data ?? []),
    partes.flatMap((q) => q.data ?? []),
  );
  return {
    itens: montarAgenda(todas, [], [], new Date()).filter(
      (i) => i.responsavel === email || participaDa(i.reuniao, email),
    ),
    veTodos: false,
    vendedores: [email],
    carregando: reunioes.some((q) => q.isPending),
    erro: reunioes.find((q) => q.error)?.error ?? null,
  };
}

/** Os colegas que podem ser incluídos numa reunião da empresa. */
export function useEquipeDaReuniao(empresa: string) {
  return useQuery({
    queryKey: ["crm", empresa, "equipe-da-reuniao"],
    queryFn: async () => {
      const { data, error } = await banco.rpc("equipe_da_tarefa", { p_empresa: empresa });
      if (error) throw error;
      return data as unknown as string[];
    },
  });
}

/** Reuniões, tarefas e próximos contatos. O vendedor recebe só os dele; o administrador e o gestor comercial, os de todos;
 * o supervisor, os da equipe que o banco entrega. */
export function useAgendaDa(empresa: string) {
  const { email, ve, coordena } = useAcesso();
  const daCasa = ve(empresa, "admin", "gestor_comercial");
  const supervisor = !daCasa && coordena(empresa).length > 0;
  const veTodos = daCasa || supervisor;
  const reunioes = useQuery(reunioesDa(empresa, ve(empresa, "cs")));
  const partes = useQuery(participantesDa(empresa));
  const equipe = useQuery({
    queryKey: ["crm", empresa, "equipe"],
    enabled: supervisor,
    queryFn: async () => {
      const { data, error } = await banco.rpc("equipe_do_setor", { p_empresa: empresa });
      if (error) throw error;
      return (data as { email: string }[]).map((x) => x.email);
    },
  });
  const tarefas = useTarefasDa(empresa);
  const negocios = useNegociosDa(empresa);
  const todos = montarAgenda(
    comParticipantes(reunioes.data ?? [], partes.data ?? []),
    tarefas.data ?? [],
    negocios.data ?? [],
    new Date(),
  );
  // Retorno de venda é de quem vende: o supervisor não cuida deles.
  const itens = daCasa
    ? todos
    : todos.filter(
        (i) =>
          i.responsavel === email ||
          participaDa(i.reuniao, email) ||
          (supervisor && i.tipo !== "contato"),
      );
  return {
    itens,
    veTodos,
    /** Quem aparece no filtro e na escolha de responsável, com a própria pessoa primeiro. */
    vendedores: [
      ...new Set([
        email,
        ...[
          ...(equipe.data ?? []),
          ...itens.flatMap((i) => (i.responsavel ? [i.responsavel] : [])),
        ].sort(),
      ]),
    ],
    carregando: reunioes.isPending || tarefas.isPending || negocios.isPending,
    erro: reunioes.error ?? tarefas.error ?? negocios.error ?? equipe.error,
  };
}

export type DadosReuniao = Omit<
  Reuniao,
  | "id"
  | "contato"
  | "realizada_em"
  | "empresa_id"
  | "cancelada_em"
  | "participantes"
  | "google_evento"
>;
export interface DadosTarefa {
  titulo: string;
  vence_em: string;
  contato_id: string | null;
  responsavel: string;
}

/** Gravações da agenda. Cada uma já mostra o aviso e devolve true quando deu certo. */
export function useAcoesDaAgenda(empresa: string) {
  const gravar = useGravar(empresa);
  const agora = () => new Date().toISOString();
  const qc = useQueryClient();
  const comGoogle = useQuery(estadoDoGoogle).data?.configurado ?? false;
  /** Depois de gravar, sem segurar a tela: leva ao Google e recarrega, porque o link do Meet pode ter entrado. */
  const aoGoogle = (ok: boolean, id: string) => {
    if (ok && comGoogle)
      void enviarAoGoogle(id).then((foi) => {
        if (foi) void qc.invalidateQueries({ queryKey: ["crm", empresa] });
      });
    return ok;
  };
  return {
    /** Sem `id`, cria. Com `participantes`, troca a lista inteira depois de gravar. */
    salvarReuniao: (d: DadosReuniao, id?: string, participantes?: string[]) => {
      const alvo = id ?? crypto.randomUUID();
      return gravar(
        async () => {
          const r = await (id
            ? banco.from("reunioes").update(d).eq("id", id).select("id")
            : banco
                .from("reunioes")
                .insert({ id: alvo, empresa_id: empresa, ...d, realizada_em: null })
                .select("id"));
          if (r.error || !participantes) return r;
          return banco.rpc("definir_participantes", { p_reuniao: alvo, p_emails: participantes });
        },
        id ? "Reunião salva." : "Reunião marcada.",
      ).then((ok) => aoGoogle(ok, alvo));
    },
    /** Cancela, ou desfaz o cancelamento. O banco anota quem cancelou. */
    cancelar: (r: Reuniao) =>
      gravar(
        () =>
          banco
            .from("reunioes")
            .update({ cancelada_em: r.cancelada_em ? null : agora() })
            .eq("id", r.id)
            .select("id"),
        r.cancelada_em ? "Reunião reativada." : "Reunião cancelada.",
      ).then((ok) => aoGoogle(ok, r.id)),
    sair: (id: string) =>
      gravar(() => banco.rpc("sair_da_reuniao", { p_reuniao: id }), "Você saiu da reunião."),
    /** Tira a marca "Novo". Sem aviso na tela. */
    ver: (id: string) => gravar(() => banco.rpc("ver_reuniao", { p_reuniao: id })),
    /** Sem `id`, cria. */
    salvarTarefa: (d: DadosTarefa, id?: string) =>
      gravar(
        () =>
          id
            ? banco.from("tarefas").update(d).eq("id", id).select("id")
            : banco
                .from("tarefas")
                .insert({ empresa_id: empresa, ...d, feita_em: null })
                .select("id"),
        id ? "Tarefa salva." : "Tarefa criada.",
      ),
    /** `item.id` é a oportunidade. */
    mudarContato: (item: ItemDaAgenda, quando: string) =>
      gravar(
        () =>
          banco.from("negocios").update({ proximo_contato: quando }).eq("id", item.id).select("id"),
        "Próximo contato remarcado.",
      ),
    /** Conclui, ou reabre o que já estava concluído. Próximo contato concluído sai da agenda. */
    concluir: (item: ItemDaAgenda) =>
      gravar(
        () => {
          const quando = item.concluido ? null : agora();
          if (item.tipo === "reuniao")
            return banco
              .from("reunioes")
              .update({ realizada_em: quando })
              .eq("id", item.id)
              .select("id");
          if (item.tipo === "tarefa")
            return banco
              .from("tarefas")
              .update({ feita_em: quando })
              .eq("id", item.id)
              .select("id");
          return banco
            .from("negocios")
            .update({ proximo_contato: null })
            .eq("id", item.id)
            .select("id");
        },
        item.concluido ? "Reaberto." : "Concluído.",
      ),
  };
}
