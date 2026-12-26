import { supabase } from "@/integrations/supabase/client";
import type { Setor } from "@/lib/acesso";
import { DEMONSTRACAO } from "@/lib/demonstracao";
import { VIA } from "@/lib/rotulos";
import { VERSAO } from "@/lib/versao";

export type TipoDeErro = "tela" | "leitura" | "gravacao";

const TELAS: [RegExp, Setor][] = [
  [/^\/(vendas|repasses)/, "financeiro"],
  [/^\/(aulas|instrutores|agenda|encontrar-instrutor|minhas-aulas)/, "operacao"],
  [/^(\/marca\/[^/]+)?\/(acessos|registros)|\/conexoes/, "tecnologia"],
  [/\/(inbox|ligacoes)/, "atendimento"],
  [/\/clientes/, "sucesso"],
  [/^\/funil|\/(pipeline|contatos|agenda|tarefas|relatorios)/, "comercial"],
];
const DO_GRUPO = /^\/(inicio|geral|acessos|registros|auth)?(\/|$)/;

/** De que empresa e departamento é a tela em que o erro aconteceu. */
export function lugarDe(tela: string): { empresa: string | null; departamento: Setor | null } {
  const marca = /^\/marca\/([^/]+)/.exec(tela)?.[1];
  return {
    empresa: marca ? decodeURIComponent(marca) : DO_GRUPO.test(tela) ? null : VIA,
    departamento: TELAS.find(([t]) => t.test(tela))?.[1] ?? null,
  };
}

/** Recusa escrita por nós ("Informe o motivo") é aviso, não defeito. "Sem permissão" entra: a tela não devia oferecer. */
export const vaiParaOsRegistros = (e: { message: string; code?: string }) =>
  e.code !== "P0001" || e.message === "Sem permissão";

const MINUTO = 60_000;
const recentes = new Map<string, number>();

/** Guarda o erro para a página Registros. Nunca atrapalha quem está usando: se falhar, fica quieto. */
export function registrarErro(tipo: TipoDeErro, erro: unknown): void {
  if (typeof window === "undefined" || DEMONSTRACAO) return;
  const { message, code } = (erro ?? {}) as { message?: unknown; code?: unknown };
  const mensagem = typeof message === "string" && message ? message : String(erro);
  const codigo = typeof code === "string" ? code : undefined;
  if (!vaiParaOsRegistros({ message: mensagem, ...(codigo && { code: codigo }) })) return;
  const tela = window.location.pathname;
  const chave = `${tipo} ${tela} ${mensagem}`;
  const agora = Date.now();
  if (agora - (recentes.get(chave) ?? 0) < MINUTO) return;
  recentes.set(chave, agora);
  const { empresa, departamento } = lugarDe(tela);
  void (async () => {
    try {
      await supabase.rpc("registrar_erro", {
        p_empresa: empresa as string,
        p_departamento: departamento as string,
        p_tela: tela,
        p_tipo: tipo,
        p_mensagem: mensagem,
        ...(codigo && { p_codigo: codigo }),
        p_versao: VERSAO,
      });
    } catch {
      // Sem internet, o próprio registro também não sai.
    }
  })();
}
