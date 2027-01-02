import { createContext, useContext } from "react";
import type { Database, Enums } from "@/integrations/supabase/types";
import { ROTULO_PERFIL, rotulo } from "@/lib/rotulos";
import { MARCAS } from "@/marcas";

export type Perfil = Enums<"perfil">;
/** Uma linha por empresa e perfil, como o banco devolve em minhas_empresas(). */
type DoBanco = Database["public"]["Functions"]["minhas_empresas"]["Returns"][number];
/** As últimas só vêm do banco que já recebeu o 17, e vazias quando a pessoa não tem cargo criado. */
export type LinhaAcesso = Omit<DoBanco, "cargo" | "nivel" | "area" | "departamentos"> & {
  cargo?: string | null;
  nivel?: string | null;
  area?: string | null;
  departamentos?: DoBanco["departamentos"];
};

/** Já entram, mas ainda não têm telas. Cada entrega tira daqui o cargo que ganhou a parte dele. */
export const CARGOS_EM_PREPARACAO: Perfil[] = ["estrategista", "consultor"];

/** Os departamentos que a direção libera, na ordem da tela. */
export const SETORES = [
  "comercial",
  "marketing",
  "design",
  "sucesso",
  "treinamento",
  "financeiro",
  "operacao",
  "atendimento",
  "tecnologia",
] as const;
export type Setor = (typeof SETORES)[number];
export type NivelDeAcesso = "ver" | "mexer";
/** "acessos" não é departamento: é o poder de liberar acesso na empresa, que só a direção dá. */
export type Departamentos = Partial<Record<Setor | "acessos", NivelDeAcesso>>;
/** Espelho de public.cargos_dos(): o que cada departamento abre. */
const CARGOS_DO_SETOR: Record<Setor, Perfil[]> = {
  comercial: ["gestor_comercial", "comercial"],
  financeiro: ["financeiro"],
  operacao: ["suporte"],
  atendimento: ["suporte"],
  tecnologia: ["gestor_crm"],
  sucesso: ["cs"],
  marketing: ["trafego", "social_media"],
  // Clientes, agenda e atividades, sem captação nem painel de tráfego (banco/72).
  design: ["social_media"],
  treinamento: ["treinador"],
};
/** Cargos em que se escolhe o setor no cadastro, e o que dá para escolher. */
export const SETORES_DE: Partial<Record<Perfil, Setor[]>> = {
  supervisor: ["operacao", "sucesso", "tecnologia", "marketing", "atendimento", "treinamento"],
  consultor: ["comercial", "marketing"],
};
export const GRUPOS_DE_CARGO: { nome: string; perfis: Perfil[] }[] = [
  { nome: "Diretoria", perfis: ["super", "admin", "socio"] },
  { nome: "Coordenadores e gestores", perfis: ["gestor_comercial", "supervisor"] },
  {
    nome: "Equipe",
    perfis: [
      "comercial",
      "trafego",
      "social_media",
      "cs",
      "suporte",
      "financeiro",
      "treinador",
      "estrategista",
    ],
  },
  { nome: "Tecnologia", perfis: ["gestor_crm"] },
  // Na tela, cada cargo criado aparece com o próprio nome.
  { nome: "Criados pela direção", perfis: ["personalizado"] },
  { nome: "Parceiro", perfis: ["consultor"] },
  { nome: "Via Direta", perfis: ["instrutor", "aluno"] },
];
const SO_O_SUPER_LIBERA: Perfil[] = ["super", "gestor_crm", "admin", "socio"];
/** Espelho de departamentos_do_acesso: a direção já vê tudo, e os outros são de fora. */
const SEM_LIBERACAO: Perfil[] = [...SO_O_SUPER_LIBERA, "instrutor", "aluno", "consultor"];
export const aceitaDepartamentos = (p: Perfil) => !SEM_LIBERACAO.includes(p);
/** Departamentos que o próprio cargo já abre, para avisar na tela antes de liberar outros. */
export const setoresDoCargo = (p: Perfil) =>
  SETORES.filter((s) => s !== "design" && CARGOS_DO_SETOR[s].includes(p));

