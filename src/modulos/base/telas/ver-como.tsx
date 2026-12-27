import { Escolha } from "@/components/base";
import { GRUPOS_DE_CARGO } from "@/lib/acesso";
import { ROTULO_PERFIL, rotulo } from "@/lib/rotulos";
import { mudarNivel, useVerComo } from "@/modulos/base/dados/ver-como";

/** Faixa do site de teste para navegar pela hierarquia. Não aparece para os outros logins. */
export function VerComo() {
  const niveis = useVerComo().data;
  if (!niveis?.length) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-accent px-4 py-2 text-sm text-accent-foreground">
      <span>Ambiente de teste. Ver como:</span>
      <div className="w-full max-w-md text-foreground">
        <Escolha
          rotulo="Ver como"
          value={niveis.find((n) => n.atual)?.email ?? ""}
          onChange={(email) => void mudarNivel(email)}
          opcoes={GRUPOS_DE_CARGO.flatMap((g) =>
            g.perfis.flatMap((p) =>
              niveis
                .filter((n) => n.perfil === p)
                .map((n) => ({
                  v: n.email,
                  l: `${rotulo(ROTULO_PERFIL, p)} (${n.empresas})`,
                  grupo: g.nome,
                })),
            ),
          )}
        />
      </div>
    </div>
  );
}
