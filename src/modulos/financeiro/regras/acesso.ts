import type { Acesso, Perfil } from "@/lib/acesso";
import { telasDa } from "@/modulos/crm/regras/menu";

const propria = (empresa: string, a: Acesso) =>
  a.empresas.some((e) => e.id === empresa && e.tipo === "propria");

/** Espelho de public.cuida_do_dinheiro(). Não usa ve() nem pode(): elas deixam o Implantador entrar. */
export const veDinheiro = (empresa: string, a: Acesso) =>
  propria(empresa, a) &&
  (a.souSuper ||
    a.perfis(empresa).includes("financeiro") ||
    a.departamentos(empresa).includes("financeiro"));
/** O mesmo ao gravar: quem "só vê" o Financeiro não marca pagamento. */
export const mexeDinheiro = (empresa: string, a: Acesso) =>
  propria(empresa, a) &&
  (a.souSuper ||
    a.perfis(empresa).includes("financeiro") ||
    a.departamentos(empresa, "mexer").includes("financeiro"));

const FORA_DA_EQUIPE: Perfil[] = ["instrutor", "aluno", "consultor", "estrategista"];
/** Instrutor e aluno têm a própria tela. Equipe de empresa cliente não recebe do grupo. */
export const veMeusGanhos = (empresa: string, a: Acesso) =>
  propria(empresa, a) && a.perfis(empresa).some((p) => !FORA_DA_EQUIPE.includes(p));

const temClientes = (empresa: string, a: Acesso) =>
  propria(empresa, a) && telasDa(empresa, a).some((t) => t.tela === "clientes");
export const empresasComClientes = (a: Acesso) =>
  a.empresas.filter((e) => temClientes(e.id, a) && !e.modulos.includes("aulas"));
/** Na Via Direta o cliente é aluno, com telas próprias; a pessoa ainda vê ali os clientes das outras. */
export const veMeusClientes = (empresa: string, a: Acesso) =>
  propria(empresa, a) && empresasComClientes(a).length > 0;

export const noGrupo = (regra: (empresa: string, a: Acesso) => boolean, a: Acesso) =>
  a.empresas.some((e) => regra(e.id, a));
