import { Navigate } from "@tanstack/react-router";

import { Logo } from "@/components/logo";
import { useAcesso } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";
import { corDaMarca, porOrdemDoGrupo } from "@/modulos/base/regras/capa";
import { Entrar } from "@/modulos/base/telas/capa";

const TEXTOS: Record<string, { selo: string; texto: string }> = {
  [VIA]: {
    selo: "Fase 1 · prioridade",
    texto: "Venda de aulas de direção e gestão de instrutores e autoescolas",
  },
  soe: {
    selo: "A mais completa",
    texto: "Gestão e marketing para autoescolas: CRM, clientes, ciclos e tráfego",
  },
  "soe-sales": { selo: "Qualquer nicho", texto: "Tecnologia e CRM de vendas" },
  "studio-ufo": {
    selo: "Social media",
    texto: "Calendário de publicações dos clientes e painel de tráfego",
  },
  viagemads: {
    selo: "Agências de viagem",
    texto: "CRM, gestão de clientes e painel de tráfego",
  },
};

const PILARES = [
  {
    titulo: "Núcleo compartilhado",
    texto: "CRM, WhatsApp, follow-up, agenda, relatórios, usuários e permissões.",
  },
  {
    titulo: "Revenda de CRM nas cinco",
    texto: "Cada empresa com cores, domínio, clientes e crescimento próprios.",
  },
  {
    titulo: "Presença Digital",
    texto: "Conteúdo das cinco marcas e, à parte, o do próprio Matias.",
  },
];

/** Página inicial do grupo. Quem não é super vai direto para a empresa dele. */
export function Inicio() {
  const { souSuper, empresas } = useAcesso();
  if (!souSuper) return <Navigate to="/painel" replace />;
  const grupo = empresas.filter((e) => e.tipo === "propria").sort(porOrdemDoGrupo);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-col gap-5 rounded-2xl bg-sidebar p-6 text-sidebar-accent-foreground sm:flex-row sm:items-center sm:justify-between md:px-10 md:py-9">
        <div>
          <p className="text-sm">À frente de todo o funil</p>
          <p className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Adavilson Matias</p>
          <p className="mt-1 text-sm">Um só sistema, um só CRM, cinco empresas</p>
        </div>
        <h1 className="order-first text-xl font-bold uppercase tracking-[0.18em] sm:order-none md:text-2xl">
          Ecossistema
        </h1>
      </header>

      {/* As linhas do organograma só cabem quando as cinco ficam lado a lado. */}
      <div aria-hidden className="mx-auto hidden h-5 w-0.5 bg-slate-300 xl:block" />
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:mt-0 xl:grid-cols-5">
        {grupo.map((e) => {
          const t = TEXTOS[e.id];
          return (
            <li key={e.id} className="group relative last:sm:max-xl:odd:col-span-2 xl:pt-5">
              <span
                aria-hidden
                className="absolute top-0 -right-3 left-0 hidden h-0.5 bg-slate-300 group-first:left-1/2 group-last:right-1/2 xl:block"
              />
              <span
                aria-hidden
                className="absolute top-0 left-1/2 hidden h-5 w-0.5 -translate-x-1/2 bg-slate-300 xl:block"
              />
              <Entrar
                id={e.id}
                aria-label={`Entrar em ${e.nome}`}
                className="flex h-full flex-col items-start gap-3 rounded-xl border border-t-4 bg-card p-3 text-sm transition-shadow hover:shadow-md xl:min-h-56"
                style={{ borderTopColor: corDaMarca(e.marca) }}
              >
                <Logo id={e.id} nome={e.nome} grande />
                {t && (
                  <>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-900">
                      {t.selo}
                    </span>
                    <span className="leading-relaxed">{t.texto}</span>
                  </>
                )}
              </Entrar>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {PILARES.map((p) => (
          <section key={p.titulo} className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">{p.titulo}</h2>
            <p className="mt-1 text-sm leading-relaxed">{p.texto}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