export interface Empresa {
  id: string;
  nome: string;
  tipo: string;
  modulos: string[];
  /** Id da marca dona. Cliente da SOE Sales tem a marca soe-sales. */
  marca: string | null;
  /** Só da empresa do grupo. Nas originais, valem as de src/marcas. */
  cor?: string | undefined;
  logo?: string | undefined;
}

export interface Acesso {
  email: string;
  empresas: Empresa[];
  souSuper: boolean;
  /** Enxerga a ROTA, a visão de todas as empresas. Quem não enxerga nem deve saber que ela existe. */
  rota: boolean;
  /** Espelho de public.pode() ao gravar: use em botões. Quem decide é o banco. */
  pode: (empresa: string, ...perfis: Perfil[]) => boolean;
  /** O mesmo ao ler: soma os departamentos que a pessoa "só vê". Use em menus, telas e consultas. */
  ve: (empresa: string, ...perfis: Perfil[]) => boolean;
  /** Espelho de public.dirige(): a direção, que libera qualquer acesso abaixo dela. */
  dirige: (empresa: string) => boolean;
  /** A direção, o Implantador e quem recebeu o poder de liberar acesso. Ver podeLiberar(). */
  libera: (empresa: string) => boolean;
  /**
   * Espelho de public.cuida_do_sensivel(): conexões e desenho dos funis. Nas empresas do grupo, só o Diretor
   * do grupo e o Implantador; no CRM de cliente, a direção dele.
   */
  cuidaDoSensivel: (empresa: string) => boolean;
  /** Departamentos do cargo criado e os liberados para a pessoa. Com nível, só os liberados nele. */
  departamentos: (empresa: string, nivel?: NivelDeAcesso) => Setor[];
  /** Áreas em que a pessoa acompanha a equipe. */
  coordena: (empresa: string) => Setor[];
  /** Os cargos como aparecem escritos: o criado pela direção usa o próprio nome. */
  cargos: (empresa: string) => string[];
  temModulo: (empresa: string, modulo: string) => boolean;
  perfis: (empresa: string) => Perfil[];
  /** Os setores escolhidos no cadastro. Vazio para os cargos que não escolhem. */
  setores: (empresa: string, perfil: Perfil) => Setor[];
}

// O banco antigo não devolve estas colunas.
const setoresDa = (l: LinhaAcesso) => (l.setores ?? []) as Setor[];
const liberadosDa = (l: LinhaAcesso) =>
  Object.entries((l.departamentos ?? {}) as Departamentos) as [Setor, NivelDeAcesso][];

function cobre(l: LinhaAcesso, perfis: Perfil[], lendo: boolean): boolean {
  const algum = (cargos: Perfil[]) => cargos.some((c) => perfis.includes(c));
  if (perfis.includes(l.perfil)) return true;
  if (l.perfil === "gestor_comercial" && perfis.includes("comercial")) return true;
  if (l.tipo !== "propria") return false;
  if (l.perfil === "super" || l.perfil === "gestor_crm") return true;
  if (l.perfil === "socio" && perfis.includes("admin")) return true;
  if (l.perfil === "supervisor" && setoresDa(l).some((s) => algum(CARGOS_DO_SETOR[s] ?? [])))
    return true;
  return liberadosDa(l).some(
    ([s, nivel]) =>
      (lendo || nivel === "mexer") &&
      // Na própria área, quem é da equipe vende só a carteira dele.
      algum(
        s === "comercial" && l.nivel === "equipe" && l.area === s
          ? ["comercial"]
          : (CARGOS_DO_SETOR[s] ?? []),
      ),
  );
}

