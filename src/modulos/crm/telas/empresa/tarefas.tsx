import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Cabecalho, Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso, type Perfil } from "@/lib/acesso";
import { dataSP, deInputLocal, fmtDataHora } from "@/lib/formato";
import {
  banco,
  useEscolhaDeContato,
  useGravar,
  useTarefasDe,
  type Tarefa,
} from "@/modulos/crm/dados/empresa";
import { telasDa } from "@/modulos/crm/regras/menu";
import { QuadroDeAtividades } from "@/modulos/crm/telas/empresa/quadro-de-atividades";

function grupo(t: Tarefa, agora: Date): string {
  if (t.feita_em) return "Feitas";
  if (!t.vence_em) return "Sem data";
  if (new Date(t.vence_em) < agora) return "Atrasadas";
  return dataSP(new Date(t.vence_em)) === dataSP(agora) ? "Hoje" : "Próximas";
}

const MEXE: Perfil[] = [
  "admin",
  "comercial",
  "suporte",
  "financeiro",
  "cs",
  "social_media",
  "trafego",
  "treinador",
  "gestor_crm",
];
const TODAS = "todas";
const VISAO = "atividades-em-quadro";
function visaoLembrada() {
  try {
    return localStorage.getItem(VISAO) === "1";
  } catch {
    return false;
  }
}

/** O painel de atividades. Dentro da empresa abre com as dela; no grupo, com as da pessoa em todas. */
export function Tarefas({ empresa }: { empresa?: string }) {
  const acesso = useAcesso();
  const { email, pode } = acesso;
  const [onde, setOnde] = useState(empresa ?? TODAS);
  const [quem, setQuem] = useState(empresa ? "todos" : "eu");
  const [nova, setNova] = useState(false);
  const [emQuadro, setEmQuadro] = useState(visaoLembrada);
  function trocarVisao() {
    setEmQuadro(!emQuadro);
    try {
      localStorage.setItem(VISAO, emQuadro ? "0" : "1");
    } catch {
      // Navegador sem armazenamento: a escolha vale só até recarregar.
    }
  }
  const tem = (id: string, tela: string) => telasDa(id, acesso).some((t) => t.tela === tela);
  const minhas = acesso.empresas.filter((e) => e.id === empresa || tem(e.id, "tarefas"));
  const q = useTarefasDe(onde === TODAS ? minhas.map((e) => e.id) : [onde]);
  const agora = new Date();
  const deOutros = q.data.some((t) => t.responsavel !== email);
  const lista = q.data.filter((t) => quem === "todos" || t.responsavel === email);
  return (
    <div>
      <Cabecalho titulo="Atividades" descricao="O que precisa ser feito, por prazo.">
        <Button variant="outline" onClick={trocarVisao}>
          {emQuadro ? "Ver em lista" : "Ver em quadro"}
        </Button>
        {onde !== TODAS && pode(onde, ...MEXE) && (
          <Button onClick={() => setNova(true)}>Nova tarefa</Button>
        )}
      </Cabecalho>
      {(minhas.length > 1 || deOutros) && (
        <div className="mb-4 grid gap-2 sm:flex">
          {minhas.length > 1 && (
            <Escolha
              rotulo="Empresa"
              className="bg-card sm:w-60"
              value={onde}
              onChange={setOnde}
              opcoes={[
                { v: TODAS, l: "Todas as minhas empresas" },
                ...minhas.map((e) => ({ v: e.id, l: e.nome })),
              ]}
            />
          )}
          {deOutros && (
            <Escolha
              rotulo="De quem"
              className="bg-card sm:w-48"
              value={quem}
              onChange={setQuem}
              opcoes={[
                { v: "eu", l: "Só as minhas" },
                { v: "todos", l: "De toda a equipe" },
              ]}
            />
          )}
        </div>
      )}
      {q.isPending ? (
        <Carregando />
      ) : q.error ? (
        <Falha erro={q.error} />
      ) : lista.length === 0 ? (
        <Vazio>Nenhuma atividade.</Vazio>
      ) : emQuadro ? (
        <QuadroDeAtividades
          lista={lista}
          {...(onde === TODAS && { nomeDa: (id) => minhas.find((e) => e.id === id)?.nome })}
        />
      ) : (
        <div className="grid gap-6">
          {["Atrasadas", "Hoje", "Próximas", "Sem data", "Feitas"].map((nome) => {
            const itens = lista.filter((t) => grupo(t, agora) === nome);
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
                    <li key={t.id} className="flex items-center justify-between gap-2">
                      <LinhaDaTarefa
                        empresa={t.empresa_id}
                        tarefa={t}
                        podeMexer={pode(t.empresa_id, ...MEXE)}
                        {...(onde === TODAS && {
                          onde: minhas.find((e) => e.id === t.empresa_id)?.nome,
                        })}
                      />
                      {t.parte_id && tem(t.empresa_id, "clientes") && (
                        <Button asChild variant="ghost" className="mr-2 shrink-0">
                          <Link
                            to="/marca/$marcaId/$tela"
                            params={{ marcaId: t.empresa_id, tela: "clientes" }}
                          >
                            Ver cliente
                          </Link>
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {nova && <NovaTarefa empresa={onde} fechar={() => setNova(false)} />}
    </div>
  );
}

export function LinhaDaTarefa({
  empresa,
  tarefa: t,
  podeMexer,
  onde,
}: {
  empresa: string;
  tarefa: Tarefa;
  podeMexer: boolean;
  /** Nome da empresa, quando a lista junta várias. */
  onde?: string | undefined;
}) {
  const { email } = useAcesso();
  const gravar = useGravar(empresa);
  return (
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
                .update({ feita_em: t.feita_em ? null : new Date().toISOString() })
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
            onde,
            t.contato?.nome,
            t.vence_em ? fmtDataHora(t.vence_em) : null,
            t.responsavel && t.responsavel !== email ? t.responsavel : null,
          ]
            .filter(Boolean)
            .join(", ")}
        </span>
      </span>
    </label>
  );
}

export function NovaTarefa({
  empresa,
  contato: fixo,
  negocio,
  fechar,
}: {
  empresa: string;
  contato?: string;
  /** Liga a tarefa à oportunidade, além do contato. */
  negocio?: string;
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
            negocio_id: negocio ?? null,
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
