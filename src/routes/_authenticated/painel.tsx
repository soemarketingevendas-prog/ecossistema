import { useQuery } from "@tanstack/react-query";
import { Navigate, createFileRoute } from "@tanstack/react-router";

import { Cabecalho, Carregando, Cartao, Falha, SemPermissao, Vazio } from "@/components/base";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { dataSP, instanteSP, somarDias } from "@/lib/formato";
import { ETAPAS_LEAD, ROTULO_ETAPA_LEAD, VIA, rotulo } from "@/lib/rotulos";

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({ meta: [{ title: "Painel da central — Via Direta" }] }),
  component: Painel,
});

function Painel() {
  const { marcas, pode } = useAcesso();
  if (!marcas.some((m) => m.id === VIA)) {
    const primeira = marcas[0];
    if (!primeira) return <SemPermissao />;
    return <Navigate to="/marca/$marcaId" params={{ marcaId: primeira.id }} replace />;
  }
  if (!pode(VIA, "admin", "comercial", "suporte", "financeiro")) {
    return (
      <div>
        <Cabecalho titulo="Via Direta" />
        <Vazio>Sua área está em preparação.</Vazio>
      </div>
    );
  }
  return <PainelEquipe />;
}

async function contar(
  q: PromiseLike<{ count: number | null; error: { message: string } | null }>,
): Promise<number> {
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

function PainelEquipe() {
  const q = useQuery({
    queryKey: ["painel"],
    queryFn: async () => {
      const hoje = dataSP(new Date());
      const ini = instanteSP(hoje, "00:00").toISOString();
      const fim = instanteSP(somarDias(hoje, 1), "00:00").toISOString();
      const leads = () =>
        supabase.from("leads").select("id", { count: "exact", head: true }).eq("marca_id", VIA);
      const [etapas, aprovados, contatos, lista] = await Promise.all([
        Promise.all(ETAPAS_LEAD.map(async (e) => [e, await contar(leads().eq("etapa", e))] as const)),
        contar(
          supabase
            .from("instrutores")
            .select("id", { count: "exact", head: true })
            .eq("marca_id", VIA)
            .in("etapa", ["aprovado", "ativo"]),
        ),
        contar(
          leads().neq("etapa", "perdido").gte("proximo_contato", ini).lt("proximo_contato", fim),
        ),
        supabase.from("instrutores").select("id").eq("marca_id", VIA).neq("etapa", "inativo"),
      ]);
      if (lista.error) throw lista.error;
      const pend = await Promise.all(
        lista.data.map(async (i) => {
          const r = await supabase.rpc("pendencias_instrutor", { p: i.id });
          if (r.error) throw r.error;
          return (r.data ?? []).length > 0;
        }),
      );
      return { etapas, aprovados, contatos, pendentes: pend.filter(Boolean).length };
    },
  });

  return (
    <div>
      <Cabecalho titulo="Painel da central" descricao="Números de hoje da Via Direta." />
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <div className="grid gap-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <Numero titulo="Instrutores aprovados" valor={q.data.aprovados} vazio="Nenhum instrutor aprovado ainda." />
            <Numero titulo="Instrutores com pendência" valor={q.data.pendentes} vazio="Nenhuma pendência." />
            <Numero titulo="Contatos para hoje" valor={q.data.contatos} vazio="Nenhum contato marcado para hoje." />
          </div>
          <section>
            <h2 className="mb-3 text-base font-semibold">Alunos por etapa</h2>
            {q.data.etapas.every(([, n]) => n === 0) ? (
              <Vazio>Ainda não há alunos no funil. Cadastre o primeiro em Funil comercial.</Vazio>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {q.data.etapas.map(([e, n]) => (
                  <Cartao key={e}>
                    <p className="text-2xl font-semibold">{n}</p>
                    <p className="text-sm text-muted-foreground">{rotulo(ROTULO_ETAPA_LEAD, e)}</p>
                  </Cartao>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Numero({ titulo, valor, vazio }: { titulo: string; valor: number; vazio: string }) {
  return (
    <Cartao>
      <p className="text-sm text-muted-foreground">{titulo}</p>
      <p className="mt-1 text-3xl font-semibold">{valor}</p>
      {valor === 0 && <p className="mt-1 text-xs text-muted-foreground">{vazio}</p>}
    </Cartao>
  );
}
