import { FunctionsHttpError } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import { somarDias } from "@/lib/formato";
import { banco } from "@/modulos/crm/dados/empresa";

export interface EstadoGoogle {
  /** false: o projeto do grupo no Google ainda não está nos segredos deste ambiente. */
  configurado: boolean;
  /** A conta Google que a pessoa ligou, ou null. */
  conta: string | null;
}
/** Compromisso do Google da própria pessoa. Só para ver. */
export interface DoGoogle {
  id: string;
  titulo: string;
  inicio: string;
  fim: string;
  diaInteiro: boolean;
  link: string;
}

/** Única porta para o serviço do Google. As chaves ficam no servidor: o navegador só pede a ação. */
export async function google<T>(corpo: Record<string, unknown>) {
  const { data, error } = await banco.functions.invoke("google-agenda", { body: corpo });
  let falha: { message: string } | null = null;
  if (error) {
    const lido =
      error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    falha = { message: lido?.mensagem ?? "O serviço do Google não respondeu. Tente de novo." };
  }
  return { data: data as T | null, error: falha };
}

const ESTADO = ["google", "estado"] as const;
const SEM: EstadoGoogle = { configurado: false, conta: null };
export const estadoDoGoogle = {
  queryKey: ESTADO,
  // Serviço fora do ar ou ainda não publicado: a tela segue sem o Google.
  queryFn: async () => (await google<EstadoGoogle>({ acao: "estado" })).data ?? SEM,
  staleTime: 5 * 60_000,
  retry: false,
};

/** Leva a reunião ao Google do responsável, se ele ligou a conta. Falha não desfaz o que já foi gravado. */
export async function enviarAoGoogle(reuniao: string) {
  const r = await google<{ enviada: boolean }>({ acao: "enviar", reuniao });
  if (r.error) toast.error(`A reunião foi salva, mas não foi ao Google Agenda. ${r.error.message}`);
  return !!r.data?.enviada;
}

/** A ligação da pessoa com o Google Agenda. Conclui sozinha quando a pessoa volta do Google. */
export function useGoogleAgenda() {
  const qc = useQueryClient();
  const estado = useQuery(estadoDoGoogle).data ?? SEM;
  const recarregar = () => qc.invalidateQueries({ queryKey: ["google"] });

  useEffect(() => {
    const q = new URLSearchParams(window.location.hash.slice(1));
    const [codigo, lacre] = [q.get("google_codigo"), q.get("google_estado")];
    if (!codigo && !q.has("google_erro")) return;
    // Tira o código do endereço antes de qualquer coisa: ele só vale uma vez.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (!codigo) {
      toast.error("O Google Agenda não foi ligado: a autorização foi recusada.");
      return;
    }
    void google<{ conta: string }>({ acao: "concluir", codigo, estado: lacre }).then((r) => {
      if (r.error) toast.error(r.error.message);
      else toast.success(`Google Agenda ligado: ${r.data?.conta ?? ""}`);
      void recarregar();
    });
    // Só na chegada à tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    ...estado,
    ligar: async () => {
      const r = await google<{ endereco: string }>({
        acao: "ligar",
        voltar: window.location.href.split("#")[0],
      });
      if (r.error || !r.data) toast.error(r.error?.message ?? "Não foi possível ligar.");
      else window.location.assign(r.data.endereco);
    },
    desligar: async () => {
      const r = await google({ acao: "desligar" });
      if (r.error) toast.error(r.error.message);
      else toast.success("Google Agenda desligado.");
      await recarregar();
    },
  };
}

/** Os compromissos do Google da pessoa na semana que começa em `segunda` (aaaa-mm-dd). */
export function useEspelhoDoGoogle(segunda: string, ligado: boolean) {
  const qc = useQueryClient();
  return (
    useQuery({
      queryKey: ["google", "espelho", segunda],
      enabled: ligado,
      staleTime: 60_000,
      retry: false,
      queryFn: async () => {
        const r = await google<{ eventos: DoGoogle[]; caiu?: boolean }>({
          acao: "espelho",
          de: `${segunda}T00:00:00-03:00`,
          ate: `${somarDias(segunda, 7)}T00:00:00-03:00`,
        });
        if (r.data?.caiu) {
          toast.error("A ligação com o Google Agenda caiu. Ligue a conta de novo.");
          void qc.invalidateQueries({ queryKey: ESTADO });
        }
        return r.data?.eventos ?? [];
      },
    }).data ?? []
  );
}

/** Por e-mail: true se o colega está ocupado no horário. Só traz quem ligou a conta. */
export function useOcupados(
  empresa: string,
  emails: string[],
  inicio: string | null,
  fim: string | null,
) {
  const { configurado } = useQuery(estadoDoGoogle).data ?? SEM;
  const valido = !!inicio && !!fim && new Date(fim) > new Date(inicio);
  return (
    useQuery({
      queryKey: ["google", "ocupados", empresa, [...emails].sort().join(), inicio, fim],
      enabled: configurado && valido && emails.length > 0,
      staleTime: 60_000,
      retry: false,
      queryFn: async () =>
        (
          await google<{ ocupados: Record<string, boolean> }>({
            acao: "ocupados",
            empresa,
            emails,
            inicio,
            fim,
          })
        ).data?.ocupados ?? {},
    }).data ?? {}
  );
}
