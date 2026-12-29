import { Progress } from "@/components/ui/progress";
import { RECURSOS, consumoEmTexto } from "@/modulos/base/regras/crms";
import { useConsumoDa } from "@/modulos/crm/dados/automacoes";

/** O que a empresa já usou do plano no mês. Só aparece para quem o banco deixa ver; sem preço. */
export function ConsumoDoMes({ empresa }: { empresa: string }) {
  const q = useConsumoDa(empresa);
  if (!q.data) return null;
  return (
    <section aria-label="Consumo do mês" className="mt-8">
      <h2 className="mb-1 text-lg font-semibold">Consumo do mês</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        O que a empresa já usou do plano neste mês. Quando um limite acaba, as pessoas continuam
        respondendo normalmente. As boas-vindas automáticas e o agente de IA param e voltam sozinhos
        no mês seguinte.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {RECURSOS.map((r) => {
          const c = q.data.find((x) => x.recurso === r.id);
          if (!c) return null;
          const acabou = c.limite != null && c.usado >= c.limite;
          return (
            <li key={r.id} className="grid gap-2 rounded-lg border p-3 text-sm">
              <span className="font-medium">{r.nome}</span>
              <span className="text-muted-foreground">{consumoEmTexto(c.usado, c.limite)}</span>
              {c.limite != null && c.limite > 0 && (
                <Progress
                  aria-label={`${r.nome}: parte usada do limite`}
                  value={Math.min(100, (c.usado / c.limite) * 100)}
                />
              )}
              {acabou && <span className="text-destructive">O limite deste mês acabou.</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