/** `rota` é a resposta de public.ve_rota(). */
export function montarAcesso(email: string, linhas: LinhaAcesso[], rota = false): Acesso {
  const empresas = [
    ...new Map(
      linhas.map((l) => {
        const marca = l.marca as {
          id?: string;
          cor_destaque?: string | null;
          logo?: string | null;
        } | null;
        const empresa: Empresa = {
          id: l.empresa_id,
          nome: l.nome,
          tipo: l.tipo,
          modulos: l.modulos,
          marca: marca?.id ?? null,
        };
        if (l.tipo === "propria" && !Object.hasOwn(MARCAS, l.empresa_id)) {
          if (marca?.cor_destaque) empresa.cor = marca.cor_destaque;
          if (marca?.logo) empresa.logo = marca.logo;
        }
        return [l.empresa_id, empresa];
      }),
    ).values(),
  ];
  const da = (empresa: string) => linhas.filter((l) => l.empresa_id === empresa);
  const dirige = (empresa: string) =>
    da(empresa).some(
      (l) =>
        l.perfil === "admin" ||
        (l.tipo === "propria" && (l.perfil === "super" || l.perfil === "socio")),
    );
  return {
    email,
    empresas,
    souSuper: linhas.some((l) => l.perfil === "super"),
    rota: rota || linhas.some((l) => l.perfil === "super" || l.perfil === "gestor_crm"),
    pode: (empresa, ...perfis) => da(empresa).some((l) => cobre(l, perfis, false)),
    ve: (empresa, ...perfis) => da(empresa).some((l) => cobre(l, perfis, true)),
    dirige,
    libera: (empresa) =>
      dirige(empresa) ||
      da(empresa).some(
        (l) =>
          l.tipo === "propria" &&
          (l.perfil === "gestor_crm" ||
            (l.departamentos as Departamentos | undefined)?.acessos === "mexer"),
      ),
    cuidaDoSensivel: (empresa) =>
      da(empresa).some((l) =>
        (l.tipo === "propria" ? ["super", "gestor_crm"] : ["admin", "gestor_crm"]).includes(
          l.perfil,
        ),
      ),
    departamentos: (empresa, nivel) => {
      const meus = da(empresa).flatMap((l) =>
        liberadosDa(l).flatMap(([s, n]) => (!nivel || n === nivel ? [s] : [])),
      );
      return SETORES.filter((s) => meus.includes(s));
    },
    coordena: (empresa) => [
      ...new Set(
        da(empresa).flatMap((l) =>
          l.perfil === "supervisor"
            ? setoresDa(l)
            : l.nivel === "gestor" && l.area
              ? [l.area as Setor]
              : [],
        ),
      ),
    ],
    cargos: (empresa) => [
      ...new Set(da(empresa).map((l) => l.cargo ?? rotulo(ROTULO_PERFIL, l.perfil))),
    ],
    temModulo: (empresa, modulo) =>
      empresas.some((e) => e.id === empresa && e.modulos.includes(modulo)),
    perfis: (empresa) => [...new Set(da(empresa).map((l) => l.perfil))],
    setores: (empresa, perfil) => [
      ...new Set(
        da(empresa)
          .filter((l) => l.perfil === perfil)
          .flatMap(setoresDa),
      ),
    ],
  };
}

/** Espelho de quem pode cadastrar ou mudar um acesso das empresas do grupo. */
export function podeLiberar(
  a: Acesso,
  empresa: string | null,
  perfil: Perfil,
  email: string,
  /** Os da pessoa e os do cargo criado. */
  departamentos: Departamentos = {},
) {
  if (a.souSuper) return empresa === null || a.pode(empresa, "admin") || email !== a.email;
  return (
    empresa !== null &&
    email !== a.email &&
    !SO_O_SUPER_LIBERA.includes(perfil) &&
    (a.dirige(empresa) ||
      // O financeiro e o próprio poder de liberar são só da direção.
      (a.libera(empresa) &&
        perfil !== "financeiro" &&
        !departamentos.financeiro &&
        !departamentos.acessos))
  );
}

const Ctx = createContext<Acesso | null>(null);
export const AcessoProvider = Ctx.Provider;

export function useAcesso(): Acesso {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAcesso fora do AcessoProvider");
  return v;
}
