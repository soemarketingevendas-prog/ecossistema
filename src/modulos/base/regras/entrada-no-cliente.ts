import type { Acesso } from "@/lib/acesso";

/** Uma linha de public.entradas_no_cliente (banco/66), como as funções devolvem. */
export interface Entrada {
  id: number;
  cliente?: string;
  autor: string;
  motivo: string;
  tipo?: "livre" | "pedido";
  situacao: "aberta" | "pendente" | "aprovada" | "negada";
  criado_em: string;
  respondido_por: string | null;
  respondido_em: string | null;
  vale_ate: string | null;
}

/**
 * Quem é do grupo e alcança o cliente só pelo cargo geral precisa dar o motivo antes de entrar.
 * Com a entrada valendo, o banco devolve o cliente com o cargo de administrador e a porta some.
 */
export function precisaDaPorta(empresa: string, a: Acesso): boolean {
  const perfis = a.perfis(empresa);
  return (
    a.empresas.find((e) => e.id === empresa)?.tipo === "cliente" &&
    perfis.length > 0 &&
    perfis.every((p) => p === "super" || p === "gestor_crm")
  );
}

/** A direção do cliente responde os pedidos. Quem é do grupo, mesmo com a entrada valendo, não. */
export const respondePedidos = (empresa: string, a: Acesso) =>
  !a.rota &&
  a.empresas.find((e) => e.id === empresa)?.tipo === "cliente" &&
  a.pode(empresa, "admin", "gestor_comercial");

export function situacaoDa(e: Entrada, agora = new Date()): string {
  if (e.situacao === "pendente") return "Aguardando o cliente";
  if (e.situacao === "negada") return "Negada pelo cliente";
  return e.vale_ate && new Date(e.vale_ate) > agora ? "Valendo" : "Encerrada";
}
