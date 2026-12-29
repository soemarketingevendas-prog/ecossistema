import { useNavigate, useRouterState } from "@tanstack/react-router";

import { Escolha } from "@/components/base";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { useAcesso } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";
import { usaInicio } from "@/modulos/base/regras/inicio";
import { GRUPO, empresaDoCaminho, opcoesDeTroca } from "@/modulos/base/regras/navegacao";
import { VerComo } from "@/modulos/base/telas/ver-como";

export function BarraSuperior() {
  const acesso = useAcesso();
  const { empresas } = acesso;
  const { state, isMobile, setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const atual = empresaDoCaminho(path);
  const empresaAtual = empresas.find((e) => e.id === atual);
  const nome = empresaAtual?.nome ?? (acesso.rota ? "ROTA" : "");
  const noGrupo = atual === GRUPO;
  const temInicio = acesso.rota && usaInicio(acesso);
  const mostrarMenu = isMobile || state === "collapsed";

  const troca = opcoesDeTroca(atual, empresas);
  // Clientes só aparecem dentro da empresa dona deles, num grupo à parte.
  const dona = troca.grupo.find((e) => e.id === empresaAtual?.marca)?.nome;
  const opcoesTroca = [
    ...troca.grupo.map((e) => ({ v: e.id, l: e.nome })),
    ...troca.clientes.map((e) => ({
      v: e.id,
      l: e.nome,
      ...(troca.grupo.length > 0 ? { grupo: dona ? `Clientes da ${dona}` : "Clientes" } : {}),
    })),
  ];
  const mostrarSeletor = opcoesTroca.length > (noGrupo ? 0 : 1);
  const opcoes = temInicio
    ? [{ v: GRUPO, l: "ROTA (todas as empresas)" }, ...opcoesTroca]
    : opcoesTroca;

  function trocar(id: string) {
    setOpenMobile(false);
    if (id === GRUPO) void navigate({ to: "/inicio" });
    else if (id === VIA) void navigate({ to: "/painel" });
    else void navigate({ to: "/marca/$marcaId", params: { marcaId: id } });
  }

  return (
    <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-4 py-2">
      <div className="flex min-w-32 max-w-full flex-1 items-center gap-2">
        {mostrarMenu && <SidebarTrigger aria-label="Abrir menu" />}
        <span className="truncate text-sm font-semibold">{nome}</span>
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-2 empty:hidden">
        {mostrarSeletor && (
          <div className="flex w-56 max-w-full min-w-0 flex-col gap-1">
            <span aria-hidden className="text-xs leading-none font-medium text-muted-foreground">
              Empresa
            </span>
            <Escolha
              rotulo={noGrupo ? "Ir para empresa" : "Trocar de empresa"}
              placeholder={noGrupo ? "Ir para empresa" : "Escolha"}
              value={noGrupo ? (temInicio ? GRUPO : "") : atual}
              onChange={trocar}
              opcoes={opcoes}
              className="h-8"
            />
          </div>
        )}
        <VerComo />
      </div>
    </header>
  );
}
