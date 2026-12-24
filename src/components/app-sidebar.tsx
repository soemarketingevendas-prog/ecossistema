import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import logo from "@/assets/logo-via-direta-branco.png";
import { Escolha } from "@/components/base";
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
import { useAcesso } from "@/lib/acesso";
import { ROTULO_PERFIL, VIA, rotulo } from "@/lib/rotulos";

export function marcaDoCaminho(path: string): string {
  return path.startsWith("/marca/") ? decodeURIComponent(path.split("/")[2] ?? "") : VIA;
}

export function AppSidebar() {
  const { email, marcas, pode, perfis } = useAcesso();
  const { setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const sair = useSair();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const marcaAtual = marcaDoCaminho(path);
  const nomeMarca = marcas.find((m) => m.id === marcaAtual)?.nome ?? "Ecossistema";

  const equipe = pode(VIA, "admin", "comercial", "suporte", "financeiro");
  const itens = [
    { to: "/painel", rotulo: "Painel da central", ver: true },
    { to: "/funil", rotulo: "Funil comercial", ver: pode(VIA, "admin", "comercial", "suporte") },
    {
      to: "/encontrar-instrutor",
      rotulo: "Encontrar instrutor",
      ver: pode(VIA, "admin", "comercial", "suporte"),
    },
    { to: "/instrutores", rotulo: "Cadastro de instrutor", ver: equipe },
    { to: "/acessos", rotulo: "Acessos", ver: pode(VIA, "admin") },
  ] as const;

  const ordenadas = [...marcas].sort((a, b) =>
    a.id === VIA ? -1 : b.id === VIA ? 1 : a.nome.localeCompare(b.nome),
  );

  function trocarMarca(id: string) {
    setOpenMobile(false);
    if (id === VIA) void navigate({ to: "/painel" });
    else void navigate({ to: "/marca/$marcaId", params: { marcaId: id } });
  }

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="gap-4 p-4">
        {marcaAtual === VIA ? (
          <img
            src={logo}
            alt="Via Direta"
            width={520}
            height={114}
            className="h-9 w-auto self-start"
          />
        ) : (
          <span className="text-lg font-semibold tracking-tight text-sidebar-accent-foreground">
            {nomeMarca}
          </span>
        )}
        {ordenadas.length > 1 && (
          <Escolha
            rotulo="Trocar de marca"
            value={marcaAtual}
            onChange={trocarMarca}
            opcoes={ordenadas.map((m) => ({ v: m.id, l: m.nome }))}
            className="border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground"
          />
        )}
      </SidebarHeader>
      <SidebarContent>
        {marcaAtual === VIA && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {itens
                  .filter((i) => i.ver)
                  .map((i) => (
                    <SidebarMenuItem key={i.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={path === i.to || path.startsWith(`${i.to}/`)}
                        className="h-9 px-3 font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground"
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
            {perfis(marcaAtual)
              .map((p) => rotulo(ROTULO_PERFIL, p))
              .join(", ") || "Sem perfil nesta marca"}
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
      </SidebarFooter>
    </Sidebar>
  );
}
