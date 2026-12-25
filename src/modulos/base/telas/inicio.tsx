import { Navigate } from "@tanstack/react-router";

import { Logo } from "@/components/logo";
import { useAcesso } from "@/lib/acesso";
import { MARCAS } from "@/marcas";
import { porOrdemDoGrupo } from "@/modulos/base/regras/capa";
import { Entrar } from "@/modulos/base/telas/capa";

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
          const t = MARCAS[e.id];
          return (
            <li key={e.id} className="last:sm:max-xl:odd:col-span-2">
              <Entrar
                id={e.id}
                aria-label={`Entrar em ${e.nome}`}
                data-marca={e.id}
                className="flex h-full flex-col items-start gap-3 rounded-xl border border-t-4 border-t-primary bg-card text-foreground p-3 text-sm transition-shadow hover:shadow-md xl:min-h-56"
              >
                <Logo id={e.id} nome={e.nome} tamanho="grande" />
                {t && (
                  <>
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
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
