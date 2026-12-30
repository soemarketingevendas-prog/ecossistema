import { createClient } from "@supabase/supabase-js";
import type { Acesso } from "./porta.ts";

/** Entra no banco com o login de quem pediu: quem decide a permissão são as regras do banco. */
export async function acessoDoPedido(
  pedido: Request,
  url: string,
  chave: string,
): Promise<Acesso | null> {
  const login = /^Bearer (.+)$/i.exec(pedido.headers.get("authorization") ?? "")?.[1];
  if (!login) return null;
  const banco = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${login}` } },
  });
  const email = (await banco.auth.getUser(login)).data.user?.email?.toLowerCase();
  if (!email) return null;

  return {
    async canal(id) {
      const { data, error } = await banco
        .from("canais")
        .select("id,nome,empresa_id")
        .eq("id", id)
        .eq("tipo", "whatsapp_qr")
        .maybeSingle();
      if (error) throw new Error("O banco não respondeu");
      if (!data) return null;
      const permissao = await banco.rpc("cuida_do_sensivel", { p_empresa: data.empresa_id });
      if (permissao.error) throw new Error("O banco não respondeu");
      return permissao.data === true ? { id: data.id, nome: data.nome } : null;
    },
    async mensagemMinha(id) {
      const { data, error } = await banco
        .from("mensagens")
        .select("id")
        .eq("id", id)
        .eq("direcao", "saida")
        .eq("autor", email)
        .maybeSingle();
      if (error) throw new Error("O banco não respondeu");
      return data !== null;
    },
    async arquivoDa(mensagem) {
      const { data, error } = await banco
        .from("mensagens")
        .select("tipo,arquivo,arquivo_nome")
        .eq("id", mensagem)
        .maybeSingle();
      if (error) throw new Error("O banco não respondeu");
      if (!data?.arquivo) return null;
      return { caminho: data.arquivo, tipo: data.tipo, nome: data.arquivo_nome ?? "arquivo" };
    },
    async canalDaMinhaConversa(id) {
      const { data, error } = await banco
        .from("conversas")
        .select("canal_id")
        .eq("id", id)
        .eq("atendente", email)
        .neq("situacao", "encerrada")
        .maybeSingle();
      if (error) throw new Error("O banco não respondeu");
      return data?.canal_id ?? null;
    },
  };
}
