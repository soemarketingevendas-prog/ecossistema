import { useState, type FormEvent } from "react";

import { Cabecalho, Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { dataSP, deInputLocal, fmtDataHora } from "@/lib/formato";
import {
  banco,
  useEscolhaDeContato,
  useGravar,
  useTarefasDa,
  type Tarefa,
} from "@/modulos/crm/dados/empresa";

function grupo(t: Tarefa, agora: Date): string {
  if (t.feita_em) return "Feitas";
  if (!t.vence_em) return "Sem data";
  if (new Date(t.vence_em) < agora) return "Atrasadas";
  return dataSP(new Date(t.vence_em)) === dataSP(agora) ? "Hoje" : "Próximas";
}

export function Tarefas({ empresa }: { empresa: string }) {
  const { email, pode } = useAcesso();
  const q = useTarefasDa(empresa);
  const gravar = useGravar(empresa);
  const [nova, setNova] = useState(false);
  const agora = new Date();
  const podeMexer = pode(
    empresa,
    "admin",
    "comercial",
    "suporte",
    "financeiro",
    "cs",
    "social_media",
    "trafego",
    "treinador",
    "gestor_crm",
  );
  return (
    <div>
      <Cabecalho titulo="Tarefas" descricao="O que precisa ser feito, por prazo.">
        {podeMexer && <Button onClick={() => setNova(true)}>Nova tarefa</Button>}
      </Cabecalho>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <Vazio>Nenhuma tarefa.</Vazio>
      ) : (
        <div className="grid gap-6">
          {["Atrasadas", "Hoje", "Próximas", "Sem data", "Feitas"].map((nome) => {
            const itens = q.data.filter((t) => grupo(t, agora) === nome);
            if (itens.length === 0) return null;
            return (
              <section key={nome}>
                <h2
                  className={`mb-2 text-sm font-semibold ${nome === "Atrasadas" ? "text-destructive" : ""}`}
                >
                  {nome} ({itens.length})
                </h2>
                <ul className="divide-y rounded-lg border bg-card">
                  {itens.map((t) => (
                    <li key={t.id}>
                      <label
                        className={`flex items-start gap-3 px-4 py-3 text-sm ${podeMexer ? "cursor-pointer" : ""}`}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 size-5 accent-foreground"
                          disabled={!podeMexer}
                          checked={t.feita_em !== null}
                          onChange={() =>
                            void gravar(
                              () =>
                                banco
                                  .from("tarefas")
                                  .update({ feita_em: t.feita_em ? null : agora.toISOString() })
                                  .eq("id", t.id)
                                  .select("id"),
                              t.feita_em ? "Tarefa reaberta." : "Tarefa feita.",
                            )
                          }
                        />
                        <span className="min-w-0">
                          <span
                            className={`block font-medium ${t.feita_em ? "text-muted-foreground line-through" : ""}`}
                          >
                            {t.titulo}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {[
                              t.contato?.nome,
                              t.vence_em ? fmtDataHora(t.vence_em) : null,
                              t.responsavel && t.responsavel !== email ? t.responsavel : null,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {nova && <NovaTarefa empresa={empresa} fechar={() => setNova(false)} />}
    </div>
  );
}

export function NovaTarefa({
  empresa,
  contato: fixo,
  fechar,
}: {
  empresa: string;
  contato?: string;
  fechar: () => void;
}) {
  const { email } = useAcesso();
  const gravar = useGravar(empresa);
  const contatos = useEscolhaDeContato(empresa);
  const [titulo, setTitulo] = useState("");
  const [vence, setVence] = useState("");
  const [contato, setContato] = useState(fixo ?? "nenhum");
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () =>
        banco
          .from("tarefas")
          .insert({
            empresa_id: empresa,
            titulo: titulo.trim(),
            vence_em: deInputLocal(vence),
            contato_id: contato === "nenhum" ? null : contato,
            responsavel: email,
            feita_em: null,
          })
          .select("id"),
      "Tarefa criada.",
    );
    if (ok) fechar();
  }
  return (
    <Janela titulo="Nova tarefa" descricao="Ela fica no seu nome." fechar={fechar}>
      <form onSubmit={salvar} className="grid gap-4">
        <Campo rotulo="O que fazer">
          <Input
            aria-label="O que fazer"
            maxLength={200}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Prazo">
          <Input
            type="datetime-local"
            aria-label="Prazo"
            value={vence}
            onChange={(e) => setVence(e.target.value)}
          />
        </Campo>
        {!fixo && contatos !== null && (
          <Campo rotulo="Contato">
            <Escolha
              rotulo="Contato"
              value={contato}
              onChange={setContato}
              opcoes={[
                { v: "nenhum", l: "Sem contato" },
                ...contatos.map((c) => ({ v: c.id, l: c.nome })),
              ]}
            />
          </Campo>
        )}
        <Button type="submit" className="justify-self-end" disabled={!titulo.trim()}>
          Criar tarefa
        </Button>
      </form>
    </Janela>
  );
}
