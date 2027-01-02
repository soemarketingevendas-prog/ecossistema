import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { lerTudo } from "@/lib/ler-tudo";
import { useCobrancas, usePainelCrms } from "@/modulos/base/dados/crms";
import { somarMeses, veValores } from "@/modulos/base/regras/crms";
import { banco } from "@/modulos/crm/dados/empresa";
import type {
  Contrato,
  Fechamento,
  FormaDeGanho,
  Ganho,
  Papel,
  Recebivel,
} from "@/modulos/financeiro/regras/financeiro";

// Sem filtro de empresa: o banco só entrega o que a pessoa pode ver, e a tela separa.
const ler = <T>(consulta: (de: number, ate: number) => unknown) =>
  lerTudo<T>((de, ate) => consulta(de, ate) as never);

export const useContratos = () =>
  useQuery({
    queryKey: ["financeiro", "contratos"],
    queryFn: () =>
      ler<Contrato>((de, ate) =>
        banco
          .from("contratos")
          .select(
            "*,contato:contatos(nome),crm:empresas!contratos_crm_id_fkey(nome),contrato_pessoas(id,email,papel,valor)",
          )
          .order("criado_em", { ascending: false })
          .order("id")
          .range(de, ate),
      ),
  });

type Parcela = Omit<Recebivel, "origem" | "cliente"> & {
  contrato: { contato: { nome: string } | null } | null;
};
/** O que vence ou foi pago no mês (aaaa-mm) e o que ficou aberto de antes, com as cobranças dos CRMs vendidos. */
export function useRecebiveis(mes: string) {
  const comCrms = veValores(useAcesso());
  const [inicio, fim] = [`${mes}-01`, `${somarMeses(mes, 1)}-01`];
  const parcelas = useQuery({
    queryKey: ["financeiro", "parcelas", mes],
    queryFn: () =>
      ler<Parcela>((de, ate) =>
        banco
          .from("contrato_parcelas")
          .select("*,contrato:contratos(contato:contatos(nome))")
          .or(
            `and(vence_em.gte.${inicio},vence_em.lt.${fim}),and(paga_em.gte.${inicio},paga_em.lt.${fim}),and(paga_em.is.null,cancelada_em.is.null,vence_em.lt.${fim})`,
          )
          .order("vence_em")
          .order("id")
          .range(de, ate),
      ),
  });
  const crms = useCobrancas(mes, null, comCrms);
  const painel = usePainelCrms(comCrms);
  const donos = new Map((painel.data?.crms ?? []).map((c) => [c.id, c]));
  const dosCrms = (crms.data ?? []).flatMap((c): Recebivel[] => {
    const crm = donos.get(c.empresa_id);
    return crm ? [{ ...c, origem: "crm", empresa_id: crm.marca, cliente: crm.nome }] : [];
  });
  const dosContratos = (parcelas.data ?? []).map(({ contrato, ...p }): Recebivel => ({
    ...p,
    origem: "contrato",
    cliente: contrato?.contato?.nome ?? "Cliente",
  }));
  return {
    isPending: parcelas.isPending || (comCrms && (crms.isPending || painel.isPending)),
    error: parcelas.error ?? crms.error ?? painel.error,
    data: [...dosContratos, ...dosCrms].sort(
      (a, b) => a.vence_em.localeCompare(b.vence_em) || a.cliente.localeCompare(b.cliente),
    ),
  };
}

const GANHO =
  "id,empresa_id,email,descricao,valor,vence_em,situacao,adiantado,competencia,pagar_ate,pago_em,decidido_por,observacao,forma:formas_de_ganho(atraso)";
/** Os que entram no mês (aaaa-mm) e os que ainda esperam, vencidos até ele. `de`: só os desta pessoa. */
export const useGanhos = (mes: string, de?: string) =>
  useQuery({
    queryKey: ["financeiro", "ganhos", mes, de ?? "todos"],
    queryFn: () =>
      ler<Ganho>((a, b) => {
        const q = banco
          .from("ganhos")
          .select(GANHO)
          .or(
            `competencia.eq.${mes}-01,and(situacao.in.(previsto,segurado),vence_em.lt.${somarMeses(mes, 1)}-01)`,
          )
          .order("vence_em")
          .order("id");
        return (de ? q.eq("email", de) : q).range(a, b);
      }),
  });

export const useFormasDeGanho = () =>
  useQuery({
    queryKey: ["financeiro", "formas"],
    queryFn: () =>
      ler<FormaDeGanho>((de, ate) =>
        banco.from("formas_de_ganho").select("*").order("email").order("id").range(de, ate),
      ),
  });

export const useFechamentos = (mes: string) =>
  useQuery({
    queryKey: ["financeiro", "fechamentos", mes],
    queryFn: () =>
      ler<Fechamento>((de, ate) =>
        banco
          .from("fechamentos")
          .select("*")
          .eq("mes", `${mes}-01`)
          .order("empresa_id")
          .range(de, ate),
      ),
  });

/** Quem trabalha na empresa: pode receber por ela. */
export const useEquipeDaEmpresa = (empresa: string) =>
  useQuery({
    queryKey: ["financeiro", "equipe", empresa],
    enabled: empresa !== "",
    queryFn: async () => {
      const { data, error } = await banco.rpc("equipe_da_tarefa", { p_empresa: empresa });
      if (error) throw error;
      return data as string[];
    },
  });

