import { useQuery } from "@tanstack/react-query";

import { useAcesso } from "@/lib/acesso";
import {
  banco,
  comNomes,
  useGravar,
  useNegociosDa,
  useTarefasDa,
} from "@/modulos/crm/dados/empresa";
import { montarAgenda, type ItemDaAgenda, type Reuniao } from "@/modulos/crm/regras/agenda";

const REUNIAO =
  "id,titulo,contato_id,inicio,fim,responsavel,local,observacao,realizada_em,contato:contatos(nome)";

/** Reuniões, tarefas e próximos contatos. O vendedor recebe só os dele; o administrador e o gestor comercial, os de todos;
 * o supervisor, os da equipe que o banco entrega. */
export function useAgendaDa(empresa: string) {
  const { email, pode, perfis } = useAcesso();
  const daCasa = pode(empresa, "admin", "gestor_comercial");
  const supervisor = !daCasa && perfis(empresa).includes("supervisor");
  const veTodos = daCasa || supervisor;
  const reunioes = useQuery({
    queryKey: ["crm", empresa, "reunioes"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("reunioes")
        .select(REUNIAO)
        .eq("empresa_id", empresa)
        .order("inicio", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return comNomes(empresa, data as unknown as Reuniao[], pode(empresa, "cs"));
    },
  });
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
    reunioes.data ?? [],
    tarefas.data ?? [],
    negocios.data ?? [],
    new Date(),
  );
  // Retorno de venda é de quem vende: o supervisor não cuida deles.
  const itens = daCasa
    ? todos
    : todos.filter((i) => i.responsavel === email || (supervisor && i.tipo !== "contato"));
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

export type DadosReuniao = Omit<Reuniao, "id" | "contato" | "realizada_em">;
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
  return {
    /** Sem `id`, cria. */
    salvarReuniao: (d: DadosReuniao, id?: string) =>
      gravar(
        () =>
          id
            ? banco.from("reunioes").update(d).eq("id", id).select("id")
            : banco
                .from("reunioes")
                .insert({ empresa_id: empresa, ...d, realizada_em: null })
                .select("id"),
        id ? "Reunião salva." : "Reunião marcada.",
      ),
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
