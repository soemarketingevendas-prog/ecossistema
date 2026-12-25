import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Escolha } from "@/components/base";
import { Logo } from "@/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useSair } from "@/hooks/use-sair";
import { useAcesso, type Empresa, type Perfil } from "@/lib/acesso";
import { ROTULO_PERFIL, VIA, rotulo } from "@/lib/rotulos";
import { VERSAO } from "@/lib/versao";
import { porOrdemDoGrupo } from "@/modulos/base/regras/capa";
import { telasDa } from "@/modulos/crm/regras/menu";

/** Início e painel geral não são de nenhuma empresa: mostram o grupo todo, só para o super. */
export const GRUPO = "ecossistema";
const DO_GRUPO = [
  { to: "/inicio", rotulo: "Início" },
  { to: "/geral", rotulo: "Painel geral" },
] as const;

const emAcessos = (path: string) => path === "/acessos" || path.startsWith("/acessos/");

export function empresaDoCaminho(path: string, empresas: Empresa[] = []): string {
  if (DO_GRUPO.some((i) => i.to === path)) return GRUPO;
  if (path.startsWith("/marca/")) return decodeURIComponent(path.split("/")[2] ?? "");
  if (emAcessos(path) && !empresas.some((e) => e.id === VIA)) {
    return [...empresas].sort(porOrdemDoGrupo)[0]?.id ?? VIA;
  }
  return VIA;
}

const EQUIPE: Perfil[] = ["admin", "comercial", "suporte", "financeiro"];
const MENU = [
  { to: "/painel", rotulo: "Painel da central", perfis: EQUIPE },
  {
    to: "/funil",
    rotulo: "Funil comercial",
    modulo: "crm",
    perfis: ["admin", "comercial", "suporte"],
  },
  {
    to: "/encontrar-instrutor",
    rotulo: "Encontrar instrutor",
    modulo: "aulas",
    perfis: ["admin", "comercial", "suporte"],
  },
  { to: "/vendas", rotulo: "Vendas", modulo: "aulas", perfis: EQUIPE },
  {
    to: "/agenda",
    rotulo: "Agenda do instrutor",
    modulo: "aulas",
    perfis: ["admin", "comercial", "suporte", "instrutor"],
  },
  { to: "/aulas", rotulo: "Aulas e validação", modulo: "aulas", perfis: EQUIPE },
  {
    to: "/minhas-aulas",
    rotulo: "Minhas aulas",
    modulo: "aulas",
    perfis: ["instrutor", "aluno"],
    pessoal: true,
  },
  {
    to: "/repasses",
    rotulo: "Repasses",
    modulo: "aulas",
    perfis: ["admin", "financeiro", "instrutor"],
  },
  { to: "/instrutores", rotulo: "Cadastro de instrutor", modulo: "aulas", perfis: EQUIPE },
  { to: "/acessos", rotulo: "Acessos", perfis: ["admin"] },
] satisfies { to: string; rotulo: string; modulo?: string; perfis: Perfil[]; pessoal?: boolean }[];

const ITEM =
  "h-9 px-3 font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground";

export function AppSidebar() {
  const acesso = useAcesso();
  const { email, empresas, pode, perfis, souSuper, temModulo } = acesso;
  const { setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const sair = useSair();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const atual = empresaDoCaminho(path, empresas);
  const empresaAtual = empresas.find((e) => e.id === atual);
  const nome = empresaAtual?.nome ?? "Ecossistema";
  const meus = perfis(VIA);

  const itens = MENU.filter(
    (i) =>
      (!("modulo" in i) || temModulo(VIA, i.modulo)) &&
      // "Minhas aulas" é só de quem dá ou faz aula, então o super não a vê.
      ("pessoal" in i
        ? meus.some((p) => (i.perfis as Perfil[]).includes(p))
        : pode(VIA, ...i.perfis)),
  );
  const ordenadas = [...empresas].sort(porOrdemDoGrupo);

  function trocar(id: string) {
    setOpenMobile(false);
    if (id === GRUPO) void navigate({ to: "/inicio" });
    else if (id === VIA) void navigate({ to: "/painel" });
    else void navigate({ to: "/marca/$marcaId", params: { marcaId: id } });
  }

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="gap-4 p-4">
        <span className="text-lg font-semibold tracking-tight text-sidebar-accent-foreground">
          <Logo id={atual} nome={nome} tamanho="barra" />
        </span>
        {ordenadas.length > 1 && (
          <Escolha
            rotulo="Trocar de empresa"
            value={atual}
            onChange={trocar}
            opcoes={[
              ...(souSuper ? [{ v: GRUPO, l: "Ecossistema" }] : []),
              ...ordenadas.map((e) => ({ v: e.id, l: e.nome })),
            ]}
            className="border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground"
          />
        )}
      </SidebarHeader>
      <SidebarContent>
        {atual === GRUPO && souSuper && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {DO_GRUPO.map((i) => (
                  <SidebarMenuItem key={i.to}>
                    <SidebarMenuButton asChild isActive={path === i.to} className={ITEM}>
                      <Link to={i.to} onClick={() => setOpenMobile(false)}>
                        {i.rotulo}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        {atual !== VIA && atual !== GRUPO && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {telasDa(atual, acesso).map((t) => (
                  <SidebarMenuItem key={t.tela}>
                    <SidebarMenuButton
                      asChild
                      isActive={path.endsWith(`/${t.tela}`)}
                      className={ITEM}
                    >
                      <Link
                        to="/marca/$marcaId/$tela"
                        params={{ marcaId: atual, tela: t.tela }}
                        onClick={() => setOpenMobile(false)}
                      >
                        {t.rotulo}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
                {empresaAtual?.tipo === "propria" && pode(atual, "admin") && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={emAcessos(path)} className={ITEM}>
                      <Link to="/acessos" onClick={() => setOpenMobile(false)}>
                        Acessos
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        {atual === VIA && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {itens.map((i) => (
                  <SidebarMenuItem key={i.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={path === i.to || path.startsWith(`${i.to}/`)}
                      className={ITEM}
                    >
                      <Link to={i.to} onClick={() => setOpenMobile(false)}>
                        {i.rotulo}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter className="gap-2 border-t border-sidebar-border p-4">
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium text-sidebar-accent-foreground">{email}</p>
          <p className="truncate text-xs text-sidebar-foreground/70">
            {(atual === GRUPO && souSuper ? ["super"] : perfis(atual))
              .map((p) => rotulo(ROTULO_PERFIL, p))
              .join(", ") || "Sem perfil nesta empresa"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void sair()}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <LogOut className="h-4 w-4" />
          Sair
        </button>
        <p className="px-2 text-xs text-sidebar-foreground/70">{VERSAO}</p>
      </SidebarFooter>
    </Sidebar>
  );
}
