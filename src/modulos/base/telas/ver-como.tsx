import { Escolha } from "@/components/base";
import { GRUPOS_DE_CARGO } from "@/lib/acesso";
import { ROTULO_PERFIL, rotulo } from "@/lib/rotulos";
import { mudarNivel, useVerComo, type Nivel } from "@/modulos/base/dados/ver-como";

const opcao = (n: Nivel, grupo: string) => {
  const cargo = `${rotulo(ROTULO_PERFIL, n.perfil)} (${n.empresas})`;
  return { v: n.email, l: n.nome ? `${n.nome}: ${cargo}` : cargo, grupo };
};

/** Caixa do site de teste para navegar pela hierarquia. Não aparece para os outros logins. */
export function VerComo() {
  const niveis = useVerComo().data;
  if (!niveis?.length) return null;
  return (
    <div className="flex w-72 max-w-full min-w-0 flex-col gap-1 rounded-md bg-accent px-2.5 py-1.5 text-accent-foreground">
      <span className="text-xs leading-none font-medium">Ver como (só no teste)</span>
      <div className="text-foreground">
        <Escolha
          rotulo="Ver como"
          value={niveis.find((n) => n.atual)?.email ?? ""}
          onChange={(email) => void mudarNivel(email)}
          opcoes={[
            ...GRUPOS_DE_CARGO.flatMap((g) =>
              g.perfis.flatMap((p) =>
                niveis.filter((n) => !n.cliente && n.perfil === p).map((n) => opcao(n, g.nome)),
              ),
            ),
            ...niveis.filter((n) => n.cliente).map((n) => opcao(n, "Cliente que comprou o CRM")),
          ]}
          className="h-8"
        />
      </div>
    </div>
  );
}
