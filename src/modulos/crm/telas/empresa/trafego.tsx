import { Fragment, useState, type FormEvent } from "react";

import { Cabecalho, Campo, Carregando, Cartao, Escolha, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { dataSP } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import { banco, useGravar } from "@/modulos/crm/dados/empresa";
import { useTrafego } from "@/modulos/crm/dados/trafego";
import {
  contas,
  lerReais,
  ORIGENS,
  periodoDe,
  PERIODOS,
  somar,
  type Linha,
  type Numeros,
  type Trafego as Dados,
} from "@/modulos/crm/regras/trafego";

import { Numero } from "./relatorios";

const reais = (v: number | null) => (v === null ? "—" : fmtReais(v));
const vezes = (v: number | null) =>
  v === null ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x`;

export function Trafego({ empresa }: { empresa: string }) {
  const hoje = dataSP(new Date());
  const [periodo, setPeriodo] = useState("mes");
  const [datas, setDatas] = useState(() => periodoDe("mes", hoje));
  const { de, ate } = periodo === "datas" ? datas : periodoDe(periodo, hoje);
  const q = useTrafego(empresa, de, ate);
  const [investir, setInvestir] = useState<string | null>(null);
  const d = q.data;
  const total = somar(d?.linhas ?? []);
  const c = contas(total);
  const campanha = d?.campanhas.find((k) => k.id === investir);
  return (
    <div>
      <Cabecalho
        titulo="Tráfego"
        descricao="O que cada campanha trouxe no período e quanto custou. Só números, sem dados de lead."
      >
        {periodo === "datas" && (
          <>
            <Input
              type="date"
              aria-label="De"
              className="w-40 bg-card"
              value={datas.de}
              max={datas.ate}
              onChange={(e) => setDatas({ ...datas, de: e.target.value })}
            />
            <Input
              type="date"
              aria-label="Até"
              className="w-40 bg-card"
              value={datas.ate}
              min={datas.de}
              max={hoje}
              onChange={(e) => setDatas({ ...datas, ate: e.target.value })}
            />
          </>
        )}
        <Escolha
          rotulo="Período"
          className="w-44"
          value={periodo}
          onChange={setPeriodo}
          opcoes={PERIODOS}
        />
      </Cabecalho>
      {q.isError ? (
        <Falha erro={q.error} />
      ) : !d ? (
        de && ate && de <= ate ? (
          <Carregando />
        ) : (
          <Vazio>Escolha as duas datas, com a primeira antes da segunda.</Vazio>
        )
      ) : d.campanhas.length === 0 ? (
        <Vazio>Nenhuma campanha nesta empresa. Crie a primeira em Captação.</Vazio>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Numero
              nome="Visitas"
              valor={total.visitas}
              nota={`${total.cliques} cliques no WhatsApp`}
            />
            <Numero nome="Leads" valor={total.leads} nota={`${total.abertas} em aberto`} />
            <Numero nome="Vendas" valor={total.vendas} nota={`${fmtReais(total.valor)} vendidos`} />
            <Numero
              nome="Investido"
              valor={total.investimento > 0 ? fmtReais(total.investimento) : "—"}
              nota={
                c.porLead === null ? "sem investimento digitado" : `${fmtReais(c.porLead)} por lead`
              }
            />
            <div className="col-span-2 lg:col-span-1">
              <Numero
                nome="Retorno"
                valor={vezes(c.retorno)}
                nota={
                  c.porVenda === null ? "vendido ÷ investido" : `${fmtReais(c.porVenda)} por venda`
                }
              />
            </div>
          </div>
          {d.campanhas
            .map((k) => ({ ...k, linhas: d.linhas.filter((l) => l.campanha_id === k.id) }))
            .filter((k) => k.ativa || k.linhas.length > 0)
            .map((k) => (
              <Cartao key={k.id}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold break-words">
                    {k.nome}
                    {!k.ativa && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        desligada
                      </span>
                    )}
                  </h2>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Investimento de ${k.nome}`}
                    onClick={() => setInvestir(k.id)}
                  >
                    Investimento
                  </Button>
                </div>
                {k.linhas.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem movimento neste período.</p>
                ) : (
                  <Tabela linhas={k.linhas} />
                )}
              </Cartao>
            ))}
        </div>
      )}
      {campanha && d && (
        <InvestimentoJanela
          empresa={empresa}
          campanha={campanha}
          dados={d}
          mes={ate.slice(0, 7)}
          fechar={() => setInvestir(null)}
        />
      )}
    </div>
  );
}

const COLUNAS = [
  "Visitas",
  "Cliques no WhatsApp",
  "Leads",
  "Em aberto",
  "Vendas",
  "Vendido",
  "Investido",
  "Custo por lead",
  "Custo por venda",
  "Retorno",
];

