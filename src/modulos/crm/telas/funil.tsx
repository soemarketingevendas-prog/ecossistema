import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import { Cabecalho, Carregando, Falha, SemPermissao } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { fmtDataHora } from "@/lib/formato";
import { ETAPAS_INSTRUTOR, ROTULO_ETAPA_INSTRUTOR, VIA, rotulo } from "@/lib/rotulos";
import { haQuantoTempo, simplificar } from "@/lib/semana";
import { useEtapas, useNegocios } from "@/modulos/crm/dados/negocios";

import { FormAluno } from "./form-aluno";
import { DetalheNegocio } from "./detalhe-negocio";

export function Funil({ aba, trocarAba }: { aba: string; trocarAba: (v: string) => void }) {
  const { pode } = useAcesso();
  const [novo, setNovo] = useState(false);
  const [busca, setBusca] = useState("");
  if (!pode(VIA, "admin", "comercial", "suporte")) return <SemPermissao />;

  return (
    <div>
      <Cabecalho titulo="Funil comercial" descricao="Alunos e instrutores por etapa.">
        {pode(VIA, "admin", "comercial") && aba !== "instrutores" && (
          <Button onClick={() => setNovo(true)}>Novo aluno</Button>
        )}
      </Cabecalho>
      <Tabs value={aba} onValueChange={trocarAba}>
        <div className="flex flex-wrap items-center gap-3">
          <TabsList>
            <TabsTrigger value="alunos">Alunos</TabsTrigger>
            <TabsTrigger value="instrutores">Instrutores</TabsTrigger>
          </TabsList>
          <Input
            type="search"
            aria-label="Buscar no funil"
            placeholder="Buscar por nome, cidade ou telefone"
            className="w-full bg-card sm:w-72"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        <TabsContent value="alunos" className="mt-4">
          <Alunos busca={busca} />
        </TabsContent>
        <TabsContent value="instrutores" className="mt-4">
          <Instrutores busca={busca} />
        </TabsContent>
      </Tabs>
      {novo && <FormAluno fechar={() => setNovo(false)} />}
    </div>
  );
}

function combina(busca: string, ...campos: (string | null)[]): boolean {
  const b = simplificar(busca);
  if (!b) return true;
  const numeros = b.replace(/\D/g, "");
  return campos.some(
    (c) =>
      simplificar(c).includes(b) ||
      (numeros.length >= 4 && (c ?? "").replace(/\D/g, "").includes(numeros)),
  );
}

function Coluna({
  titulo,
  total,
  children,
}: {
  titulo: string;
  total: number;
  children: ReactNode;
}) {
  return (
    <section className="w-64 shrink-0 rounded-lg border bg-muted/50 p-2" aria-label={titulo}>
      <h2 className="flex items-center justify-between px-1 pb-2 text-sm font-semibold">
        <span>{titulo}</span>
        <span className="text-muted-foreground">{total}</span>
      </h2>
      <div className="grid gap-2">
        {total === 0 ? (
          <p className="px-1 pb-1 text-xs text-muted-foreground">Ninguém aqui.</p>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

function Alunos({ busca }: { busca: string }) {
  const [aberto, setAberto] = useState<string | null>(null);
  const etapas = useEtapas();
  const q = useNegocios();
  if (q.isPending || etapas.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  if (etapas.isError) return <Falha erro={etapas.error} />;
  const visiveis = q.data.filter((n) =>
    combina(busca, n.contato.nome, n.contato.cidade, n.contato.telefone, n.contato.email),
  );
  const negocio = q.data.find((n) => n.id === aberto);
  const agora = new Date();

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-3">
        {etapas.data.map((e) => {
          const itens = visiveis.filter((n) => n.etapa_id === e.id);
          return (
            <Coluna key={e.id} titulo={e.nome} total={itens.length}>
              {itens.map((n) => {
                const c = n.contato;
                const atrasado =
                  n.situacao === "aberto" &&
                  n.proximo_contato !== null &&
                  new Date(n.proximo_contato) < agora;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setAberto(n.id)}
                    className="rounded-md border bg-card p-3 text-left text-sm hover:border-ring"
                  >
                    <p className="font-medium">{c.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      {[c.cidade, c.bairro].filter(Boolean).join(", ") || "Sem cidade"}
                      {c.aluno?.categoria ? `, categoria ${c.aluno.categoria}` : ""}
                    </p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {n.responsavel ?? "Sem responsável"}
                    </p>
                    <p className="mt-1 text-xs">
                      Nesta etapa {haQuantoTempo(n.etapa_desde, agora)}
                    </p>
                    {n.proximo_contato && n.situacao === "aberto" && (
                      <p
                        className={`mt-1 text-xs ${atrasado ? "font-semibold text-destructive" : ""}`}
                      >
                        {atrasado ? "Contato atrasado: " : "Contato: "}
                        {fmtDataHora(n.proximo_contato)}
                      </p>
                    )}
                  </button>
                );
              })}
            </Coluna>
          );
        })}
      </div>
      {negocio && (
        <DetalheNegocio
          key={negocio.id}
          negocio={negocio}
          etapas={etapas.data}
          fechar={() => setAberto(null)}
        />
      )}
    </>
  );
}

function Instrutores({ busca }: { busca: string }) {
  const q = useQuery({
    queryKey: ["instrutores"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutores")
        .select("id,nome,cidade,bairros,categorias,etapa")
        .eq("empresa_id", VIA)
        .order("nome")
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  const visiveis = q.data.filter((i) => combina(busca, i.nome, i.cidade));
  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {ETAPAS_INSTRUTOR.map((e) => {
        const itens = visiveis.filter((i) => i.etapa === e);
        return (
          <Coluna key={e} titulo={rotulo(ROTULO_ETAPA_INSTRUTOR, e)} total={itens.length}>
            {itens.map((i) => (
              <Link
                key={i.id}
                to="/instrutores/$id"
                params={{ id: i.id }}
                className="rounded-md border bg-card p-3 text-sm hover:border-ring"
              >
                <p className="font-medium">{i.nome}</p>
                <p className="text-xs text-muted-foreground">
                  {i.cidade}
                  {i.categorias.length > 0 ? `, categoria ${i.categorias.join(" e ")}` : ""}
                </p>
              </Link>
            ))}
          </Coluna>
        );
      })}
    </div>
  );
}
