import type { ReactNode } from "react";

import { Cartao } from "@/components/base";
import { Badge } from "@/components/ui/badge";
import type { Database } from "@/integrations/supabase/types";
import { fmtDataHora, iniciais } from "@/lib/formato";
import { ROTULO_CAMBIO, rotulo } from "@/lib/rotulos";

export type InstrutorAchado =
  Database["public"]["Functions"]["buscar_instrutores"]["Returns"][number];

export function CartaoInstrutor({ i, children }: { i: InstrutorAchado; children?: ReactNode }) {
  return (
    <Cartao>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        {i.foto_url ? (
          <img src={i.foto_url} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold">
            {iniciais(i.nome)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate font-semibold">{i.nome}</p>
          <p className="truncate text-xs text-muted-foreground">
            {i.bairros.join(", ") || i.cidade}
            {i.no_bairro ? " (mesmo bairro)" : ""}
          </p>
          {/* buscar_instrutores() só devolve quem está aprovado e sem pendência. */}
          <Badge variant="secondary" className="mt-1">
            Credenciado
          </Badge>
        </div>
      </div>
      <p className="mt-3 text-sm">
        <span className="font-semibold">
          {i.nota === null ? "Sem avaliação" : `Nota ${String(i.nota).replace(".", ",")}`}
        </span>
        , categoria {i.categorias.join(" e ")}
      </p>
      <Veiculos lista={i.veiculos} />
      <p className="mt-2 text-sm">
        Próximo livre:{" "}
        <span className="font-medium">
          {i.proximo_livre ? fmtDataHora(i.proximo_livre) : "sem horário nas próximas semanas"}
        </span>
      </p>
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </Cartao>
  );
}

function Veiculos({ lista }: { lista: unknown }) {
  if (!Array.isArray(lista) || lista.length === 0) {
    return <p className="mt-1 text-xs text-muted-foreground">Sem veículo cadastrado.</p>;
  }
  return (
    <ul className="mt-1 text-xs text-muted-foreground">
      {lista.map((v: Record<string, unknown>, n) => (
        <li key={n}>
          {[
            `${String(v["modelo"] ?? "")} ${String(v["ano"] ?? "")}`.trim(),
            v["tipo"] === "moto"
              ? "moto"
              : rotulo(ROTULO_CAMBIO, String(v["cambio"] ?? "")).toLowerCase(),
            v["duplo_comando"] === true ? "duplo comando" : "",
          ]
            .filter((x) => x && x !== "—")
            .join(", ")}
        </li>
      ))}
    </ul>
  );
}