function Celulas({ n }: { n: Numeros }) {
  const c = contas(n);
  return (
    <>
      {[
        n.visitas,
        n.cliques,
        n.leads,
        n.abertas,
        n.vendas,
        fmtReais(n.valor),
        n.investimento > 0 ? fmtReais(n.investimento) : "—",
        reais(c.porLead),
        reais(c.porVenda),
        vezes(c.retorno),
      ].map((v, i) => (
        <TableCell key={COLUNAS[i]} className="text-right tabular-nums">
          {v}
        </TableCell>
      ))}
    </>
  );
}

function Tabela({ linhas }: { linhas: Linha[] }) {
  const [aberta, setAberta] = useState<string | null>(null);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Origem</TableHead>
          {COLUNAS.map((c) => (
            <TableHead key={c} className="text-right">
              {c}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {linhas.map((l) => (
          <Fragment key={l.canal}>
            <TableRow>
              <TableCell className="font-medium">
                {l.canal}
                {l.anuncios.length > 0 && (
                  <Button
                    variant="link"
                    size="sm"
                    className="ml-1 h-auto p-0"
                    aria-expanded={aberta === l.canal}
                    onClick={() => setAberta(aberta === l.canal ? null : l.canal)}
                  >
                    {aberta === l.canal ? "Fechar anúncios" : "Ver anúncios"}
                  </Button>
                )}
              </TableCell>
              <Celulas n={l} />
            </TableRow>
            {aberta === l.canal &&
              l.anuncios.map((a) => (
                <TableRow key={`${a.grupo}|${a.anuncio}`} className="bg-muted/40 text-sm">
                  <TableCell className="pl-6 break-words">
                    {[a.grupo, a.anuncio].filter(Boolean).join(" · ")}
                  </TableCell>
                  {["", "", a.leads, a.abertas, a.vendas, fmtReais(a.valor), "", "", "", ""].map(
                    (v, i) => (
                      <TableCell key={COLUNAS[i]} className="text-right tabular-nums">
                        {v}
                      </TableCell>
                    ),
                  )}
                </TableRow>
              ))}
          </Fragment>
        ))}
        {linhas.length > 1 && (
          <TableRow className="font-semibold">
            <TableCell>Total</TableCell>
            <Celulas n={somar(linhas)} />
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

/** Quanto foi gasto na campanha, por origem e mês. É o único dado que o painel grava. */
function InvestimentoJanela({
  empresa,
  campanha,
  dados,
  mes: mesInicial,
  fechar,
}: {
  empresa: string;
  campanha: Dados["campanhas"][number];
  dados: Dados;
  mes: string;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const guardado = (canal: string, mes: string) =>
    dados.investimentos.find(
      (i) => i.campanha_id === campanha.id && i.canal === canal && i.mes.startsWith(mes),
    )?.valor;
  const texto = (canal: string, mes: string) =>
    guardado(canal, mes)?.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) ?? "";
  const origens = [
    ...new Set([
      ...ORIGENS,
      ...dados.linhas.filter((l) => l.campanha_id === campanha.id).map((l) => l.canal),
    ]),
  ];
  const [canal, setCanal] = useState(origens[0]!);
  const [mes, setMes] = useState(mesInicial);
  const [valor, setValor] = useState(() => texto(origens[0]!, mesInicial));
  const lido = lerReais(valor);
  const trocar = (c: string, m: string) => {
    setCanal(c);
    setMes(m);
    setValor(texto(c, m));
  };
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (lido === null || !mes) return;
    const deu = await gravar(
      () =>
        banco.rpc("salvar_investimento", {
          p_campanha: campanha.id,
          p_canal: canal,
          p_mes: `${mes}-01`,
          p_valor: lido,
        }),
      "Investimento salvo.",
    );
    if (deu) fechar();
  };
  return (
    <Janela
      titulo={`Investimento de ${campanha.nome}`}
      descricao="Quanto foi gasto em anúncios nesta campanha, por origem e mês. Num período menor que o mês, o painel usa a parte proporcional aos dias."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-3">
        <Campo rotulo="Origem">
          <Escolha
            rotulo="Origem"
            value={canal}
            onChange={(c) => trocar(c, mes)}
            opcoes={origens.map((o) => ({ v: o, l: o }))}
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Mês">
            <Input
              type="month"
              aria-label="Mês"
              required
              value={mes}
              onChange={(e) => trocar(canal, e.target.value)}
            />
          </Campo>
          <Campo rotulo="Valor investido (R$)">
            <Input
              aria-label="Valor investido (R$)"
              inputMode="decimal"
              placeholder="0,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          </Campo>
        </div>
        {valor !== "" && lido === null && (
          <p className="text-sm text-destructive">Digite o valor assim: 1.250,00</p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={lido === null || !mes}>
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}
