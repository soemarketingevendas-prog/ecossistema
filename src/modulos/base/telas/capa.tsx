import { useQuery } from "@tanstack/react-query";
import { Link, Navigate } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";

import logoSoeSales from "@/assets/marcas/soe-sales.webp";
import logoSoe from "@/assets/marcas/soe.webp";
import logoUfo from "@/assets/marcas/studio-ufo.webp";
import logoVia from "@/assets/marcas/via-direta.webp";
import logoViagem from "@/assets/marcas/viagemads.webp";
import { Cabecalho, Carregando, Cartao, Falha } from "@/components/base";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso, type Empresa } from "@/lib/acesso";
import { dataSP, instanteSP } from "@/lib/formato";
import { VIA } from "@/lib/rotulos";
import { fmtReais } from "@/lib/semana";
import { grupoDaAula } from "@/modulos/aulas/regras/aulas";
import { coresDaFaixa, porOrdemDoGrupo, primeiroDiaDoMes } from "@/modulos/base/regras/capa";

const LOGOS: Record<string, { src: string; fundo: string }> = {
  [VIA]: { src: logoVia, fundo: "#101c32" },
  soe: { src: logoSoe, fundo: "#111111" },
  "soe-sales": { src: logoSoeSales, fundo: "#ffffff" },
  "studio-ufo": { src: logoUfo, fundo: "#111111" },
  viagemads: { src: logoViagem, fundo: "#ffffff" },
};

interface Resumo {
  recebido: number;
  leads: number;
  vendas: number;
  carteira: string;
  atencao: string;
}

/** Números do mês da Via Direta, a única empresa com telas prontas por enquanto. */
async function lerViaDireta(): Promise<Resumo> {
  const inicio = instanteSP(primeiroDiaDoMes(dataSP(new Date())), "00:00").toISOString();
  const [leads, pagos, instrutores, aulas] = await Promise.all([
    supabase
      .from("negocios")
      .select("id", { count: "exact", head: true })
      .eq("empresa_id", VIA)
      .gte("criado_em", inicio),
    supabase
      .from("pacotes")
      .select("preco_total")
      .eq("empresa_id", VIA)
      .eq("status", "pago")
      .gte("pago_em", inicio)
      .limit(1000),
    supabase
      .from("instrutores")
      .select("id", { count: "exact", head: true })
      .eq("empresa_id", VIA)
      .in("etapa", ["aprovado", "ativo"]),
    supabase
      .from("aulas")
      .select("status,inicio,fim")
      .in("status", ["agendada", "confirmada", "aguardando_validacao", "divergente"])
      .order("inicio")
      .limit(1000),
  ]);
  for (const r of [leads, pagos, instrutores, aulas]) if (r.error) throw r.error;
  const resolver = (aulas.data ?? []).filter((a) => grupoDaAula(a) === "resolver").length;
  const n = instrutores.count ?? 0;
  return {
    recebido: (pagos.data ?? []).reduce((t, p) => t + p.preco_total, 0),
    leads: leads.count ?? 0,
    vendas: (pagos.data ?? []).length,
    carteira: n === 1 ? "1 instrutor" : `${n} instrutores`,
    atencao:
      resolver === 0
        ? "Nada pendente"
        : resolver === 1
          ? "1 aula para resolver"
          : `${resolver} aulas para resolver`,
  };
}

export function Capa() {
  const { souSuper, empresas } = useAcesso();
  if (!souSuper) return <Navigate to="/painel" replace />;
  const grupo = empresas.filter((e) => e.tipo === "propria").sort(porOrdemDoGrupo);
  return <Tela empresas={grupo} />;
}

