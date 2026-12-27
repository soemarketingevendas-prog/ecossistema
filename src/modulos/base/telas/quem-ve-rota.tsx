import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Carregando, Cartao, Falha } from "@/components/base";
import { Checkbox } from "@/components/ui/checkbox";
import { executar } from "@/lib/executar";
import { banco } from "@/modulos/crm/dados/empresa";

/** Só para o Diretor do grupo e o Implantador. `equipe`: e-mails de quem trabalha nas empresas do grupo. */
export function QuemVeRota({ equipe }: { equipe: string[] }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["rota-pessoas"],
    queryFn: async () => {
      const { data, error } = await banco.from("rota_pessoas").select("email");
      if (error) throw error;
      return data.map((l) => l["email"] as string);
    },
  });

  async function mudar(email: string, liberar: boolean) {
    const tabela = banco.from("rota_pessoas");
    const ok = await executar(
      () =>
        liberar
          ? tabela.insert({ email }).select("email")
          : tabela.delete().eq("email", email).select("email"),
      liberar ? "Agora esta pessoa enxerga a ROTA." : "Esta pessoa não enxerga mais a ROTA.",
    );
    if (ok) await qc.invalidateQueries({ queryKey: ["rota-pessoas"] });
  }

  return (
    <Cartao className="mb-6">
      <h2 className="text-base font-semibold">Quem enxerga a ROTA</h2>
      <p className="mt-1 mb-3 text-sm text-muted-foreground">
        O Diretor do grupo e o Implantador enxergam sempre. Quem não estiver marcado entra direto na
        própria empresa e não vê que existe a ROTA. Marcar não abre outras empresas: isso continua
        em Liberar acesso.
      </p>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : equipe.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ninguém da equipe foi cadastrado ainda.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {equipe.map((email) => (
            <li key={email}>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={q.data.includes(email)}
                  onCheckedChange={(v) => void mudar(email, v === true)}
                />
                <span className="min-w-0 break-words">{email}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}
