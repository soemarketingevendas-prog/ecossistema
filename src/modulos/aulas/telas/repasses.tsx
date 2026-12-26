import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { Cabecalho, Carregando, Cartao, Falha, SemPermissao, Vazio } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { dataSP, fmtData, fmtDataHora, instanteSP, somarDias } from "@/lib/formato";
import { ROTULO_REPASSE, VIA, rotulo } from "@/lib/rotulos";
import { fmtReais, segundaDe } from "@/lib/semana";
import { useRecarregarOperacao } from "@/modulos/aulas/dados/pacotes";
import { validadaPelosDois } from "@/modulos/aulas/regras/aulas";

async function lerRepasses() {
  const { data, error } = await supabase
    .from("repasses")
    .select(
      `id,segunda,valor,status,pago_em,comprovante,instrutor_id,instrutor:instrutores(nome),
       itens:repasse_itens(valor,aula:aulas(id,inicio,validacoes(lado,aconteceu)))`,
    )
    .eq("empresa_id", VIA)
    .order("segunda", { ascending: false })
    .order("id")
    .limit(500);
  if (error) throw error;
  return data;
}
type Repasse = Awaited<ReturnType<typeof lerRepasses>>[number];

/** Aulas do repasse sem o sim dos dois lados. */
// shortcut: trava só na tela; vale de verdade quando o banco também recusar em avancar_repasse().
const semValidacao = (r: Repasse) =>
  r.itens.filter((i) => !validadaPelosDois(i.aula?.validacoes ?? [])).length;

export function Repasses() {
  const { ve, perfis } = useAcesso();
  if (ve(VIA, "admin", "financeiro")) return <DaCentral />;
  if (perfis(VIA).includes("instrutor")) return <DoInstrutor />;
  return <SemPermissao />;
}

function useRepasses() {
  return useQuery({ queryKey: ["repasses", "lista"], queryFn: lerRepasses });
}

