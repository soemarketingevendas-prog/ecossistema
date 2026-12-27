import { Switch } from "@/components/ui/switch";
import type { Modulo } from "@/modulos/base/regras/crms";

/** Módulo que não está pronto aparece, mas não liga. O de aulas é só da Via Direta. */
export function ListaDeModulos({
  modulos,
  ligados,
  marca,
  mudar,
  disabled = false,
}: {
  modulos: Modulo[];
  ligados: string[];
  marca: string;
  mudar: (id: string, ligar: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <ul className="divide-y rounded-lg border">
      {modulos
        .filter((m) => m.id !== "aulas" || marca === "via-direta")
        .map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="min-w-0">
              <span className="block font-medium">{m.nome}</span>
              <span className="block text-xs text-muted-foreground">
                {m.pronto ? m.descricao : "Em construção"}
              </span>
            </span>
            <Switch
              aria-label={m.nome}
              checked={ligados.includes(m.id)}
              disabled={disabled || (!m.pronto && !ligados.includes(m.id))}
              onCheckedChange={(v) => mudar(m.id, v)}
            />
          </li>
        ))}
    </ul>
  );
}
