import { useState, type ReactNode } from "react";

import { Cabecalho, Carregando, Cartao, Escolha, Falha, Vazio } from "@/components/base";
import { fmtReais } from "@/lib/semana";
import { useFunisDa, useNegociosDa, type Funil, type Negocio } from "@/modulos/crm/dados/empresa";
import { porcento, relatorio } from "@/modulos/crm/regras/relatorio";

const PERIODOS = [
  { v: "7", l: "Últimos 7 dias" },
  { v: "30", l: "Últimos 30 dias" },
  { v: "90", l: "Últimos 90 dias" },
];

export function Relatorios({ empresa }: { empresa: string }) {
  const funis = useFunisDa(empresa);
  const negocios = useNegociosDa(empresa);
  const [dias, setDias] = useState("30");
  const [escolhido, setEscolhido] = useState("");
  const funil = funis.data?.find((f) => f.id === escolhido) ?? funis.data?.[0];
  return (
    <div>
      <Cabecalho
        titulo="Indicadores"
        descricao="Conta quem chegou no período e até onde cada um foi."
      >
        {(funis.data?.length ?? 0) > 1 && funil && (
          <Escolha
            rotulo="Funil"
            className="w-36"
            value={funil.id}
            onChange={setEscolhido}
            opcoes={(funis.data ?? []).map((f) => ({ v: f.id, l: f.nome }))}
          />
        )}
        <Escolha
          rotulo="Período"
          className="w-44"
          value={dias}
          onChange={setDias}
          opcoes={PERIODOS}
        />
      </Cabecalho>
      {funis.isPending || negocios.isPending ? (
        <Carregando />
      ) : funis.isError || negocios.isError ? (
        <Falha erro={funis.error ?? negocios.error} />
      ) : funil ? (
        <Quadros
          funil={funil}
          negocios={negocios.data.filter((n) => n.funil_id === funil.id)}
          dias={Number(dias)}
        />
      ) : (
        <Vazio>Nenhum funil ativo nesta empresa.</Vazio>
      )}
    </div>
  );
}

function Quadros({ funil, negocios, dias }: { funil: Funil; negocios: Negocio[]; dias: number }) {
  const r = relatorio(
    negocios.map((n) => ({
      ...n,
      origem: n.contato.origem,
      passagens: n.negocio_historico.filter((h) => h.tipo === "etapa").map((h) => h.texto),
    })),
    funil.etapas,
    dias,
    new Date(),
  );
  if (r.leads === 0) return <Vazio>Ninguém chegou neste funil no período.</Vazio>;
  const passo = (chave: string) => r.funil.find((f) => f.chave === chave);
  const numero = (nome: string, chave: string) => {
    const p = passo(chave);
    return (
      p && <Numero nome={nome} valor={p.total} nota={`${porcento(p.total, r.leads)}% dos leads`} />
    );
  };
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        <Numero nome="Leads" valor={r.leads} nota="no período" />
        {numero("Em contato", "contato")}
        {numero("Propostas", "proposta_agendada")}
        <Numero nome="Vendas" valor={r.vendas} nota={`${porcento(r.vendas, r.leads)}% dos leads`} />
        <div className="col-span-2 lg:col-span-1">
          <Numero
            nome="Vendido"
            valor={fmtReais(r.faturamento)}
            nota={r.ticket === null ? "sem vendas" : `média de ${fmtReais(r.ticket)}`}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Cartao>
          <Titulo>Funil do período</Titulo>
          <Barras
            itens={r.funil.map((f) => ({
              nome: f.nome,
              valor: f.total,
              texto: `${f.total} (${porcento(f.total, r.leads)}%)`,
            }))}
          />
        </Cartao>
        <div className="grid content-start gap-3">
          <Cartao>
            <Titulo>De onde vieram</Titulo>
            <Barras
              itens={r.origens.map((o) => ({
                nome: o.nome,
                valor: o.total,
                texto: `${o.total} ${o.total === 1 ? "lead" : "leads"}, ${o.vendas} ${o.vendas === 1 ? "venda" : "vendas"}`,
              }))}
            />
          </Cartao>
          <Cartao>
            <Titulo>Motivos de perda</Titulo>
            {r.perdas.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma venda perdida no período.</p>
            ) : (
              <Barras
                cor="bg-destructive"
                itens={r.perdas.map((p) => ({
                  nome: p.nome,
                  valor: p.total,
                  texto: String(p.total),
                }))}
              />
            )}
          </Cartao>
        </div>
      </div>
      <Cartao>
        <Titulo>Por vendedor</Titulo>
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="pb-2 font-normal">Vendedor</th>
              <th className="pb-2 text-right font-normal">Leads</th>
              <th className="pb-2 text-right font-normal">Vendas</th>
              <th className="pb-2 text-right font-normal">Conversão</th>
            </tr>
          </thead>
          <tbody>
            {r.vendedores.map((v) => (
              <tr key={v.nome} className="border-t tabular-nums">
                <td className="py-2 break-all">{v.nome}</td>
                <td className="py-2 pl-3 text-right">{v.total}</td>
                <td className="py-2 pl-3 text-right">{v.vendas}</td>
                <td className="py-2 pl-3 text-right">{porcento(v.vendas, v.total)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>
    </div>
  );
}

const Titulo = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-3 text-base font-semibold">{children}</h2>
);

export function Numero({ nome, valor, nota }: { nome: string; valor: ReactNode; nota: string }) {
  return (
    <Cartao className="h-full">
      <p className="text-sm text-muted-foreground">{nome}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{valor}</p>
      <p className="text-xs text-muted-foreground">{nota}</p>
    </Cartao>
  );
}

function Barras({
  itens,
  cor = "bg-primary",
}: {
  itens: { nome: string; valor: number; texto: string }[];
  cor?: string;
}) {
  const maior = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="grid gap-3 text-sm">
      {itens.map((i) => (
        <li key={i.nome}>
          <p className="mb-1 flex justify-between gap-3">
            <span>{i.nome}</span>
            <span className="shrink-0 tabular-nums">{i.texto}</span>
          </p>
          <div className="h-2.5 rounded-sm bg-muted">
            <div
              className={`h-full rounded-sm ${cor}`}
              style={{ width: `${(i.valor / maior) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
