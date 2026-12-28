import { FunctionsHttpError } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";

import { DEMONSTRACAO } from "@/lib/demonstracao";

import type { Captacao, Envio, Formulario, Pagina } from "@/modulos/crm/regras/captacao";

import { banco } from "./empresa";

/** Campanhas, números e opções do editor. Não traz dado de lead: o gestor de tráfego também lê. */
export const useCaptacao = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "captacao"],
    queryFn: async () => {
      const { data, error } = await banco.rpc("captacao_da", { p_empresa: empresa });
      if (error) throw error;
      return data as Captacao;
    },
  });

/** Os formulários que a pessoa enviou, do primeiro ao último. */
export const useEnviosDe = (empresa: string, contato: string) =>
  useQuery({
    queryKey: ["crm", empresa, "envios", contato],
    queryFn: async () => {
      const { data, error } = await banco
        .from("captacao_envios")
        .select(
          "id,campanha,gerou_card,nome,telefone,respostas,canal,origem,aceite,politica,ofertas,criado_em",
        )
        .eq("contato_id", contato)
        .order("criado_em");
      if (error) throw error;
      return data as unknown as Envio[];
    },
  });

/** Sem login. null: a campanha não existe ou está desligada. */
export const useFormulario = (codigo: string) =>
  useQuery({
    queryKey: ["formulario", codigo],
    // Voltar para a aba não pode trocar o texto enquanto a pessoa preenche.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await banco.rpc("formulario", { p_codigo: codigo });
      if (error) throw error;
      return (data as Formulario | null) ?? null;
    },
  });

/** Sem login. null: a campanha está desligada ou não tem página. */
export const usePagina = (codigo: string) =>
  useQuery({
    queryKey: ["pagina", codigo],
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await banco.rpc("pagina", { p_codigo: codigo });
      if (error) throw error;
      return (data as Pagina | null) ?? null;
    },
  });
/** Conta a visita ou o clique no WhatsApp. Se falhar, a pessoa não fica sabendo: a página não depende disso. */
export function contarPagina(
  codigo: string,
  tipo: "visita" | "clique",
  origem: Record<string, string>,
) {
  // O pedido só sai quando alguém espera por ele: sem o then(), nada é enviado.
  void banco
    .rpc("contar_pagina", { p_codigo: codigo, p_tipo: tipo, p_origem: origem })
    .then(() => undefined);
}

export interface DadosDoEnvio {
  nome: string;
  telefone: string;
  email: string;
  cidade: string;
  respostas: Record<string, string>;
  aceite: boolean;
  ofertas: boolean;
  versao: string;
  extra: string;
  origem: Record<string, string>;
}
/** O texto da autorização mudou enquanto a pessoa preenchia. */
export const TEXTO_MUDOU = "RT409";
/** null: deu certo. */
export async function enviarFormulario(
  codigo: string,
  p: DadosDoEnvio,
): Promise<{ codigo: string; mensagem: string } | null> {
  const { error } = await banco.rpc("enviar_formulario", { p_codigo: codigo, p });
  if (!error) return null;
  const nossa = error.code === "P0001" || error.code === TEXTO_MUDOU;
  return {
    codigo: error.code,
    mensagem: nossa
      ? error.message
      : "Não foi possível enviar. Confira a internet e tente de novo.",
  };
}

/** Onde as plataformas de anúncio entregam os leads. */
export const SERVICO_DE_LEADS = `${String(import.meta.env["VITE_SUPABASE_URL"] ?? "https://exemplo.supabase.co")}/functions/v1/captacao`;

/** Pede ao serviço dos leads. A explicação de uma recusa vem em português no corpo da resposta. */
export async function servicoDeLeads<T>(caminho: string, corpo?: Record<string, unknown>) {
  const { data, error } = await banco.functions.invoke(`captacao/${caminho}`, {
    method: corpo ? "POST" : "GET",
    ...(corpo ? { body: corpo } : {}),
  });
  let falha: { message: string } | null = null;
  if (error) {
    const lido =
      error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    falha = { message: lido?.mensagem ?? "O serviço não respondeu. Tente de novo." };
  }
  return { data: data as T | null, error: falha };
}

export interface AppDaMeta {
  /** null: o aplicativo do grupo na Meta ainda não foi configurado neste ambiente. */
  app: string | null;
  versao: string;
}
export const useAppDaMeta = (ligado: boolean) =>
  useQuery({
    queryKey: ["captacao", "meta-app"],
    enabled: ligado,
    staleTime: Infinity,
    queryFn: async (): Promise<AppDaMeta> => {
      // Na demonstração não há serviço.
      if (DEMONSTRACAO) return { app: null, versao: "" };
      const { data, error } = await servicoDeLeads<AppDaMeta>("meta/app");
      if (error || !data) throw new Error(error?.message);
      return data;
    },
  });

export interface PaginaDaMeta {
  id: string;
  nome: string;
  token: string;
  formularios: { id: string; nome: string }[];
}