export interface VendaGanha {
  id: string;
  titulo: string;
  valor: number;
  fechado_em: string | null;
  contato_id: string;
  contato: { nome: string } | null;
  funil: { modelo: string | null } | null;
}
/** As vendas fechadas da empresa. Ganho na prospecção não é venda. */
export const useVendasGanhas = (empresa: string) =>
  useQuery({
    queryKey: ["financeiro", "vendas", empresa],
    enabled: empresa !== "",
    queryFn: async () =>
      (
        await ler<VendaGanha>((de, ate) =>
          banco
            .from("negocios")
            .select(
              "id,titulo,valor,fechado_em,contato_id,contato:contatos(nome),funil:funis(modelo)",
            )
            .eq("empresa_id", empresa)
            .eq("situacao", "ganho")
            .order("fechado_em", { ascending: false })
            .order("id")
            .range(de, ate),
        )
      ).filter((v) => v.funil?.modelo !== "prospeccao"),
  });

/** Grava, avisa e atualiza. Um pagamento mexe em cobranças, ganhos e CRMs de uma vez. */
function useGravarDinheiro() {
  const qc = useQueryClient();
  return async (acao: Parameters<typeof executar>[0], ok: string): Promise<boolean> => {
    const deu = await executar(acao, ok);
    await Promise.all(
      [["financeiro"], ["crms"]].map((queryKey) => qc.invalidateQueries({ queryKey })),
    );
    return deu;
  };
}

/** Todas devolvem true quando deu certo. O banco confere de novo quem pode. */
export function useAcoesDoFinanceiro() {
  const gravar = useGravarDinheiro();
  const rpc = (funcao: string, p: object, ok: string) => gravar(() => banco.rpc(funcao, p), ok);
  const cobranca = (r: Recebivel, p: object, ok: string) =>
    rpc(r.origem === "crm" ? "mudar_cobranca" : "mudar_parcela", { p_id: r.id, ...p }, ok);
  return {
    receber: (r: Recebivel, p_data: string, p_forma: string) =>
      cobranca(r, { p_acao: "pagar", p_data, p_forma }, "Pagamento marcado."),
    cancelar: (r: Recebivel, p_motivo: string) =>
      cobranca(r, { p_acao: "cancelar", p_motivo }, "Cobrança cancelada."),
    reabrir: (r: Recebivel) => cobranca(r, { p_acao: "reabrir" }, "Cobrança reaberta."),
    cobrarAvulsa: (c: Contrato, p: { descricao: string; valor: number; vence_em: string }) =>
      gravar(
        () =>
          banco
            .from("contrato_parcelas")
            .insert({ contrato_id: c.id, empresa_id: c.empresa_id, tipo: "avulsa", ...p })
            .select("id"),
        "Cobrança criada.",
      ),
    criarContrato: (
      origem: { empresa_id: string } & (
        { contato_id: string; negocio_id: string } | { crm_id: string }
      ),
      dados: object,
    ) =>
      gravar(
        () =>
          banco
            .from("contratos")
            .insert({ ...origem, ...dados })
            .select("id"),
        "Contrato criado.",
      ),
    mudarContrato: (id: string, dados: object) =>
      gravar(
        () => banco.from("contratos").update(dados).eq("id", id).select("id"),
        "Contrato salvo.",
      ),
    incluirPessoa: (c: Contrato, p: { email: string; papel: Papel; valor: number | null }) =>
      gravar(
        () =>
          banco
            .from("contrato_pessoas")
            .insert({ contrato_id: c.id, empresa_id: c.empresa_id, ...p })
            .select("id"),
        "Pessoa incluída.",
      ),
    combinarValor: (id: string, valor: number | null) =>
      gravar(
        () => banco.from("contrato_pessoas").update({ valor }).eq("id", id).select("id"),
        "Valor combinado salvo.",
      ),
    tirarPessoa: (id: string) =>
      gravar(
        () => banco.from("contrato_pessoas").delete().eq("id", id).select("id"),
        "Pessoa tirada do contrato.",
      ),
    criarForma: (dados: object) =>
      gravar(
        () => banco.from("formas_de_ganho").insert(dados).select("id"),
        "Forma de pagamento salva.",
      ),
    mudarForma: (id: string, dados: object) =>
      gravar(
        () => banco.from("formas_de_ganho").update(dados).eq("id", id).select("id"),
        "Forma de pagamento salva.",
      ),
    prepararMes: (mes: string) =>
      rpc("gerar_mes", { p_mes: `${mes}-01` }, "Mês preparado. Quem já tinha não foi repetido."),
    mudarDatas: (
      f: Pick<Fechamento, "empresa_id" | "mes">,
      datas: Pick<Fechamento, "abre_em" | "corta_em" | "pagar_ate" | "observacao">,
    ) =>
      gravar(
        () =>
          banco
            .from("fechamentos")
            .update(datas)
            .eq("empresa_id", f.empresa_id)
            .eq("mes", f.mes)
            .select("mes"),
        "Datas salvas.",
      ),
    fecharMes: (f: Pick<Fechamento, "empresa_id" | "mes">, p_fechar: boolean) =>
      rpc(
        "fechar_mes",
        { p_empresa: f.empresa_id, p_mes: f.mes, p_fechar },
        p_fechar ? "Mês fechado." : "Mês reaberto.",
      ),
    decidir: (g: Ganho, p_acao: "liberar" | "segurar", p_observacao: string) =>
      rpc(
        "decidir_ganho",
        { p_id: g.id, p_acao, p_observacao },
        p_acao === "liberar" ? "Ganho liberado." : "Ganho segurado.",
      ),
    /** Sem data, desfaz. */
    pagarEquipe: (p_ids: string[], p_data: string | null) =>
      rpc("pagar_ganhos", { p_ids, p_data }, p_data ? "Repasse marcado." : "Repasse desfeito."),
  };
}