function Tela({ empresas }: { empresas: Empresa[] }) {
  const q = useQuery({ queryKey: ["painel", "capa"], queryFn: lerViaDireta });
  const resumo = (id: string) => (id === VIA ? q.data : undefined);
  // Se os números falham, as empresas continuam na tela para a pessoa poder entrar.
  const semNumero = (id: string) =>
    id === VIA && q.isError ? "Números indisponíveis" : "Em preparação";

  return (
    <div>
      <Cabecalho titulo="Painel geral" descricao="As empresas do grupo num só lugar." />
      {q.isPending ? (
        <Carregando />
      ) : (
        <div className="grid gap-4">
          {q.isError && <Falha erro={q.error} />}
          <section className="overflow-hidden rounded-xl bg-sidebar text-sidebar-accent-foreground">
            <div className="p-5">
              <h2 className="text-sm">Recebido no mês, somando as empresas do grupo</h2>
              <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums lg:text-6xl">
                {q.data ? fmtReais(q.data.recebido) : "—"}
              </p>
            </div>
            <div className="flex flex-col lg:h-44 lg:flex-row">
              {empresas.map((e) => {
                const cor = coresDaFaixa(e.marca);
                const r = resumo(e.id);
                return (
                  <Entrar
                    key={e.id}
                    id={e.id}
                    className="flex min-h-14 items-center justify-between gap-3 px-5 py-3 outline-offset-[-4px] hover:brightness-95 lg:min-w-32 lg:flex-col lg:items-start lg:justify-end lg:gap-0 lg:p-4"
                    style={{
                      background: cor.destaque,
                      color: cor.texto,
                      // A largura acompanha o recebido. Sem recebimento, todas ficam iguais.
                      flexGrow: q.data && q.data.recebido > 0 ? (r?.recebido ?? 0) : 1,
                    }}
                  >
                    <span className="font-semibold">{e.nome}</span>
                    <span className="text-sm">{r ? fmtReais(r.recebido) : semNumero(e.id)}</span>
                  </Entrar>
                );
              })}
            </div>
          </section>

          <Cartao>
            <h2 className="mb-3 text-base font-semibold">Como está cada empresa</h2>
            <div className={`${GRADE} hidden pb-2 text-sm text-muted-foreground lg:grid`}>
              {["Empresa", "Leads", "Vendas", "Carteira", "Precisa de atenção"].map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
            <ul>
              {empresas.map((e) => {
                const r = resumo(e.id);
                return (
                  <li key={e.id} className={`${GRADE} grid gap-y-1 border-t py-3 text-sm`}>
                    <Logo id={e.id} nome={e.nome} />
                    {r ? (
                      <>
                        <Celula rotulo="Leads">{r.leads}</Celula>
                        <Celula rotulo="Vendas">{r.vendas}</Celula>
                        <Celula rotulo="Carteira">{r.carteira}</Celula>
                        <Celula rotulo="Atenção">{r.atencao}</Celula>
                      </>
                    ) : (
                      <p className="text-muted-foreground lg:col-span-4">{semNumero(e.id)}</p>
                    )}
                    <Button asChild variant="outline" className="mt-2 lg:mt-0">
                      <Entrar id={e.id} aria-label={`Entrar em ${e.nome}`}>
                        Entrar
                      </Entrar>
                    </Button>
                  </li>
                );
              })}
            </ul>
          </Cartao>
        </div>
      )}
    </div>
  );
}

const GRADE = "lg:grid-cols-[8rem_4rem_6rem_8rem_minmax(0,1fr)_5.5rem] lg:items-center lg:gap-x-4";

interface PropsEntrar {
  id: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  "aria-label"?: string;
}

function Entrar({ id, ...resto }: PropsEntrar) {
  return id === VIA ? (
    <Link to="/painel" {...resto} />
  ) : (
    <Link to="/marca/$marcaId" params={{ marcaId: id }} {...resto} />
  );
}

function Logo({ id, nome }: { id: string; nome: string }) {
  const logo = LOGOS[id];
  if (!logo) return <span className="font-semibold">{nome}</span>;
  return (
    <span
      className="mb-1 block h-10 w-28 rounded-md border px-2 py-1 lg:mb-0"
      style={{ background: logo.fundo }}
    >
      <img src={logo.src} alt={nome} className="h-full w-full object-contain" />
    </span>
  );
}

/** No celular a tabela vira cartão, então cada valor leva o próprio nome. */
function Celula({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <p className="grid grid-cols-[5.5rem_minmax(0,1fr)] lg:block">
      <span className="text-muted-foreground lg:sr-only">{rotulo}</span>
      <span>{children}</span>
    </p>
  );
}
