import { useQuery } from "@tanstack/react-query";
import { Outlet, createFileRoute, redirect, useRouterState } from "@tanstack/react-router";
import { useLayoutEffect } from "react";

import { AppSidebar, empresaDoCaminho } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { useSair } from "@/hooks/use-sair";
import { supabase } from "@/integrations/supabase/client";
import { AcessoProvider, montarAcesso, useAcesso } from "@/lib/acesso";
import { PORTA } from "@/lib/chaves";
import { DEMONSTRACAO } from "@/lib/demonstracao";
import { temaDe } from "@/marcas";
import { useVerComo } from "@/modulos/base/dados/ver-como";
import { VerComo } from "@/modulos/base/telas/ver-como";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: PORTA });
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
  const nivel = useVerComo();
  const email = nivel.data?.find((n) => n.atual)?.email ?? (user.email ?? "").toLowerCase();
  const q = useQuery({
    queryKey: ["meu-acesso", email],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("minhas_empresas");
      if (error) throw error;
      return data;
    },
  });

  if (q.isPending || nivel.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Carregando…
      </div>
    );
  }
  if (q.isError) return <Aviso texto="Não foi possível carregar seu acesso. Tente de novo." />;
  if (q.data.length === 0) {
    return (
      <Aviso texto="Seu acesso ainda não foi liberado ou já terminou. Fale com o diretor da empresa." />
    );
  }

  return (
    <AcessoProvider value={montarAcesso(email, q.data)}>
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
  const { empresas } = useAcesso();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const empresa = empresaDoCaminho(path);
  const nome = empresas.find((e) => e.id === empresa)?.nome ?? "ROTA";
  // No <html>, e não numa div: janelas e avisos abrem fora da área do conteúdo.
  useLayoutEffect(() => {
    document.documentElement.dataset["marca"] = temaDe(empresa);
    return () => {
      delete document.documentElement.dataset["marca"];
    };
  }, [empresa]);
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
