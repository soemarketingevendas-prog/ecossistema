import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Campo, Escolha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { fmtDataHora } from "@/lib/formato";
import { banco, type Tarefa } from "@/modulos/crm/dados/empresa";
import { useArrastar } from "@/modulos/crm/telas/arrastar";
import { Coluna } from "@/modulos/crm/telas/coluna";

export type Situacao = "a_fazer" | "fazendo" | "feita";
export const COLUNAS: { v: Situacao; l: string }[] = [
  { v: "a_fazer", l: "A fazer" },
  { v: "fazendo", l: "Fazendo" },
  { v: "feita", l: "Feito" },
];
const DIAS_NO_FEITO = 30;

/** feita_em manda: a lista antiga marca só ela, e o banco/69 acerta a situação. */
export const situacaoDa = (t: Tarefa): Situacao =>
  t.feita_em ? "feita" : t.situacao === "fazendo" ? "fazendo" : "a_fazer";

interface Participante {
  tarefa_id: string;
  email: string;
}
interface Comentario {
  id: number;
  autor: string;
  texto: string;
  em: string;
}

function useGravarQuadro() {
  const qc = useQueryClient();
  return async (acao: Parameters<typeof executar>[0], ok?: string) => {
    const deu = await executar(acao, ok);
    await qc.invalidateQueries({ queryKey: ["crm"] });
    return deu;
  };
}

function useLer<T>(chave: unknown[], ler: () => PromiseLike<{ data: unknown; error: unknown }>) {
  return useQuery({
    queryKey: ["crm", "quadro-de-atividades", ...chave],
    queryFn: async () => {
      const { data, error } = await ler();
      if (error) throw error;
      return data as T;
    },
  });
}

