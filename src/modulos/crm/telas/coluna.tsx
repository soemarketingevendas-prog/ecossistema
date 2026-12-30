import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { ETAPAS, GANHO, PERDIDO, SEM_COR } from "@/marcas/paleta";

export function corDaColuna(tipo: string, i: number): string {
  if (tipo === "ganho") return GANHO;
  if (tipo === "perdido") return PERDIDO;
  return ETAPAS[i % ETAPAS.length] ?? SEM_COR;
}

export function Coluna({
  titulo,
  total,
  cor = SEM_COR,
  detalhe,
  etapa,
  alvo = false,
  apagada = false,
  vazio,
  children,
}: {
  titulo: string;
  total: number;
  cor?: string;
  detalhe?: string;
  etapa?: string;
  alvo?: boolean;
  apagada?: boolean;
  vazio?: string;
  children?: ReactNode;
}) {
  return (
    <section
      data-etapa={etapa}
      aria-label={titulo}
      className={cn(
        "min-h-72 min-w-64 flex-1 rounded-lg border border-t-4 p-2",
        apagada ? "bg-muted/50 opacity-50" : alvo ? "bg-accent" : "bg-muted/50",
      )}
      style={{ borderTopColor: cor }}
    >
      <h2
        className={cn(
          "flex min-w-0 items-center justify-between gap-2 px-1 text-sm font-semibold",
          !detalhe && "pb-2",
        )}
      >
        <span className="min-w-0 truncate">{titulo}</span>
        <span className="shrink-0 tabular-nums">{total}</span>
      </h2>
      {detalhe && (
        <p className="truncate px-1 pb-2 text-xs text-muted-foreground tabular-nums">{detalhe}</p>
      )}
      <div className="grid grid-cols-1 gap-2">
        {total === 0 && vazio ? (
          <p className="px-1 pb-1 text-xs text-muted-foreground">{vazio}</p>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
