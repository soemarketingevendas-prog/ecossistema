import { useQuery } from "@tanstack/react-query";
import { Link, Navigate } from "@tanstack/react-router";

import { Cabecalho, Carregando, Cartao, Falha, SemPermissao, Vazio } from "@/components/base";
import { supabase } from "@/integrations/supabase/client";
import { CARGOS_EM_PREPARACAO, useAcesso } from "@/lib/acesso";
import { dataSP, instanteSP, somarDias } from "@/lib/formato";
import { VIA } from "@/lib/rotulos";
import { fmtReais } from "@/lib/semana";
import { grupoDaAula } from "@/modulos/aulas/regras/aulas";
import { useEtapas, useNegocios } from "@/modulos/crm/dados/negocios";
import { telasDaVia } from "@/modulos/crm/regras/menu";

export function Painel() {
  const acesso = useAcesso();
  const { empresas, pode, perfis } = acesso;
  if (!empresas.some((e) => e.id === VIA)) {
    const primeira = empresas[0];
    if (!primeira) return <SemPermissao />;
    return <Navigate to="/marca/$marcaId" params={{ marcaId: primeira.id }} replace />;
  }
  if (pode(VIA, "admin", "comercial", "suporte", "financeiro")) return <DaEquipe />;
  if (perfis(VIA).some((p) => p === "instrutor" || p === "aluno")) {
    return <Navigate to="/minhas-aulas" replace />;
  }
  const primeiraDaVia = telasDaVia(acesso)[0];
  if (primeiraDaVia) {
    return (
      <Navigate
        to="/marca/$marcaId/$tela"
        params={{ marcaId: VIA, tela: primeiraDaVia.tela }}
        replace
      />
    );
  }
  if (perfis(VIA).some((p) => CARGOS_EM_PREPARACAO.includes(p))) {
    return (
      <div>
        <Cabecalho titulo="Via Direta" />
        <Vazio>Seu acesso está liberado. As telas do seu cargo ainda estão em preparação.</Vazio>
      </div>
    );
  }
  return <SemPermissao />;
}

async function contar(
  q: PromiseLike<{ count: number | null; error: { message: string } | null }>,
): Promise<number> {
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

function DaEquipe() {
  const { pode } = useAcesso();
  const dinheiro = pode(VIA, "admin", "financeiro");
  const vende = pode(VIA, "admin", "comercial", "suporte");
  const negocios = useNegocios();
  const etapas = useEtapas();
  const q = useQuery({
    queryKey: ["painel", dinheiro],
    queryFn: async () => {
      const [aulas, aguardando, pendentes, aprovados, repasses] = await Promise.all([
        supabase
          .from("aulas")
          .select("status,inicio,fim")
          .in("status", ["agendada", "confirmada", "aguardando_validacao", "divergente"])
          .order("inicio")
          .limit(1000),
        contar(
          supabase
            .from("pacotes")
            .select("id", { count: "exact", head: true })
            .eq("empresa_id", VIA)
            .eq("status", "aguardando"),
        ),
        supabase.rpc("instrutores_com_pendencia"),
        contar(
          supabase
            .from("instrutores")
            .select("id", { count: "exact", head: true })
            .eq("empresa_id", VIA)
            .in("etapa", ["aprovado", "ativo"]),
        ),
        dinheiro
          ? supabase.from("repasses").select("valor").eq("empresa_id", VIA).neq("status", "pago")
          : null,
      ]);
      if (aulas.error) throw aulas.error;
      if (pendentes.error) throw pendentes.error;
      if (repasses?.error) throw repasses.error;
      return {
        resolver: aulas.data.filter((a) => grupoDaAula(a) === "resolver").length,
        aguardando,
        pendentes: pendentes.data.length,
        aprovados,
        repasse: repasses ? repasses.data.reduce((t, r) => t + r.valor, 0) : null,
      };
    },
  });
  if (q.isPending || negocios.isPending || etapas.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  if (negocios.isError) return <Falha erro={negocios.error} />;
  if (etapas.isError) return <Falha erro={etapas.error} />;

  const agora = Date.now();
  const amanha = instanteSP(somarDias(dataSP(new Date()), 1), "00:00").getTime();
  const contatos = negocios.data
    .filter((n) => n.situacao === "aberto" && n.proximo_contato)
    .map((n) => new Date(n.proximo_contato ?? 0).getTime());
  const atrasados = contatos.filter((t) => t < agora).length;
  const hoje = contatos.filter((t) => t >= agora && t < amanha).length;

  return (
    <div>
      <Cabecalho titulo="Painel da central" descricao="Primeiro o que precisa de alguém hoje." />
      <div className="grid gap-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {vende && (
            <>
              <Numero para="/funil" titulo="Contatos atrasados" valor={atrasados} alerta />
              <Numero para="/funil" titulo="Contatos ainda para hoje" valor={hoje} />
            </>
          )}
          <Numero para="/aulas" titulo="Aulas para resolver" valor={q.data.resolver} alerta />
          <Numero para="/vendas" titulo="Vendas aguardando pagamento" valor={q.data.aguardando} />
          {q.data.repasse !== null && (
            <Numero
              para="/repasses"
              titulo="Repasses fechados a pagar"
              valor={fmtReais(q.data.repasse)}
            />
          )}
          <Numero para="/instrutores" titulo="Instrutores com pendência" valor={q.data.pendentes} />
          <Numero para="/instrutores" titulo="Instrutores aprovados" valor={q.data.aprovados} />
        </div>
        <section>
          <h2 className="mb-3 text-base font-semibold">Alunos por etapa</h2>
          {negocios.data.length === 0 ? (
            <Vazio>Ainda não há alunos no funil. Cadastre o primeiro em Funil comercial.</Vazio>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {etapas.data.map((e) => (
                <Cartao key={e.id}>
                  <p className="text-2xl font-semibold">
                    {negocios.data.filter((n) => n.etapa_id === e.id).length}
                  </p>
                  <p className="text-sm text-muted-foreground">{e.nome}</p>
                </Cartao>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Numero({
  para,
  titulo,
  valor,
  alerta = false,
}: {
  para: "/funil" | "/aulas" | "/vendas" | "/repasses" | "/instrutores";
  titulo: string;
  valor: number | string;
  alerta?: boolean;
}) {
  return (
    <Link to={para} className="rounded-lg border bg-card p-4 hover:border-ring">
      <p className="text-sm text-muted-foreground">{titulo}</p>
      <p
        className={`mt-1 text-3xl font-semibold ${alerta && valor !== 0 ? "text-destructive" : ""}`}
      >
        {valor}
      </p>
    </Link>
  );
}
