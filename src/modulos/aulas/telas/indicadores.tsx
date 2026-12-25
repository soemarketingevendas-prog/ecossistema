import { useState } from "react";

import { Carregando, Cartao, Escolha, Falha } from "@/components/base";
import { useAcesso } from "@/lib/acesso";
import { fmtData } from "@/lib/formato";
import { VIA } from "@/lib/rotulos";
import { fmtReais } from "@/lib/semana";
import { useIndicadores } from "@/modulos/aulas/dados/indicadores";
import { fmtDuracao, indicadores } from "@/modulos/aulas/regras/indicadores";

const PERIODOS = [
  { v: "7", l: "Últimos 7 dias" },
  { v: "30", l: "Últimos 30 dias" },
  { v: "84", l: "Últimas 12 semanas" },
];
const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
const tempo = (v: number | null) => (v === null ? "—" : fmtDuracao(v));

export function Indicadores() {
  const { pode } = useAcesso();
  const [dias, setDias] = useState("30");
  const q = useIndicadores(Number(dias));
  return (
    <section className="mb-8" aria-labelledby="indicadores">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="indicadores" className="text-base font-semibold">
            Indicadores
          </h2>
          {!pode(VIA, "admin", "gestor_comercial", "suporte", "financeiro") && (
            <p className="text-sm text-muted-foreground">
              Só os seus atendimentos e os que ainda estão sem responsável.
            </p>
          )}
        </div>
        <Escolha
          rotulo="Período"
          className="w-52"
          value={dias}
          onChange={setDias}
          opcoes={PERIODOS}
        />
      </div>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <Quadros dados={q.data} dias={Number(dias)} />
      )}
    </section>
  );
}

function Quadros({
  dados,
  dias,
}: {
  dados: NonNullable<ReturnType<typeof useIndicadores>["data"]>;
  dias: number;
}) {
  const r = indicadores(dados.leads, dados.vendas, dias, dados.agora);
  const g = r.geral;
  // Etapas de mesmo nome em funis diferentes contam juntas.
  const etapas = [
    ...new Set([...dados.leads].sort((a, b) => a.ordem - b.ordem).map((l) => l.etapa)),
  ];
  const porEtapa = etapas.map((nome) => ({
    nome,
    total: dados.leads.filter((l) => l.etapa === nome).length,
  }));
  const maiorEtapa = Math.max(1, ...porEtapa.map((e) => e.total));

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Numero titulo="Leads que chegaram" valor={g.leads} />
        <Numero titulo="Vendas pagas" valor={r.vendas} />
        <Numero titulo="Recebido" valor={fmtReais(r.recebido)} />
        <Numero
          titulo="Conversão"
          valor={pct(g.conversao)}
          nota={`${g.compraram} de ${g.leads} leads do período já compraram`}
        />
        <Numero
          titulo="1º atendimento"
          valor={tempo(g.media)}
          nota="Média até sair da primeira etapa, dia e noite"
        />
        <Numero
          titulo="Atendidos em até 1 hora"
          valor={pct(g.naMeta)}
          nota={
            g.esperando === 1 ? "1 lead esperando agora" : `${g.esperando} leads esperando agora`
          }
        />
      </div>
      {g.leads > 0 && (
        <>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <Chegada dados={r.chegada} />
            <Cartao>
              <h3 className="mb-3 text-sm font-semibold">Onde esses leads estão hoje</h3>
              <ul className="grid gap-2 text-sm">
                {porEtapa.map((e) => (
                  <li
                    key={e.nome}
                    className="grid grid-cols-[10rem_minmax(0,1fr)_2rem] items-center gap-2"
                  >
                    <span className="truncate" title={e.nome}>
                      {e.nome}
                    </span>
                    <span
                      aria-hidden
                      className="h-3 rounded-r bg-chart-2"
                      style={{ width: `${(e.total / maiorEtapa) * 100}%` }}
                    />
                    <span className="text-right tabular-nums">{e.total}</span>
                  </li>
                ))}
              </ul>
            </Cartao>
          </div>
          <Cartao>
            <h3 className="mb-3 text-sm font-semibold">Por vendedor</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm tabular-nums">
                <thead className="text-left text-muted-foreground">
                  <tr>
                    {[
                      "Vendedor",
                      "Leads",
                      "Compraram",
                      "Conversão",
                      "1º atendimento",
                      "Em até 1 h",
                    ].map((t) => (
                      <th key={t} scope="col" className="pr-3 pb-2 font-normal">
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.vendedores.map((v) => (
                    <tr key={v.nome ?? ""} className="border-t">
                      <th scope="row" className="py-2 pr-3 text-left font-medium">
                        {v.nome ?? "Sem responsável"}
                      </th>
                      <td className="pr-3">{v.leads}</td>
                      <td className="pr-3">{v.compraram}</td>
                      <td className="pr-3">{pct(v.conversao)}</td>
                      <td className="pr-3">{tempo(v.media)}</td>
                      <td>{pct(v.naMeta)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Cartao>
        </>
      )}
    </div>
  );
}

function Numero({
  titulo,
  valor,
  nota,
}: {
  titulo: string;
  valor: number | string;
  nota?: string;
}) {
  return (
    <Cartao>
      <p className="text-sm text-muted-foreground">{titulo}</p>
      <p className="mt-1 text-xl font-semibold sm:text-3xl">{valor}</p>
      {nota && <p className="mt-1 text-xs text-muted-foreground">{nota}</p>}
    </Cartao>
  );
}

function Chegada({ dados }: { dados: { de: string; ate: string; total: number }[] }) {
  const maior = Math.max(1, ...dados.map((d) => d.total));
  const semanal = dados.some((d) => d.de !== d.ate);
  return (
    <Cartao className="flex flex-col">
      <h3 className="text-sm font-semibold">Chegada de leads por {semanal ? "semana" : "dia"}</h3>
      <p className="mb-6 text-xs text-muted-foreground">Maior: {maior}</p>
      <ul className="flex h-36 items-stretch gap-0.5 border-b">
        {dados.map((d) => {
          const quando = d.de === d.ate ? fmtData(d.de) : `${fmtData(d.de)} a ${fmtData(d.ate)}`;
          return (
            <li
              key={d.de}
              tabIndex={0}
              className="group relative flex flex-1 items-end justify-center outline-none"
            >
              <span className="sr-only">
                {quando}: {d.total}
              </span>
              <span
                aria-hidden
                className="w-full max-w-6 rounded-t bg-chart-2 group-hover:opacity-70 group-focus-visible:opacity-70"
                style={{ height: `${(d.total / maior) * 100}%` }}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute -top-6 z-10 hidden rounded border bg-popover px-2 py-0.5 text-xs whitespace-nowrap text-popover-foreground group-first:left-0 group-last:right-0 group-hover:block group-focus-visible:block"
              >
                {quando}: {d.total}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 flex justify-between text-xs text-muted-foreground" aria-hidden>
        <span>{fmtData(dados[0]?.de)}</span>
        <span>{fmtData(dados.at(-1)?.ate)}</span>
      </p>
    </Cartao>
  );
}
