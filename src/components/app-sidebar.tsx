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
import { VIA } from "@/lib/rotulos";
import { VERSAO } from "@/lib/versao";
import { porOrdemDoGrupo } from "@/modulos/base/regras/capa";
import { usaInicio } from "@/modulos/base/regras/inicio";
import { telasDa, telasDaVia } from "@/modulos/crm/regras/menu";

/** Início não é de nenhuma empresa: mostra o grupo todo para a equipe. */
export const GRUPO = "ecossistema";
const DO_GRUPO = [{ to: "/inicio", rotulo: "Início" }] as const;

const emAcessos = (path: string) => path === "/acessos" || path.startsWith("/acessos/");
const emRegistros = (path: string) => path === "/registros" || path.startsWith("/registros/");

export function empresaDoCaminho(path: string, empresas: Empresa[] = []): string {
  if (path === "/geral" || emRegistros(path) || DO_GRUPO.some((i) => i.to === path)) return GRUPO;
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
] satisfies { to: string; rotulo: string; modulo?: string; perfis: Perfil[]; pessoal?: boolean }[];

const ITEM =
  "h-9 px-3 font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground";

function ItensCrm({
  marca,
  telas,
  path,
  aoClicar,
}: {
  marca: string;
  telas: { tela: string; rotulo: string }[];
  path: string;
  aoClicar: () => void;
}) {
  return telas.map((t) => {
    const base = `/marca/${marca}/${t.tela}`;
    return (
      <SidebarMenuItem key={t.tela}>
        <SidebarMenuButton
          asChild
          isActive={path === base || path.startsWith(`${base}/`)}
          className={ITEM}
        >
          <Link
            to="/marca/$marcaId/$tela"
            params={{ marcaId: marca, tela: t.tela }}
            onClick={aoClicar}
          >
            {t.rotulo}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  });
}

export function AppSidebar() {
  const acesso = useAcesso();
  const { email, empresas, ve, dirige, cargos, perfis, temModulo } = acesso;
  const { setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const sair = useSair();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const atual = empresaDoCaminho(path, empresas);
  const empresaAtual = empresas.find((e) => e.id === atual);
  const nome = empresaAtual?.nome ?? "ROTA";
  const meus = perfis(VIA);
  const temInicio = usaInicio(acesso);
  const veRegistros = empresas.some((e) => e.tipo === "propria" && ve(e.id, "admin", "gestor_crm"));

  const itens = MENU.filter(
    (i) =>
      (!("modulo" in i) || temModulo(VIA, i.modulo)) &&
      // "Minhas aulas" é só de quem dá ou faz aula, então o super não a vê.
      ("pessoal" in i
        ? meus.some((p) => (i.perfis as Perfil[]).includes(p))
        : ve(VIA, ...i.perfis)),
  );
  const ordenadas = [...empresas].sort(porOrdemDoGrupo);
  const opcoesTroca = [
    ...(temInicio ? [{ v: GRUPO, l: "ROTA" }] : []),
    ...ordenadas.map((e) => ({ v: e.id, l: e.nome })),
  ];
  const cargosRodape =
    atual === GRUPO ? [...new Set(empresas.flatMap((e) => cargos(e.id)))] : cargos(atual);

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
        {opcoesTroca.length > 1 && (
          <Escolha
            rotulo="Trocar de empresa"
            value={atual}
            onChange={trocar}
            opcoes={opcoesTroca}
            className="border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground"
          />
        )}
      </SidebarHeader>
      <SidebarContent>
        {atual === GRUPO && (temInicio || veRegistros) && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {temInicio &&
                  DO_GRUPO.map((i) => (
                    <SidebarMenuItem key={i.to}>
                      <SidebarMenuButton asChild isActive={path === i.to} className={ITEM}>
                        <Link to={i.to} onClick={() => setOpenMobile(false)}>
                          {i.rotulo}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                {veRegistros && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={emRegistros(path)} className={ITEM}>
                      <Link to="/registros" onClick={() => setOpenMobile(false)}>
                        Registros
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        {atual !== VIA && atual !== GRUPO && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <ItensCrm
                  marca={atual}
                  telas={telasDa(atual, acesso)}
                  path={path}
                  aoClicar={() => setOpenMobile(false)}
                />
                {empresaAtual?.tipo === "propria" && dirige(atual) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={emAcessos(path)} className={ITEM}>
                      <Link to="/acessos" onClick={() => setOpenMobile(false)}>
                        Acessos
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {empresaAtual?.tipo === "propria" && ve(atual, "admin", "gestor_crm") && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={emRegistros(path)} className={ITEM}>
                      <Link to="/registros" onClick={() => setOpenMobile(false)}>
                        Registros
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
                <ItensCrm
                  marca={VIA}
                  telas={telasDaVia(acesso)}
                  path={path}
                  aoClicar={() => setOpenMobile(false)}
                />
                {dirige(VIA) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={emAcessos(path)} className={ITEM}>
                      <Link to="/acessos" onClick={() => setOpenMobile(false)}>
                        Acessos
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {ve(VIA, "admin", "gestor_crm") && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={emRegistros(path)} className={ITEM}>
                      <Link to="/registros" onClick={() => setOpenMobile(false)}>
                        Registros
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter className="gap-2 border-t border-sidebar-border p-4">
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium text-sidebar-accent-foreground">{email}</p>
          <p className="truncate text-xs text-sidebar-foreground/70">
            {cargosRodape.join(", ") || "Sem perfil nesta empresa"}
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
