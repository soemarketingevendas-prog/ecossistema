import { Outlet, createFileRoute, redirect, useRouterState } from "@tanstack/react-router";
import { useLayoutEffect } from "react";

import { AppSidebar, GRUPO, empresaDoCaminho } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { useSair } from "@/hooks/use-sair";
import { supabase } from "@/integrations/supabase/client";
import { AcessoProvider, useAcesso } from "@/lib/acesso";
import { portaDeSaida } from "@/lib/chaves";
import { DEMONSTRACAO } from "@/lib/demonstracao";
import { temaDe } from "@/marcas";
import { useMeuAcesso } from "@/modulos/base/dados/meu-acesso";
import { casaDe, coresDe } from "@/modulos/base/regras/navegacao";
import { IrPara } from "@/modulos/base/telas/inicio";
import { VerComo } from "@/modulos/base/telas/ver-como";
import { AvisoDeLead } from "@/modulos/crm/telas/aviso-de-lead";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: portaDeSaida() });
    return { user: data.user };
  },
  component: Layout,
});

function Aviso({ texto }: { texto: string }) {
  const sair = useSair();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-lg border bg-card p-6 text-center">
        <p className="text-sm">{texto}</p>
        <Button variant="outline" className="mt-5" onClick={() => void sair()}>
          Sair
        </Button>
      </div>
    </div>
  );
}

function Layout() {
  const { user } = Route.useRouteContext();
  const { carregando, erro, acesso } = useMeuAcesso((user.email ?? "").toLowerCase());
  const path = useRouterState({ select: (s) => s.location.pathname });

  if (carregando) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Carregando…
      </div>
    );
  }
  if (erro) return <Aviso texto="Não foi possível carregar seu acesso. Tente de novo." />;
  if (!acesso) {
    return (
      <Aviso texto="Seu acesso ainda não foi liberado ou já terminou. Fale com o diretor da empresa." />
    );
  }
  if (empresaDoCaminho(path) === GRUPO && !acesso.rota) return <IrPara id={casaDe(acesso)} />;

  return (
    <AcessoProvider value={acesso}>
      {/* Na demonstração não há banco para avisar. */}
      {!DEMONSTRACAO && <AvisoDeLead />}
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-background">
          <AppSidebar />
          <Conteudo />
        </div>
      </SidebarProvider>
    </AcessoProvider>
  );
}

function Conteudo() {
  const { state, isMobile } = useSidebar();
  const { empresas, rota } = useAcesso();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const empresa = empresaDoCaminho(path);
  const nome = empresas.find((e) => e.id === empresa)?.nome ?? (rota ? "ROTA" : "");
  const cores = coresDe(empresa, empresas);
  // No <html>, e não numa div: janelas e avisos abrem fora da área do conteúdo.
  useLayoutEffect(() => {
    document.documentElement.dataset["marca"] = temaDe(cores);
    return () => {
      delete document.documentElement.dataset["marca"];
    };
  }, [cores]);
  const mostrarBarra = isMobile || state === "collapsed";
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {mostrarBarra && (
        <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-card px-2">
          <SidebarTrigger aria-label="Abrir menu" />
          <span className="truncate text-sm font-semibold">{nome}</span>
        </header>
      )}
      <VerComo />
      {DEMONSTRACAO && (
        <p className="bg-accent px-4 py-2 text-center text-sm text-accent-foreground">
          Demonstração com dados fictícios. Ao recarregar a página, tudo volta ao começo.
        </p>
      )}
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
