import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SETORES, type Departamentos, type NivelDeAcesso, type Setor } from "@/lib/acesso";
import { ROTULO_SETOR, rotulo } from "@/lib/rotulos";

export const ROTULO_NIVEL_ACESSO: Record<NivelDeAcesso, string> = {
  ver: "só ver",
  mexer: "ver e mexer",
};

export function resumoDepartamentos(d: Departamentos | null | undefined): string[] {
  if (!d) return [];
  const setores = SETORES.flatMap((s) => {
    const nivel = d[s];
    return nivel ? [`${rotulo(ROTULO_SETOR, s)} (${ROTULO_NIVEL_ACESSO[nivel]})`] : [];
  });
  return d.acessos ? [...setores, "pode liberar acessos"] : setores;
}

/**
 * Escolhe o nível de acesso por departamento (Sem acesso / Só ver / Ver e mexer).
 * Grava só os departamentos com acesso; objeto vazio se nenhum.
 */
export function SeletorDepartamentos({
  valor,
  aoMudar,
  obrigatorio,
  prefixo,
  semFinanceiro,
  comPoder,
}: {
  valor: Departamentos;
  aoMudar: (proximo: Departamentos) => void;
  /** Departamento que não pode ficar em "Sem acesso". */
  obrigatorio?: Setor | undefined;
  prefixo: string;
  /** Quem não é da direção não libera o financeiro. */
  semFinanceiro?: boolean;
  /** Mostra a marca "Pode liberar acessos", que só a direção dá. */
  comPoder?: boolean;
}) {
  return (
    <div className="grid gap-3">
      {SETORES.filter((s) => !semFinanceiro || s !== "financeiro").map((s) => {
        const nome = rotulo(ROTULO_SETOR, s);
        const atual = valor[s] ?? "nenhum";
        const trava = obrigatorio === s;
        const tituloId = `${prefixo}-${s}-rotulo`;
        const opcoes: { v: "nenhum" | NivelDeAcesso; l: string; desativada?: boolean }[] = [
          { v: "nenhum", l: "Sem acesso", desativada: trava },
          { v: "ver", l: "Só ver" },
          { v: "mexer", l: "Ver e mexer" },
        ];
        return (
          <div
            key={s}
            className="grid gap-2 border-b pb-3 last:border-b-0 last:pb-0 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-center"
          >
            <span id={tituloId} className="text-sm font-medium">
              {nome}
            </span>
            <RadioGroup
              aria-labelledby={tituloId}
              value={atual}
              onValueChange={(v) => {
                if (v === "nenhum" && trava) return;
                const proximo = { ...valor };
                if (v === "nenhum") delete proximo[s];
                else proximo[s] = v as NivelDeAcesso;
                aoMudar(proximo);
              }}
              className="flex flex-wrap gap-x-4 gap-y-2"
            >
              {opcoes.map((o) => {
                const id = `${prefixo}-${s}-${o.v}`;
                return (
                  <label
                    key={o.v}
                    htmlFor={id}
                    className={`flex items-center gap-1.5 text-sm ${o.desativada ? "cursor-not-allowed text-muted-foreground opacity-60" : "cursor-pointer"}`}
                  >
                    <RadioGroupItem id={id} value={o.v} disabled={Boolean(o.desativada)} />
                    <span>{o.l}</span>
                  </label>
                );
              })}
            </RadioGroup>
          </div>
        );
      })}
      {comPoder && (
        <label
          htmlFor={`${prefixo}-acessos`}
          className="flex cursor-pointer items-start gap-2 text-sm"
        >
          <Checkbox
            id={`${prefixo}-acessos`}
            checked={valor.acessos === "mexer"}
            onCheckedChange={(v) => {
              const { acessos: _, ...resto } = valor;
              aoMudar(v === true ? { ...resto, acessos: "mexer" } : resto);
            }}
          />
          <span>
            <span className="font-medium">Pode liberar acessos</span>
            <span className="block text-xs text-muted-foreground">
              Cadastra pessoas e dá permissões nesta empresa, menos financeiro e direção.
            </span>
          </span>
        </label>
      )}
    </div>
  );
}
