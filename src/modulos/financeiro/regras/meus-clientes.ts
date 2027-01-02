import type { Cliente, Tarefa } from "@/modulos/crm/dados/empresa";

export interface ClienteDaPessoa extends Cliente {
  empresa_id: string;
  empresa: string;
}
export interface CartaoDoCliente extends ClienteDaPessoa {
  /** O que foi contratado e está com a pessoa. Na visão da equipe, tudo o que foi contratado. */
  servicos: string[];
  /** Em aberto, por prazo. */
  abertas: Tarefa[];
  feitas: Tarefa[];
  atrasadas: number;
  /** Falta alguma coisa a fazer. Sem nada em aberto, o cliente vai para o fim da lista. */
  ativo: boolean;
}

/**
 * Os clientes da pessoa em todas as empresas. `quem` nulo: os da equipe toda.
 * `veTodos`: nesta empresa o banco entrega todos os clientes, então só valem os que têm parte ou atividade dela.
 * Nas outras ele já entrega só os dela, e quem vendeu não tem parte nenhuma.
 */
export function meusClientes(
  clientes: ClienteDaPessoa[],
  tarefas: Tarefa[],
  quem: string | null,
  veTodos: (empresa: string) => boolean,
  agora: Date,
): CartaoDoCliente[] {
  return clientes
    .flatMap((c): CartaoDoCliente[] => {
      const daPessoa = (x: { responsavel: string }) => quem === null || x.responsavel === quem;
      const dele = tarefas.filter((t) => t.contato_id === c.id && t.empresa_id === c.empresa_id);
      const minhas = dele.filter(daPessoa);
      const partes = (c.partes ?? []).filter(daPessoa);
      if (quem !== null && veTodos(c.empresa_id) && !partes.length && !minhas.length) return [];
      const abertas = minhas
        .filter((t) => !t.feita_em)
        .sort((a, b) => (a.vence_em ?? "9").localeCompare(b.vence_em ?? "9"));
      return [
        {
          ...c,
          servicos: [...new Set((partes.length ? partes : (c.partes ?? [])).map((p) => p.nome))],
          abertas,
          feitas: minhas.filter((t) => t.feita_em),
          atrasadas: abertas.filter((t) => t.vence_em && new Date(t.vence_em) < agora).length,
          ativo: abertas.length > 0 || partes.some((p) => !p.feita_em),
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.ativo) - Number(a.ativo) ||
        b.atrasadas - a.atrasadas ||
        (a.abertas[0]?.vence_em ?? "9").localeCompare(b.abertas[0]?.vence_em ?? "9") ||
        a.nome.localeCompare(b.nome),
    );
}
