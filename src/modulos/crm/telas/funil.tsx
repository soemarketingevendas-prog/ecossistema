import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Cabecalho, Carregando, Escolha, Falha, SemPermissao, Vazio } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { fmtDataHora } from "@/lib/formato";
import { ETAPAS_INSTRUTOR, ROTULO_ETAPA_INSTRUTOR, VIA, rotulo } from "@/lib/rotulos";
import { haQuantoTempo, simplificar } from "@/lib/semana";
import {
  useFunis,
  useMoverEtapa,
  useNegocios,
  type FunilComEtapas,
  type Negocio,
} from "@/modulos/crm/dados/negocios";
import { impedimento, type Etapa } from "@/modulos/crm/regras/etapas";

import { useArrastar } from "./arrastar";
import { Coluna, corDaColuna } from "./coluna";
import { DetalheNegocio } from "./detalhe-negocio";
import { EditorFunil, NovoFunil } from "./editor-funil";
import { Foto } from "./empresa/comum";
import { FormAluno } from "./form-aluno";

export function Funil({ aba, trocarAba }: { aba: string; trocarAba: (v: string) => void }) {
  const { pode, ve, cuidaDoSensivel } = useAcesso();
  const [janela, setJanela] = useState<"aluno" | "novo-funil" | "editar-funil" | null>(null);
  const [escolhido, setEscolhido] = useState("");
  const funis = useFunis();
  const negocios = useNegocios();
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  if (!ve(VIA, "admin", "comercial", "suporte")) return <SemPermissao />;
  const principal = funis.data?.[0];
  const funil = funis.data?.find((f) => f.id === escolhido) ?? principal;
  const fechar = () => setJanela(null);
  const atualizar = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["funis"] }),
      qc.invalidateQueries({ queryKey: ["negocios"] }),
    ]);

  return (
    <div className="min-w-0">
      <Cabecalho titulo="Funil comercial" descricao="Alunos e instrutores por etapa.">
        {cuidaDoSensivel(VIA) && aba !== "instrutores" && funil && (
          <>
            <Button variant="outline" onClick={() => setJanela("novo-funil")}>
              Novo funil
            </Button>
            <Button variant="outline" onClick={() => setJanela("editar-funil")}>
              Editar funil
            </Button>
          </>
        )}
        {pode(VIA, "admin", "comercial") && aba !== "instrutores" && (
          <Button onClick={() => setJanela("aluno")}>Novo aluno</Button>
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
          {aba !== "instrutores" && funil && (funis.data?.length ?? 0) > 1 && (
            <Escolha
              rotulo="Funil"
              className="sm:w-56"
              value={funil.id}
              onChange={setEscolhido}
              opcoes={(funis.data ?? []).map((f) => ({ v: f.id, l: f.nome }))}
            />
          )}
        </div>
        <TabsContent value="alunos" className="mt-4 min-w-0">
          {funis.isPending ? (
            <Carregando />
          ) : funis.isError ? (
            <Falha erro={funis.error} />
          ) : funil ? (
            <Alunos key={funil.id} busca={busca} funis={funis.data} funil={funil} />
          ) : (
            <Vazio>Nenhum funil ativo na Via Direta.</Vazio>
          )}
        </TabsContent>
        <TabsContent value="instrutores" className="mt-4 min-w-0">
          <Instrutores busca={busca} />
        </TabsContent>
      </Tabs>
      {janela === "aluno" && (
        <FormAluno fechar={fechar} {...(funil && funil !== principal ? { funil } : {})} />
      )}
      {janela === "novo-funil" && (
        <NovoFunil
          empresa={VIA}
          modelos={[{ v: "via_direta", l: "Via Direta" }]}
          descricao="Ele começa com as mesmas etapas do modelo da Via Direta. Depois você muda como quiser."
          principal={principal}
          criado={setEscolhido}
          atualizar={atualizar}
          fechar={fechar}
        />
      )}
      {janela === "editar-funil" && funil && (
        <EditorFunil
          key={funil.id}
          funil={funil}
          principal={funil === principal}
          negocios={negocios.data}
          nomes={["aluno", "alunos"]}
          atualizar={atualizar}
          apagado={() => {
            setEscolhido("");
            fechar();
          }}
          fechar={fechar}
        />
      )}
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

function Alunos({
  busca,
  funis,
  funil,
}: {
  busca: string;
  funis: FunilComEtapas[];
  funil: FunilComEtapas;
}) {
  const q = useNegocios();
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  return <Quadro busca={busca} funis={funis} funil={funil} negocios={q.data} />;
}

function Quadro({
  busca,
  funis,
  funil,
  negocios,
}: {
  busca: string;
  funis: FunilComEtapas[];
  funil: FunilComEtapas;
  negocios: Negocio[];
}) {
  const { email, pode } = useAcesso();
  const [aberto, setAberto] = useState<string | null>(null);
  const [perda, setPerda] = useState<{ negocio: Negocio; destino: Etapa } | null>(null);
  const mover = useMoverEtapa();
  const { arrasto, quadro, fantasma, pegar } = useArrastar((id, etapa) => {
    const n = negocios.find((x) => x.id === id);
    const destino = funil.etapas.find((e) => e.id === etapa);
    if (!n || !destino || destino.id === n.etapa_id) return;
    const motivo = impede(n, destino);
    if (motivo) toast.error(motivo);
    else if (destino.tipo === "perdido") setPerda({ negocio: n, destino });
    else void mover(n.id, destino);
  });
  const podeArrastar = pode(VIA, "admin", "gestor_comercial", "comercial", "suporte");
  function impede(n: Negocio, destino: Etapa) {
    const meu =
      pode(VIA, "admin", "gestor_comercial", "suporte") ||
      (pode(VIA, "comercial") && n.responsavel === email);
    return impedimento(n.etapa, destino, funil.etapas, meu);
  }

  const doFunil = negocios.filter((n) => n.funil_id === funil.id);
  const visiveis = doFunil.filter((n) =>
    combina(busca, n.contato.nome, n.contato.cidade, n.contato.telefone, n.contato.email),
  );
  const negocio = doFunil.find((n) => n.id === aberto);
  const levado = doFunil.find((n) => n.id === arrasto?.id);
  const agora = new Date();

  return (
    <>
      {podeArrastar && (
        <p className="mb-3 text-sm text-muted-foreground">
          Arraste o aluno para outra etapa. No celular, segure o cartão antes de arrastar.
        </p>
      )}
      <div ref={quadro} className="flex gap-3 overflow-x-auto pb-3">
        {funil.etapas.map((e, i) => {
          const itens = visiveis.filter((n) => n.etapa_id === e.id);
          return (
            <Coluna
              key={e.id}
              titulo={e.nome}
              total={itens.length}
              cor={corDaColuna(e.tipo, i)}
              etapa={e.id}
              alvo={arrasto?.sobre === e.id}
              apagada={
                levado !== undefined && levado.etapa_id !== e.id && impede(levado, e) !== null
              }
              vazio="Ninguém aqui."
            >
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
                    {...(podeArrastar ? { onPointerDown: (ev) => pegar(n.id, ev) } : {})}
                    className={`grid w-full min-w-0 grid-cols-1 ${podeArrastar ? "cursor-grab select-none [-webkit-touch-callout:none]" : "cursor-pointer"} gap-1.5 rounded-md border bg-card p-3 text-left text-sm hover:border-ring ${levado?.id === n.id ? "opacity-40" : ""}`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Foto nome={c.nome} className="size-8" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{c.nome}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[c.cidade, c.bairro].filter(Boolean).join(", ") || "Sem cidade"}
                        </span>
                      </span>
                    </span>
                    {c.aluno?.categoria && (
                      <span className="flex min-w-0 flex-wrap gap-1">
                        <span className="rounded border px-1.5 py-0.5 text-xs text-muted-foreground">
                          Categoria {c.aluno.categoria}
                        </span>
                      </span>
                    )}
                    <span className="min-w-0 truncate text-xs text-muted-foreground">
                      {n.responsavel ?? "Sem responsável"}
                    </span>
                    {n.proximo_contato && n.situacao === "aberto" && (
                      <span
                        className={`min-w-0 text-xs ${atrasado ? "font-semibold text-destructive" : ""}`}
                      >
                        {atrasado ? "Contato atrasado: " : "Contato: "}
                        {fmtDataHora(n.proximo_contato)}
                      </span>
                    )}
                    <span className="min-w-0 text-xs text-muted-foreground">
                      Nesta etapa {haQuantoTempo(n.etapa_desde, agora)}
                    </span>
                  </button>
                );
              })}
            </Coluna>
          );
        })}
      </div>
      {levado && (
        <div
          ref={fantasma}
          aria-hidden
          className="pointer-events-none fixed top-0 left-0 z-50 -translate-x-full rounded-md border border-ring bg-card px-3 py-2 text-sm font-medium shadow-lg"
        >
          {levado.contato.nome}
        </div>
      )}
      {perda && (
        <Confirmar
          titulo={`Marcar ${perda.negocio.contato.nome} como perdido`}
          descricao="O motivo ajuda a entender por que as vendas não fecham."
          campo="Motivo da perda"
          botao="Marcar como perdido"
          fechar={() => setPerda(null)}
          aoConfirmar={(motivo) => mover(perda.negocio.id, perda.destino, motivo)}
        />
      )}
      {negocio && (
        <DetalheNegocio
          key={negocio.id}
          negocio={negocio}
          funis={funis}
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
      {ETAPAS_INSTRUTOR.map((e, i) => {
        const itens = visiveis.filter((x) => x.etapa === e);
        return (
          <Coluna
            key={e}
            titulo={rotulo(ROTULO_ETAPA_INSTRUTOR, e)}
            total={itens.length}
            cor={corDaColuna(e === "ativo" ? "ganho" : e === "inativo" ? "perdido" : "aberta", i)}
            vazio="Ninguém aqui."
          >
            {itens.map((x) => (
              <Link
                key={x.id}
                to="/instrutores/$id"
                params={{ id: x.id }}
                className="grid w-full min-w-0 grid-cols-1 gap-1.5 rounded-md border bg-card p-3 text-left text-sm hover:border-ring"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Foto nome={x.nome} className="size-8" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{x.nome}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {x.cidade || "Sem cidade"}
                    </span>
                  </span>
                </span>
                {x.categorias.length > 0 && (
                  <span className="flex min-w-0 flex-wrap gap-1">
                    <span className="rounded border px-1.5 py-0.5 text-xs text-muted-foreground">
                      Categoria {x.categorias.join(" e ")}
                    </span>
                  </span>
                )}
              </Link>
            ))}
          </Coluna>
        );
      })}
    </div>
  );
}
