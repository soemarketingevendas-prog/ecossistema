import { useState, type FormEvent } from "react";

import { Campo, Carregando, Falha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { banco, useGravar, useLimiteDa, useQuadroDa } from "@/modulos/crm/dados/empresa";
import { LIMITE_PADRAO, NUMEROS_DO_QUADRO, totalDoQuadro } from "@/modulos/crm/regras/conversas";

/** Para a direção e o gestor comercial: o limite de espera e os números do atendimento. Sem nome de cliente. */
export function SupervisaoJanela({ empresa, fechar }: { empresa: string; fechar: () => void }) {
  const gravar = useGravar(empresa);
  const limite = useLimiteDa(empresa);
  const q = useQuadroDa(empresa);
  const atual = limite.data?.[0]?.espera_min ?? LIMITE_PADRAO;
  const [novo, setNovo] = useState<string | null>(null);
  const valor = novo ?? String(atual);
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const deu = await gravar(
      async () =>
        await banco
          .from("conversas_limites")
          .upsert({ empresa_id: empresa, espera_min: Number(valor) }, { onConflict: "empresa_id" }),
      "Limite salvo.",
    );
    if (deu) setNovo(null);
  };
  return (
    <Janela
      titulo="Supervisão"
      descricao="Quantas conversas esperam resposta agora e como está cada atendente. Aqui só aparecem números."
      larga
      fechar={fechar}
    >
      <form onSubmit={salvar} className="flex flex-wrap items-end gap-2">
        <Campo rotulo="Limite de espera, em minutos">
          <Input
            aria-label="Limite de espera, em minutos"
            type="number"
            min={1}
            max={1440}
            required
            className="w-32"
            value={valor}
            onChange={(e) => setNovo(e.target.value)}
          />
        </Campo>
        <Button type="submit" disabled={novo === null || Number(valor) === atual}>
          Salvar
        </Button>
        <p className="w-full text-xs text-muted-foreground">
          Passado esse tempo sem resposta, a conversa fica destacada no Inbox.
        </p>
      </form>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {NUMEROS_DO_QUADRO.map((n) => (
              <div key={n.v} className="rounded-md border p-2">
                <dt className="text-xs text-muted-foreground">{n.l}</dt>
                <dd className="text-xl font-semibold tabular-nums">{totalDoQuadro(q.data, n.v)}</dd>
              </div>
            ))}
          </dl>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Números por atendente</caption>
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-1.5 pr-2 font-medium">
                    Atendente
                  </th>
                  {NUMEROS_DO_QUADRO.map((n) => (
                    <th key={n.v} scope="col" className="px-2 py-1.5 text-right font-medium">
                      {n.l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {q.data.map((l) => (
                  <tr key={l.atendente ?? ""}>
                    <th scope="row" className="py-1.5 pr-2 text-left font-normal break-all">
                      {l.atendente ?? "Sem atendente"}
                    </th>
                    {NUMEROS_DO_QUADRO.map((n) => (
                      <td key={n.v} className="px-2 py-1.5 text-right tabular-nums">
                        {l[n.v]}
                      </td>
                    ))}
                  </tr>
                ))}
                {q.data.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-2 text-muted-foreground">
                      Nenhuma conversa aberta nem encerrada hoje.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Janela>
  );
}
