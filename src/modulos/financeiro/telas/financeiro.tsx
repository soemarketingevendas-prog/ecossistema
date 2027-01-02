import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Cabecalho, Cartao, Escolha, SemPermissao } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAcesso } from "@/lib/acesso";
import { dataSP } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import { somarMeses } from "@/modulos/base/regras/crms";
import {
  useAcoesDoFinanceiro,
  useGanhos,
  useRecebiveis,
} from "@/modulos/financeiro/dados/financeiro";
import { mexeDinheiro, veDinheiro } from "@/modulos/financeiro/regras/acesso";
import { numerosDoMes } from "@/modulos/financeiro/regras/financeiro";

import { Contratos } from "./contratos";
import { Equipe } from "./equipe";
import { Formas } from "./formas";
import { Receber } from "./receber";

const TODAS = "__todas__";

export function Financeiro({ empresa }: { empresa?: string }) {
  const acesso = useAcesso();
  const minhas = acesso.empresas.filter((e) => veDinheiro(e.id, acesso));
  const hoje = dataSP(new Date());
  const atual = hoje.slice(0, 7);
  const limite = somarMeses(atual, 2);

  const [filtroEmpresa, setFiltroEmpresa] = useState(
    empresa && minhas.some((e) => e.id === empresa) ? empresa : TODAS,
  );
  const [mes, setMes] = useState(atual);
  const [preparando, setPreparando] = useState(false);

  const acoes = useAcoesDoFinanceiro();
  const recebiveisQ = useRecebiveis(mes);
  const ganhosQ = useGanhos(mes);

  if (minhas.length === 0) return <SemPermissao />;

  const empresaId = filtroEmpresa === TODAS ? null : filtroEmpresa;
  const recebiveis = empresaId
    ? recebiveisQ.data.filter((r) => r.empresa_id === empresaId)
    : recebiveisQ.data;
  const ganhos = empresaId
    ? (ganhosQ.data ?? []).filter((g) => g.empresa_id === empresaId)
    : (ganhosQ.data ?? []);

  const n = numerosDoMes(recebiveis, ganhos, mes, hoje);
  const nomeDoMes = `${mes.slice(5)}/${mes.slice(0, 4)}`;
  const podePreparar = minhas.some((e) => mexeDinheiro(e.id, acesso));
  const nomeEmpresa = (id: string) =>
    minhas.find((e) => e.id === id)?.nome ??
    acesso.empresas.find((e) => e.id === id)?.nome ??
    id;

  async function preparar() {
    setPreparando(true);
    await acoes.prepararMes(mes);
    setPreparando(false);
  }

  const cartoes = [
    { nome: "Recebido", valor: recebiveisQ.isPending ? "—" : fmtReais(n.recebido), alerta: false },
    { nome: "A receber", valor: recebiveisQ.isPending ? "—" : fmtReais(n.aReceber), alerta: false },
    {
      nome: "Vencido",
      valor: recebiveisQ.isPending ? "—" : fmtReais(n.vencido),
      alerta: !recebiveisQ.isPending && n.vencido > 0,
    },
    { nome: "A pagar à equipe", valor: ganhosQ.isPending ? "—" : fmtReais(n.aPagar), alerta: false },
    { nome: "Já pago à equipe", valor: ganhosQ.isPending ? "—" : fmtReais(n.pago), alerta: false },
  ];

  return (
    <div className="grid gap-4">
      <Cabecalho
        titulo="Financeiro"
        descricao="Recebimentos, contratos, repasses e formas de pagamento."
      >
        {podePreparar && (
          <Button disabled={preparando} onClick={() => void preparar()}>
            Preparar mês
          </Button>
        )}
      </Cabecalho>

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Escolha
            rotulo="Empresa"
            className="w-full sm:w-56"
            value={filtroEmpresa}
            onChange={setFiltroEmpresa}
            opcoes={[
              { v: TODAS, l: "Todas as empresas" },
              ...minhas.map((e) => ({ v: e.id, l: e.nome })),
            ]}
          />
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Mês anterior"
              onClick={() => setMes(somarMeses(mes, -1))}
            >
              <ChevronLeft />
            </Button>
            <span className="w-20 text-center text-sm font-medium">{nomeDoMes}</span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Próximo mês"
              disabled={mes >= limite}
              onClick={() => setMes(somarMeses(mes, 1))}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        {podePreparar && (
          <p className="text-xs text-muted-foreground">
            Cria as mensalidades e os fixos do mês. Pode repetir.
          </p>
        )}
      </div>

      <section aria-label="Números do mês" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cartoes.map((c) => (
          <Cartao key={c.nome} className="min-w-0">
            <p className="text-xs text-muted-foreground">{c.nome}</p>
            <p
              className={`mt-1 text-lg font-semibold break-words ${c.alerta ? "text-destructive" : ""}`}
            >
              {c.valor}
            </p>
          </Cartao>
        ))}
      </section>

      <Tabs defaultValue="receber">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="receber">A receber</TabsTrigger>
          <TabsTrigger value="contratos">Contratos</TabsTrigger>
          <TabsTrigger value="equipe">A pagar à equipe</TabsTrigger>
          <TabsTrigger value="formas">Formas de pagamento</TabsTrigger>
        </TabsList>
        <TabsContent value="receber" className="mt-4">
          <Receber
            recebiveis={recebiveis}
            isPending={recebiveisQ.isPending}
            error={recebiveisQ.error}
            hoje={hoje}
            nomeEmpresa={nomeEmpresa}
          />
        </TabsContent>
        <TabsContent value="contratos" className="mt-4">
          <Contratos
            empresaId={empresaId}
            minhas={minhas}
            hoje={hoje}
            nomeEmpresa={nomeEmpresa}
          />
        </TabsContent>
        <TabsContent value="equipe" className="mt-4">
          <Equipe
            mes={mes}
            hoje={hoje}
            empresaId={empresaId}
            minhas={minhas}
            ganhos={ganhos}
            ganhosPending={ganhosQ.isPending}
            ganhosError={ganhosQ.error}
            nomeEmpresa={nomeEmpresa}
          />
        </TabsContent>
        <TabsContent value="formas" className="mt-4">
          <Formas
            empresaId={empresaId}
            minhas={minhas}
            hoje={hoje}
            nomeEmpresa={nomeEmpresa}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
