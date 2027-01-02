import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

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
import { useAcesso, type Perfil } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";
import { VERSAO } from "@/lib/versao";
import { usaInicio } from "@/modulos/base/regras/inicio";
import {
  GRUPO,
  empresaDoCaminho,
  veAcessosDa,
  veAcessosDoGrupo,
  veRegistrosDa,
  veRegistrosDoGrupo,
} from "@/modulos/base/regras/navegacao";
import { veCrms } from "@/modulos/base/regras/crms";
import { telaDeImplantacao } from "@/modulos/base/regras/implantacao";
import { telasDa, telasDaVia } from "@/modulos/crm/regras/menu";
import {
  noGrupo as algumaEmpresa,
  veDinheiro,
  veMeusClientes,
  veMeusGanhos,
} from "@/modulos/financeiro/regras/acesso";

export { GRUPO, empresaDoCaminho };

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

function ItemDaEmpresa({
  marca,
  tela,
  rotulo,
  path,
  aoClicar,
}: {
  marca: string;
  tela: string;
  rotulo: string;
  path: string;
  aoClicar: () => void;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={path === `/marca/${marca}/${tela}`} className={ITEM}>
        <Link to="/marca/$marcaId/$tela" params={{ marcaId: marca, tela }} onClick={aoClicar}>
          {rotulo}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const acesso = useAcesso();
  const { email, empresas, ve, cargos, perfis, temModulo } = acesso;
  const { setOpenMobile } = useSidebar();
  const sair = useSair();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const atual = empresaDoCaminho(path);
  const empresaAtual = empresas.find((e) => e.id === atual);
  const nome = empresaAtual?.nome ?? (acesso.rota ? "ROTA" : "");
  const meus = perfis(VIA);
  const temInicio = acesso.rota && usaInicio(acesso);
  const veAcessos = veAcessosDoGrupo(acesso);
  const veRegistros = veRegistrosDoGrupo(acesso);

  const itens = MENU.filter(
    (i) =>
      (!("modulo" in i) || temModulo(VIA, i.modulo)) &&
      // "Minhas aulas" é só de quem dá ou faz aula, então o super não a vê.
      ("pessoal" in i
        ? meus.some((p) => (i.perfis as Perfil[]).includes(p))
        : ve(VIA, ...i.perfis)),
  );
  const noGrupo = atual === GRUPO;
  const cargosRodape =
    atual === GRUPO ? [...new Set(empresas.flatMap((e) => cargos(e.id)))] : cargos(atual);

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="gap-4 p-4">
        {!noGrupo && temInicio && (
          <Link
            to="/inicio"
            onClick={() => setOpenMobile(false)}
            className="-mb-2 text-sm font-medium text-sidebar-foreground/80 hover:text-sidebar-accent-foreground"
          >
            ← ROTA
          </Link>
        )}
        <span className="text-lg font-semibold tracking-tight text-sidebar-accent-foreground">
          <Logo id={atual} nome={nome} imagem={empresaAtual?.logo} tamanho="barra" />
        </span>
        {empresaAtual?.tipo === "cliente" && (
          <p className="-mt-3 text-xs text-sidebar-foreground/70">CRM SOE Sales</p>
        )}
      </SidebarHeader>
      <SidebarContent>
        {noGrupo && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {temInicio && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={path === "/inicio"} className={ITEM}>
                      <Link to="/inicio" onClick={() => setOpenMobile(false)}>
                        Início
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={path === "/atividades"} className={ITEM}>
                    <Link to="/atividades" onClick={() => setOpenMobile(false)}>
                      Atividades
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={path === "/compromissos"} className={ITEM}>
                    <Link to="/compromissos" onClick={() => setOpenMobile(false)}>
                      Agenda
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {algumaEmpresa(veMeusClientes, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={path === "/meus-clientes"}
                      className={ITEM}
                    >
                      <Link to="/meus-clientes" onClick={() => setOpenMobile(false)}>
                        Meus clientes
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {algumaEmpresa(veMeusGanhos, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={path === "/meus-ganhos"} className={ITEM}>
                      <Link to="/meus-ganhos" onClick={() => setOpenMobile(false)}>
                        Meus ganhos
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {algumaEmpresa(veDinheiro, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={path === "/financeiro"} className={ITEM}>
                      <Link to="/financeiro" onClick={() => setOpenMobile(false)}>
                        Financeiro
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {veAcessos && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={path === "/acessos"} className={ITEM}>
                      <Link to="/acessos" onClick={() => setOpenMobile(false)}>
                        Acessos e cargos
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {veRegistros && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={path === "/registros"} className={ITEM}>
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
                {veMeusClientes(atual, acesso) && (
                  <ItemDaEmpresa
                    marca={atual}
                    tela="meus-clientes"
                    rotulo="Meus clientes"
                    path={path}
                    aoClicar={() => setOpenMobile(false)}
                  />
                )}
                {veMeusGanhos(atual, acesso) && (
                  <ItemDaEmpresa
                    marca={atual}
                    tela="meus-ganhos"
                    rotulo="Meus ganhos"
                    path={path}
                    aoClicar={() => setOpenMobile(false)}
                  />
                )}
                {veCrms(atual, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={path === `/marca/${atual}/crms`}
                      className={ITEM}
                    >
                      <Link
                        to="/marca/$marcaId/$tela"
                        params={{ marcaId: atual, tela: "crms" }}
                        onClick={() => setOpenMobile(false)}
                      >
                        Clientes e CRMs
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {telaDeImplantacao(atual, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={path === `/marca/${atual}/implantacao`}
                      className={ITEM}
                    >
                      <Link
                        to="/marca/$marcaId/$tela"
                        params={{ marcaId: atual, tela: "implantacao" }}
                        onClick={() => setOpenMobile(false)}
                      >
                        {telaDeImplantacao(atual, acesso) === "cliente"
                          ? "Sua implantação"
                          : "Implantação"}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {veDinheiro(atual, acesso) && (
                  <ItemDaEmpresa
                    marca={atual}
                    tela="financeiro"
                    rotulo="Financeiro"
                    path={path}
                    aoClicar={() => setOpenMobile(false)}
                  />
                )}
                {veAcessosDa(atual, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={path === `/marca/${atual}/acessos`}
                      className={ITEM}
                    >
                      <Link
                        to="/marca/$marcaId/$tela"
                        params={{ marcaId: atual, tela: "acessos" }}
                        onClick={() => setOpenMobile(false)}
                      >
                        Acessos
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {veRegistrosDa(atual, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={path === `/marca/${atual}/registros`}
                      className={ITEM}
                    >
                      <Link
                        to="/marca/$marcaId/$tela"
                        params={{ marcaId: atual, tela: "registros" }}
                        onClick={() => setOpenMobile(false)}
                      >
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
                {veMeusClientes(VIA, acesso) && (
                  <ItemDaEmpresa
                    marca={VIA}
                    tela="meus-clientes"
                    rotulo="Meus clientes"
                    path={path}
                    aoClicar={() => setOpenMobile(false)}
                  />
                )}
                {veMeusGanhos(VIA, acesso) && (
                  <ItemDaEmpresa
                    marca={VIA}
                    tela="meus-ganhos"
                    rotulo="Meus ganhos"
                    path={path}
                    aoClicar={() => setOpenMobile(false)}
                  />
                )}
                {veDinheiro(VIA, acesso) && (
                  <ItemDaEmpresa
                    marca={VIA}
                    tela="financeiro"
                    rotulo="Financeiro"
                    path={path}
                    aoClicar={() => setOpenMobile(false)}
                  />
                )}
                {veAcessosDa(VIA, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={path === `/marca/${VIA}/acessos`}
                      className={ITEM}
                    >
                      <Link
                        to="/marca/$marcaId/$tela"
                        params={{ marcaId: VIA, tela: "acessos" }}
                        onClick={() => setOpenMobile(false)}
                      >
                        Acessos
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {veRegistrosDa(VIA, acesso) && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={path === `/marca/${VIA}/registros`}
                      className={ITEM}
                    >
                      <Link
                        to="/marca/$marcaId/$tela"
                        params={{ marcaId: VIA, tela: "registros" }}
                        onClick={() => setOpenMobile(false)}
                      >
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