/** As mesmas atividades da lista, em três colunas. Mover grava a situação; o banco decide quem pode. */
export function QuadroDeAtividades({
  lista,
  nomeDa,
}: {
  lista: Tarefa[];
  /** Nome da empresa, quando o quadro junta várias. */
  nomeDa?: (empresa: string) => string | undefined;
}) {
  const { email } = useAcesso();
  const gravar = useGravarQuadro();
  const [aberta, setAberta] = useState<string | null>(null);
  const empresas = [...new Set(lista.map((t) => t.empresa_id))].sort();
  const participantes = useLer<Participante[]>(["participantes", empresas], () =>
    banco.from("tarefa_participantes").select("tarefa_id,email").in("empresa_id", empresas),
  );
  const pessoasDa = (id: string) =>
    (participantes.data ?? []).filter((p) => p.tarefa_id === id).map((p) => p.email);

  const mover = (t: Tarefa, para: Situacao) =>
    gravar(() =>
      banco
        .from("tarefas")
        .update({
          situacao: para,
          feita_em: para === "feita" ? (t.feita_em ?? new Date().toISOString()) : null,
        })
        .eq("id", t.id)
        .select("id"),
    );
  const { arrasto, quadro, fantasma, pegar } = useArrastar((id, para) => {
    const t = lista.find((x) => x.id === id);
    if (t && situacaoDa(t) !== para) void mover(t, para as Situacao);
  });
  const levada = lista.find((t) => t.id === arrasto?.id);
  const ficha = lista.find((t) => t.id === aberta);
  const agora = Date.now();
  const corte = agora - DIAS_NO_FEITO * 86_400_000;

  return (
    <>
      <div ref={quadro} className="flex gap-3 overflow-x-auto pb-3">
        {COLUNAS.map((c) => {
          const itens = lista.filter(
            (t) =>
              situacaoDa(t) === c.v &&
              (c.v !== "feita" || new Date(t.feita_em ?? agora).getTime() >= corte),
          );
          return (
            <Coluna
              key={c.v}
              titulo={c.l}
              total={itens.length}
              etapa={c.v}
              alvo={arrasto?.sobre === c.v}
              vazio={c.v === "feita" ? "Nada feito nos últimos 30 dias." : "Nada aqui."}
            >
              {itens.map((t) => {
                const pessoas = pessoasDa(t.id).length;
                const atrasada =
                  c.v !== "feita" && !!t.vence_em && new Date(t.vence_em).getTime() < agora;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onPointerDown={(e) => pegar(t.id, e)}
                    onClick={() => setAberta(t.id)}
                    className={`w-full touch-manipulation rounded-md border bg-card p-3 text-left text-sm select-none ${levada?.id === t.id ? "opacity-40" : ""}`}
                  >
                    <span className="block font-medium break-words">{t.titulo}</span>
                    <span className="mt-1 block text-xs break-words text-muted-foreground">
                      {[
                        nomeDa?.(t.empresa_id),
                        t.contato?.nome,
                        t.responsavel !== email ? t.responsavel : null,
                        pessoas > 0 ? `+${pessoas} ${pessoas === 1 ? "pessoa" : "pessoas"}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {t.vence_em && (
                      <span
                        className={`mt-1 block text-xs ${atrasada ? "font-medium text-destructive" : "text-muted-foreground"}`}
                      >
                        {atrasada ? "Atrasada: " : ""}
                        {fmtDataHora(t.vence_em)}
                      </span>
                    )}
                  </button>
                );
              })}
            </Coluna>
          );
        })}
      </div>
      {levada && (
        <div
          ref={fantasma}
          aria-hidden
          className="pointer-events-none fixed top-0 left-0 z-50 -translate-x-full rounded-md border border-ring bg-card px-3 py-2 text-sm font-medium shadow-lg"
        >
          {levada.titulo}
        </div>
      )}
      {ficha && (
        <AtividadeAberta
          key={ficha.id}
          tarefa={ficha}
          pessoas={pessoasDa(ficha.id)}
          mover={(para) => void mover(ficha, para)}
          fechar={() => setAberta(null)}
        />
      )}
    </>
  );
}

function AtividadeAberta({
  tarefa: t,
  pessoas,
  mover,
  fechar,
}: {
  tarefa: Tarefa;
  pessoas: string[];
  mover: (para: Situacao) => void;
  fechar: () => void;
}) {
  const { email, pode } = useAcesso();
  const gravar = useGravarQuadro();
  // O banco repete estas regras; aqui é só para não mostrar botão que ele vai recusar.
  const dona =
    t.responsavel === email ||
    t.criada_por === email ||
    pode(t.empresa_id, "admin", "gestor_comercial");
  const [descricao, setDescricao] = useState(t.descricao ?? "");
  const [quem, setQuem] = useState("");
  const [texto, setTexto] = useState("");
  const equipe = useLer<string[]>(["equipe", t.empresa_id], () =>
    banco.rpc("equipe_da_tarefa", { p_empresa: t.empresa_id }),
  );
  const comentarios = useLer<Comentario[]>(["comentarios", t.id], () =>
    banco.from("tarefa_comentarios").select("id,autor,texto,em").eq("tarefa_id", t.id).order("em"),
  );
  const livres = (equipe.data ?? []).filter((p) => p !== t.responsavel && !pessoas.includes(p));
  const participar = (p: string, entra: boolean) =>
    gravar(
      () => banco.rpc("participar_da_tarefa", { p_tarefa: t.id, p_email: p, p_entra: entra }),
      entra ? "Pessoa incluída." : "Pessoa retirada.",
    );

  async function comentar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(() =>
      banco
        .from("tarefa_comentarios")
        .insert({ tarefa_id: t.id, empresa_id: t.empresa_id, autor: email, texto: texto.trim() })
        .select("id"),
    );
    if (ok) setTexto("");
  }

  return (
    <Janela
      titulo={t.titulo}
      descricao={[
        `Responsável: ${t.responsavel}`,
        t.vence_em ? `Prazo: ${fmtDataHora(t.vence_em)}` : null,
      ]
        .filter(Boolean)
        .join(" · ")}
      fechar={fechar}
    >
      <div className="grid gap-5 text-sm">
        <Campo rotulo="Mover para">
          <Escolha
            rotulo="Mover para"
            value={situacaoDa(t)}
            onChange={(v) => mover(v as Situacao)}
            opcoes={COLUNAS}
          />
        </Campo>

        <Campo rotulo="Descrição">
          {dona ? (
            <>
              <Textarea
                aria-label="Descrição"
                rows={3}
                maxLength={2000}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="justify-self-start"
                disabled={descricao === (t.descricao ?? "")}
                onClick={() =>
                  void gravar(
                    () =>
                      banco
                        .from("tarefas")
                        .update({ descricao: descricao.trim() || null })
                        .eq("id", t.id)
                        .select("id"),
                    "Descrição salva.",
                  )
                }
              >
                Salvar descrição
              </Button>
            </>
          ) : (
            <p className="break-words whitespace-pre-wrap text-muted-foreground">
              {t.descricao || "Sem descrição."}
            </p>
          )}
        </Campo>

        <section className="grid gap-2">
          <h3 className="font-medium">Participantes</h3>
          {pessoas.length === 0 ? (
            <p className="text-muted-foreground">Só o responsável.</p>
          ) : (
            <ul className="grid gap-1">
              {pessoas.map((p) => (
                <li key={p} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 break-words">{p}</span>
                  {(dona || p === email) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Tirar ${p}`}
                      onClick={() => void participar(p, false)}
                    >
                      Tirar
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {dona && livres.length > 0 && (
            <div className="flex gap-2">
              <Escolha
                rotulo="Incluir pessoa"
                className="min-w-0 flex-1"
                value={quem || "ninguem"}
                onChange={setQuem}
                opcoes={[
                  { v: "ninguem", l: "Escolha a pessoa" },
                  ...livres.map((p) => ({ v: p, l: p })),
                ]}
              />
              <Button
                type="button"
                variant="outline"
                disabled={!quem || quem === "ninguem"}
                onClick={() => void participar(quem, true).then((ok) => ok && setQuem(""))}
              >
                Incluir
              </Button>
            </div>
          )}
        </section>

        <section className="grid gap-2">
          <h3 className="font-medium">Comentários</h3>
          {(comentarios.data ?? []).length === 0 ? (
            <p className="text-muted-foreground">Nenhum comentário.</p>
          ) : (
            <ul className="grid gap-2">
              {(comentarios.data ?? []).map((c) => (
                <li key={c.id} className="rounded-md border p-2">
                  <p className="break-words whitespace-pre-wrap">{c.texto}</p>
                  <p className="text-xs break-words text-muted-foreground">
                    {c.autor} · {fmtDataHora(c.em)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={comentar} className="flex gap-2">
            <Input
              aria-label="Novo comentário"
              placeholder="Escreva um comentário"
              maxLength={2000}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
            <Button type="submit" variant="outline" disabled={!texto.trim()}>
              Comentar
            </Button>
          </form>
        </section>
      </div>
    </Janela>
  );
}
