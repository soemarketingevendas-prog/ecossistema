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

/** Página inicial do grupo. Quem não é super vai direto para a empresa dele. */
export function Inicio() {
  const { souSuper, empresas } = useAcesso();
  if (!souSuper) return <Navigate to="/painel" replace />;
  const grupo = empresas.filter((e) => e.tipo === "propria").sort(porOrdemDoGrupo);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="rounded-2xl bg-sidebar px-6 py-9 text-center text-sidebar-accent-foreground md:py-12">
        <h1 className="text-2xl font-bold uppercase tracking-[0.18em] md:text-4xl">Ecossistema</h1>
      </header>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {grupo.map((e) => {
          const t = TEXTOS[e.id];
          return (
            <li key={e.id} className="last:sm:max-xl:odd:col-span-2">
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
    </div>
  );
}
