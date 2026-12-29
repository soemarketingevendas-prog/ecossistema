import { useState } from "react";

import { Cabecalho, Carregando, Cartao, Escolha, Falha, Vazio } from "@/components/base";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAcesso } from "@/lib/acesso";
import { dataSP } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import { useCobrancas, usePainelCrms } from "@/modulos/base/dados/crms";
import {
  ROTULO_SITUACAO,
  gereCrms,
  mexeValores,
  numerosDos,
  situacaoDo,
  uso,
  veValores,
  type Crm,
  type PainelCrms,
  type Situacao,
} from "@/modulos/base/regras/crms";

import { Implantacoes } from "@/modulos/base/telas/implantacao";

import { Cobrancas } from "./cobrancas";
import { Ficha } from "./ficha";
import { NovoCrm } from "./novo";
import { Padroes } from "./padroes";
import { Planos } from "./planos";

export const COR_SITUACAO: Record<Situacao, "secondary" | "destructive" | "outline"> = {
  ativo: "secondary",
  teste: "outline",
  atrasado: "destructive",
  suspenso: "outline",
  sem_plano: "outline",
};

/** Painel da SOE Sales: todos os CRMs, do grupo e vendidos. */
export function Crms() {
  const acesso = useAcesso();
  const q = usePainelCrms();
  const [novo, setNovo] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);
  const gere = gereCrms(acesso);
  const crm = q.data?.crms.find((c) => c.id === aberto);
  return (
    <div>
      <Cabecalho
        titulo="Clientes e CRMs"
        descricao="Todos os CRMs: os das empresas do grupo e os vendidos para clientes."
      >
        {gere && q.data && <Button onClick={() => setNovo(true)}>Novo CRM</Button>}
      </Cabecalho>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <>
          <Numeros painel={q.data} valores={veValores(acesso)} />
          <Tabs defaultValue="crms">
            <TabsList className="h-auto flex-wrap justify-start">
              <TabsTrigger value="crms">CRMs</TabsTrigger>
              <TabsTrigger value="implantacao">Implantação</TabsTrigger>
              {veValores(acesso) && <TabsTrigger value="cobrancas">Cobranças</TabsTrigger>}
              <TabsTrigger value="planos">Planos</TabsTrigger>
              {gere && <TabsTrigger value="padroes">Padrão por empresa</TabsTrigger>}
            </TabsList>
            <TabsContent value="crms" className="mt-4">
              <Lista painel={q.data} abrir={setAberto} />
            </TabsContent>
            <TabsContent value="implantacao" className="mt-4">
              <Implantacoes />
            </TabsContent>
            <TabsContent value="cobrancas" className="mt-4">
              <Cobrancas crms={q.data.crms} />
            </TabsContent>
            <TabsContent value="planos" className="mt-4">
              <Planos painel={q.data} editar={mexeValores(acesso)} />
            </TabsContent>
            <TabsContent value="padroes" className="mt-4">
              <Padroes padroes={q.data.padroes} />
            </TabsContent>
          </Tabs>
          {novo && <NovoCrm painel={q.data} abrir={setAberto} fechar={() => setNovo(false)} />}
          {crm && <Ficha key={crm.id} crm={crm} painel={q.data} fechar={() => setAberto(null)} />}
        </>
      )}
    </div>
  );
}

function Numeros({ painel, valores }: { painel: PainelCrms; valores: boolean }) {
  const hoje = dataSP(new Date());
  const mes = hoje.slice(0, 7);
  const q = useCobrancas(mes, null, valores);
  const n = numerosDos(painel.crms, q.data ?? [], mes, hoje);
  // Sem as cobranças, zero pareceria verdade.
  const dinheiro = (v: number) => (q.data ? fmtReais(v) : "—");
  const cartoes = [
    { nome: "Clientes ativos", valor: n.ativos, nota: `${n.emTeste} em teste` },
    { nome: "Atrasados", valor: n.atrasados, nota: `${n.suspensos} suspensos` },
    ...(valores
      ? [
          { nome: "Receita mensal", valor: fmtReais(n.mensal), nota: "sem teste e suspensos" },
          { nome: "Recebido no mês", valor: dinheiro(n.recebido), nota: "pagamentos marcados" },
          { nome: "Vencido e não pago", valor: dinheiro(n.vencido), nota: "de qualquer mês" },
        ]
      : []),
  ];
  return (
    <section aria-label="Números" className="mb-6 grid gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cartoes.map((c) => (
          <Cartao key={c.nome} className="min-w-0">
            <p className="text-sm text-muted-foreground">{c.nome}</p>
            <p className="mt-1 text-xl font-semibold break-words">{c.valor}</p>
            <p className="text-xs text-muted-foreground">{c.nota}</p>
          </Cartao>
        ))}
      </div>
      {q.isError && <Falha erro={q.error} />}
      {n.porMarca.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Clientes por empresa: {n.porMarca.map(([m, x]) => `${m} ${x}`).join(", ")}
        </p>
      )}
    </section>
  );
}

function Lista({ painel, abrir }: { painel: PainelCrms; abrir: (id: string) => void }) {
  const [tipo, setTipo] = useState("todos");
  const [busca, setBusca] = useState("");
  const hoje = dataSP(new Date());
  const termo = busca.trim().toLowerCase();
  // Clientes primeiro; dentro de cada tipo, a ordem que o banco mandou.
  const lista = painel.crms
    .filter(
      (c) =>
        (tipo === "todos" || c.tipo === tipo) &&
        `${c.nome} ${c.marca_nome}`.toLowerCase().includes(termo),
    )
    .sort((a, b) => a.tipo.localeCompare(b.tipo));
  const plano = (c: Crm) => painel.planos.find((p) => p.id === c.licenca?.plano_id);
  const nomes = (c: Crm) =>
    painel.modulos.filter((m) => c.modulos.includes(m.id)).map((m) => m.nome);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Buscar CRM"
          placeholder="Buscar por nome ou empresa"
          className="max-w-72 bg-card"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Escolha
          rotulo="Tipo de CRM"
          className="w-52"
          value={tipo}
          onChange={setTipo}
          opcoes={[
            { v: "todos", l: "Todos" },
            { v: "cliente", l: "Clientes (externos)" },
            { v: "propria", l: "Do grupo (internos)" },
          ]}
        />
      </div>
      {lista.length === 0 ? (
        <Vazio>Nenhum CRM encontrado.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {lista.map((c) => {
            const s = situacaoDo(c, hoje);
            const p = plano(c);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => abrir(c.id)}
                  className="grid w-full gap-1 rounded-lg border bg-card p-4 text-left hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 font-medium break-words">{c.nome}</span>
                    <Badge variant={COR_SITUACAO[s]}>{ROTULO_SITUACAO[s]}</Badge>
                  </span>
                  <span className="text-sm break-words text-muted-foreground">
                    {c.tipo === "cliente"
                      ? `Cliente da ${c.marca_nome}. Plano: ${p?.nome ?? "nenhum"}`
                      : "Empresa do grupo"}
                  </span>
                  <span className="text-sm break-words text-muted-foreground">
                    Módulos: {nomes(c).join(", ") || "nenhum"}. Usuários:{" "}
                    {p ? uso(c.usuarios, p.max_usuarios, c.licenca?.usuarios_extra) : c.usuarios}.
                    Canais: {p ? uso(c.canais, p.max_canais, c.licenca?.canais_extra) : c.canais}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