function DoInstrutor() {
  const q = useRepasses();
  return (
    <div className="max-w-3xl">
      <Cabecalho
        titulo="Meus repasses"
        descricao="A semana fecha na segunda e é paga na terça, com as aulas validadas pelos dois."
      />
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <Vazio>Nenhum repasse ainda.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {q.data.map((r) => (
            <Linha
              key={r.id}
              r={r}
              titulo={`Fechamento de ${fmtData(r.segunda)}`}
              situacao={r.status === "pago" ? "Repasse feito" : "Em conferência"}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function DaCentral() {
  const { pode } = useAcesso();
  const podeMexer = pode(VIA, "admin", "financeiro");
  const recarregar = useRecarregarOperacao();
  const q = useRepasses();
  const [fechando, setFechando] = useState(false);
  const [acao, setAcao] = useState<{ tipo: "aprovar" | "pagar"; r: Repasse } | null>(null);
  const segunda = segundaDe(dataSP(new Date()));
  const prontas = useQuery({
    queryKey: ["repasses", "prontas", segunda],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("aulas")
        .select(
          "id,instrutor_id,repasse_itens(aula_id),pacote:pacotes(repasse:pacote_repasse(valor_aula_instrutor))",
        )
        .eq("status", "concluida")
        .lt("concluida_em", instanteSP(segunda, "00:00").toISOString())
        .limit(1000);
      if (error) throw error;
      const soltas = data.filter((a) => a.repasse_itens === null);
      return {
        aulas: soltas.length,
        valor: soltas.reduce((t, a) => t + (a.pacote?.repasse?.valor_aula_instrutor ?? 0), 0),
      };
    },
  });
  const pix = useQuery({
    queryKey: ["repasses", "pix"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutor_pagamento")
        .select("instrutor_id,chave_pix");
      if (error) throw error;
      return new Map(data.map((p) => [p.instrutor_id, p.chave_pix]));
    },
  });
  const abertos = (q.data ?? []).filter((r) => r.status !== "pago");
  const pagos = (q.data ?? []).filter((r) => r.status === "pago");
  const chave = (r: Repasse) => pix.data?.get(r.instrutor_id) ?? "não cadastrada";
  const n = prontas.data?.aulas ?? 0;

  return (
    <div>
      <Cabecalho titulo="Repasses" descricao="Feche na segunda, confira e pague na terça." />
      <Cartao className="mb-6 flex flex-wrap items-center justify-between gap-4">
        {prontas.isPending ? (
          <Carregando />
        ) : prontas.isError ? (
          <Falha erro={prontas.error} />
        ) : (
          <div>
            <p className="text-3xl font-semibold tracking-tight">{fmtReais(prontas.data.valor)}</p>
            <p className="text-sm text-muted-foreground">
              {n === 0
                ? `Nenhuma aula validada até domingo, ${fmtData(somarDias(segunda, -1))}, fora do fechamento.`
                : `${n === 1 ? "1 aula validada" : `${n} aulas validadas`} até domingo, ${fmtData(somarDias(segunda, -1))}, para fechar.`}
            </p>
          </div>
        )}
        {podeMexer && (
          <Button disabled={n === 0} onClick={() => setFechando(true)}>
            Fechar semana
          </Button>
        )}
      </Cartao>

      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <div className="grid gap-6">
          <section>
            <h2 className="mb-2 text-base font-semibold">Em aberto</h2>
            {abertos.length === 0 ? (
              <Vazio>Nenhum repasse em aberto.</Vazio>
            ) : (
              <ul className="grid gap-2">
                {abertos.map((r) => (
                  <Linha
                    key={r.id}
                    r={r}
                    titulo={r.instrutor?.nome ?? "Instrutor"}
                    situacao={rotulo(ROTULO_REPASSE, r.status)}
                    detalhe={`Fechamento de ${fmtData(r.segunda)}. Pix: ${chave(r)}`}
                    conferir
                  >
                    {podeMexer && (
                      <Button
                        disabled={r.status === "aberto" && semValidacao(r) > 0}
                        onClick={() =>
                          setAcao({ tipo: r.status === "aberto" ? "aprovar" : "pagar", r })
                        }
                      >
                        {r.status === "aberto" ? "Aprovar" : "Registrar pagamento"}
                      </Button>
                    )}
                  </Linha>
                ))}
              </ul>
            )}
          </section>
          {pagos.length > 0 && (
            <section>
              <h2 className="mb-2 text-base font-semibold">Pagos</h2>
              <ul className="grid gap-2">
                {pagos.map((r) => (
                  <Linha
                    key={r.id}
                    r={r}
                    titulo={r.instrutor?.nome ?? "Instrutor"}
                    situacao={rotulo(ROTULO_REPASSE, r.status)}
                    conferir
                    detalhe={`Pago em ${fmtDataHora(r.pago_em)}. Comprovante: ${r.comprovante ?? "—"}`}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {fechando && prontas.data && (
        <Confirmar
          titulo="Fechar semana"
          descricao={`Vão entrar ${n === 1 ? "1 aula" : `${n} aulas`}, no total de ${fmtReais(prontas.data.valor)}. Nada é pago agora.`}
          botao="Fechar semana"
          fechar={() => setFechando(false)}
          aoConfirmar={async () => {
            const ok = await executar(
              () => supabase.rpc("fechar_semana", { p_segunda: segunda }),
              "Semana fechada. Confira cada repasse antes de aprovar.",
            );
            if (ok) await recarregar();
            return ok;
          }}
        />
      )}
      {acao?.tipo === "aprovar" && (
        <Confirmar
          titulo={`Aprovar ${fmtReais(acao.r.valor)}?`}
          descricao={`Repasse de ${acao.r.instrutor?.nome ?? "instrutor"}. Depois de aprovado, nenhuma aula entra ou sai dele.`}
          botao="Aprovar"
          fechar={() => setAcao(null)}
          aoConfirmar={async () => {
            const ok = await executar(
              () => supabase.rpc("avancar_repasse", { p_repasse: acao.r.id }),
              "Repasse aprovado.",
            );
            if (ok) await recarregar();
            return ok;
          }}
        />
      )}
      {acao?.tipo === "pagar" && (
        <Confirmar
          titulo={`Pagou ${fmtReais(acao.r.valor)}?`}
          descricao={`Faça o Pix para ${acao.r.instrutor?.nome ?? "o instrutor"} no banco, na chave ${chave(acao.r)}. O sistema só registra, não transfere.`}
          campo="Código do comprovante"
          botao="Registrar pagamento"
          fechar={() => setAcao(null)}
          aoConfirmar={async (texto) => {
            const ok = await executar(
              () => supabase.rpc("avancar_repasse", { p_repasse: acao.r.id, p_comprovante: texto }),
              "Pagamento registrado.",
            );
            if (ok) await recarregar();
            return ok;
          }}
        />
      )}
    </div>
  );
}

function Linha({
  r,
  titulo,
  situacao,
  detalhe,
  conferir = false,
  children,
}: {
  r: Repasse;
  titulo: string;
  situacao: string;
  detalhe?: string;
  /** Mostra quem validou. O instrutor não vê: o banco só mostra a ele a própria resposta. */
  conferir?: boolean;
  children?: ReactNode;
}) {
  const faltam = conferir ? semValidacao(r) : 0;
  return (
    <li className="rounded-lg border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-medium">{titulo}</span>
            <Badge variant={r.status === "pago" ? "default" : "secondary"}>{situacao}</Badge>
          </div>
          {detalhe && <p className="break-words text-muted-foreground">{detalhe}</p>}
          {faltam > 0 && (
            <p className="mt-1 font-medium text-destructive">
              {faltam === 1 ? "1 aula" : `${faltam} aulas`} sem validação dos dois lados.
              {r.status === "aberto" && " Não dá para aprovar."}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-xl font-semibold tabular-nums">{fmtReais(r.valor)}</span>
          {children}
        </div>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-muted-foreground">
          {r.itens.length === 1 ? "Ver a aula" : `Ver as ${r.itens.length} aulas`}
        </summary>
        <ul className="mt-2 grid gap-1">
          {r.itens.map((i, k) => (
            <li
              key={i.aula?.id ?? k}
              className="flex flex-wrap justify-between gap-x-3 border-t pt-1"
            >
              <span>{i.aula ? fmtDataHora(i.aula.inicio) : "Aula"}</span>
              {conferir && (
                <span className="text-muted-foreground">
                  {(["aluno", "instrutor"] as const)
                    .map((lado) => {
                      const v = i.aula?.validacoes?.find((x) => x.lado === lado);
                      const nome = lado === "aluno" ? "Aluno" : "Instrutor";
                      return `${nome}: ${v ? (v.aconteceu ? "validou" : "disse que não houve") : "falta validar"}`;
                    })
                    .join(" · ")}
                </span>
              )}
              <span className="tabular-nums">{fmtReais(i.valor)}</span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}
