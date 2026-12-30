import { useState, type ReactNode } from "react";

import { Cabecalho, Carregando, Escolha, Falha, SemPermissao, Vazio } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAcesso } from "@/lib/acesso";
import { fmtData } from "@/lib/formato";
import { useGravarCrm } from "@/modulos/base/dados/crms";
import { useImplantacoes, useMinhaImplantacao } from "@/modulos/base/dados/implantacao";
import { HistoricoDaFicha, TreinamentoNaFicha } from "@/modulos/base/telas/avisos-implantacao";
import { FormularioNaFicha, RespostasDoCliente } from "@/modulos/base/telas/formulario-implantacao";
import {
  GRUPOS,
  ROTULO_ANDAMENTO,
  ROTULO_ETAPA,
  DIAS_SEM_AVANCO,
  andamentoDa,
  diasSemAvanco,
  precisaDeAtencao,
  diasDesde,
  etapaAtual,
  grupoDa,
  nomeDaEtapa,
  resolvidas,
  telaDeImplantacao,
  travaDa,
  type Andamento,
  type Etapa,
  type Implantacao,
  type PainelDeImplantacao,
} from "@/modulos/base/regras/implantacao";

const COR_ANDAMENTO: Record<Andamento, "secondary" | "destructive" | "outline"> = {
  andando: "outline",
  parada: "destructive",
  concluida: "secondary",
};
const NINGUEM = "-";

function Barra({ etapas }: { etapas: Etapa[] }) {
  const feitas = resolvidas(etapas);
  return (
    <div className="grid gap-1">
      <Progress
        aria-label="Etapas resolvidas"
        value={etapas.length ? (feitas / etapas.length) * 100 : 0}
      />
      <span className="text-sm text-muted-foreground">
        {feitas} de {etapas.length} etapas
      </span>
    </div>
  );
}

function Grupos({ etapas, children }: { etapas: Etapa[]; children: (e: Etapa) => ReactNode }) {
  return (
    <div className="grid gap-4">
      {GRUPOS.map((g, k) => (
        <section key={g} aria-label={g} className="grid gap-2">
          <h4 className="text-sm font-semibold">{g}</h4>
          <ul className="grid gap-2">
            {etapas
              .filter((e) => grupoDa(e.n) === k + 1)
              .map((e) => (
                <li key={e.n} className="grid gap-1 rounded-lg border bg-card p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 font-medium break-words">{nomeDaEtapa(e.n)}</span>
                    <Badge variant={e.situacao === "feita" ? "secondary" : "outline"}>
                      {ROTULO_ETAPA[e.situacao]}
                    </Badge>
                  </div>
                  {children(e)}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

type Acao =
  | { tipo: "feita" | "nao_se_aplica"; n: number }
  | { tipo: "parar" }
  | { tipo: "liberar"; grupo: number };

/** As 16 etapas de um cliente, com marcar, responsáveis, parada e liberação. O banco confere cada gravação. */
export function FichaDeImplantacao({ i, painel }: { i: Implantacao; painel: PainelDeImplantacao }) {
  const gravar = useGravarCrm();
  const [acao, setAcao] = useState<Acao | null>(null);
  const marcar = (n: number, situacao: Etapa["situacao"], nota = "") =>
    gravar(
      "marcar_etapa",
      { p_empresa: i.empresa, p_numero: n, p_situacao: situacao, p_nota: nota || null },
      situacao === "pendente" ? "Etapa reaberta." : "Etapa marcada.",
    );
  const salvar = (p: object, ok: string) =>
    gravar("salvar_implantacao", { p_empresa: i.empresa, p }, ok);
  const liberar = (grupo: number, motivo: string) =>
    gravar(
      "liberar_grupo",
      { p_empresa: i.empresa, p_grupo: grupo, p_motivo: motivo || null },
      grupo > 1 ? "Grupo liberado." : "Liberação desfeita.",
    );
  const pessoas = (atual: string | null) => [
    { v: NINGUEM, l: "Ninguém" },
    ...[...new Set([...painel.pessoas, ...(atual ? [atual] : [])])].sort().map((p) => ({
      v: p,
      l: p,
    })),
  ];
  const responsavel = (campo: "responsavel" | "responsavel_cs", rotulo: string) => (
    <div className="grid gap-1">
      <span className="text-sm text-muted-foreground">{rotulo}</span>
      {painel.pessoas.length > 0 ? (
        <Escolha
          rotulo={rotulo}
          value={i[campo] ?? NINGUEM}
          onChange={(v) =>
            void salvar({ [campo]: v === NINGUEM ? null : v }, "Responsável trocado.")
          }
          opcoes={pessoas(i[campo])}
        />
      ) : (
        <span className="text-sm break-words">{i[campo] ?? "Ninguém"}</span>
      )}
    </div>
  );
  return (
    <div className="grid gap-4">
      <Barra etapas={i.etapas} />
      <div className="grid gap-3 sm:grid-cols-2">
        {responsavel("responsavel", "Responsável pela implantação")}
        {responsavel("responsavel_cs", "Responsável pelo acompanhamento (CS)")}
      </div>
      {i.concluida_em ? (
        <p className="text-sm">Concluída em {fmtData(i.concluida_em)}.</p>
      ) : i.parada_motivo ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 text-sm break-words">Parada: {i.parada_motivo}</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void salvar({ parada_motivo: null }, "Implantação retomada.")}
          >
            Retomar
          </Button>
        </div>
      ) : (
        <div>
          <Button size="sm" variant="outline" onClick={() => setAcao({ tipo: "parar" })}>
            Marcar como parada
          </Button>
        </div>
      )}
      {i.liberado_ate > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 text-sm break-words">
            Liberada antes da hora até {GRUPOS[i.liberado_ate - 1]}: {i.liberado_motivo}
          </p>
          {painel.libera && (
            <Button size="sm" variant="outline" onClick={() => void liberar(1, "")}>
              Desfazer liberação
            </Button>
          )}
        </div>
      ) : (
        painel.libera &&
        !i.concluida_em && (
          <Escolha
            rotulo="Liberar um grupo antes da hora"
            placeholder="Liberar um grupo antes da hora"
            className="max-w-80"
            value=""
            onChange={(v) => setAcao({ tipo: "liberar", grupo: Number(v) })}
            opcoes={GRUPOS.slice(1).map((g, k) => ({ v: String(k + 2), l: `Até ${g}` }))}
          />
        )
      )}
      <Grupos etapas={i.etapas}>
        {(e) => {
          const trava = e.situacao === "pendente" ? travaDa(i, e.n) : null;
          const nome = nomeDaEtapa(e.n);
          return (
            <>
              {e.sozinha && (
                <p className="text-sm text-muted-foreground">O sistema confere sozinho.</p>
              )}
              {e.nota && <p className="text-sm break-words">{e.nota}</p>}
              {e.n === 1 && <FormularioNaFicha i={i} />}
              {e.n === 15 && !trava && <TreinamentoNaFicha i={i} painel={painel} />}
              {e.por && (
                <p className="text-sm break-words text-muted-foreground">
                  {e.por}, {fmtData(e.em)}
                </p>
              )}
              {trava ? (
                <p className="text-sm text-muted-foreground">{trava}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {e.situacao === "pendente" && !e.sozinha && (
                    <Button
                      size="sm"
                      aria-label={`Marcar feita: ${nome}`}
                      onClick={() => setAcao({ tipo: "feita", n: e.n })}
                    >
                      Marcar feita
                    </Button>
                  )}
                  {e.situacao === "pendente" && e.n !== 16 && (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Não se aplica: ${nome}`}
                      onClick={() => setAcao({ tipo: "nao_se_aplica", n: e.n })}
                    >
                      Não se aplica
                    </Button>
                  )}
                  {e.por && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Desfazer: ${nome}`}
                      onClick={() => void marcar(e.n, "pendente")}
                    >
                      Desfazer
                    </Button>
                  )}
                </div>
              )}
            </>
          );
        }}
      </Grupos>
      <HistoricoDaFicha i={i} />
      {acao?.tipo === "parar" && (
        <Confirmar
          titulo="Marcar como parada"
          descricao="A implantação aparece destacada no painel até ser retomada."
          botao="Marcar como parada"
          campo="Motivo"
          aoConfirmar={(t) => salvar({ parada_motivo: t }, "Implantação marcada como parada.")}
          fechar={() => setAcao(null)}
        />
      )}
      {acao?.tipo === "liberar" && (
        <Confirmar
          titulo={`Liberar até ${GRUPOS[acao.grupo - 1]}`}
          descricao="As etapas abrem mesmo com o grupo anterior por terminar. A entrega continua pedindo todas as outras."
          botao="Liberar"
          campo="Motivo"
          aoConfirmar={(t) => liberar(acao.grupo, t)}
          fechar={() => setAcao(null)}
        />
      )}
      {(acao?.tipo === "feita" || acao?.tipo === "nao_se_aplica") && (
        <Confirmar
          titulo={nomeDaEtapa(acao.n)}
          descricao="A observação fica na ficha, só para a equipe."
          botao={acao.tipo === "feita" ? "Marcar feita" : "Marcar que não se aplica"}
          campo="Observação"
          campoObrigatorio={false}
          aoConfirmar={(t) => marcar(acao.n, acao.tipo, t)}
          fechar={() => setAcao(null)}
        />
      )}
    </div>
  );
}

/** A seção "Implantação" da ficha do cliente, no painel de CRMs. */
export function ImplantacaoDoCliente({ empresa }: { empresa: string }) {
  const q = useImplantacoes();
  const i = q.data?.implantacoes.find((x) => x.empresa === empresa);
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  if (!i) return <p className="text-sm text-muted-foreground">Sem ficha de implantação.</p>;
  return <FichaDeImplantacao i={i} painel={q.data} />;
}

/** Todas as implantações que a pessoa administra ou de que cuida. */
export function Implantacoes() {
  const q = useImplantacoes();
  const [situacao, setSituacao] = useState("todas");
  const [quem, setQuem] = useState("todos");
  const [aberta, setAberta] = useState<string | null>(null);
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  const todas = q.data.implantacoes;
  if (todas.length === 0) return <Vazio>Nenhuma implantação sob seus cuidados.</Vazio>;
  const agora = new Date();
  const pessoas = [
    ...new Set(todas.flatMap((i) => [i.responsavel, i.responsavel_cs]).filter((p) => p !== null)),
  ].sort();
  const lista = todas.filter(
    (i) =>
      (situacao === "todas" ||
        (situacao === "atencao" ? precisaDeAtencao(i, agora) : andamentoDa(i) === situacao)) &&
      (quem === "todos" || i.responsavel === quem || i.responsavel_cs === quem),
  );
  const i = todas.find((x) => x.empresa === aberta);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Escolha
          rotulo="Situação da implantação"
          className="w-52"
          value={situacao}
          onChange={setSituacao}
          opcoes={[
            { v: "todas", l: "Todas" },
            { v: "atencao", l: "Precisam de atenção" },
            ...(["andando", "parada", "concluida"] as const).map((v) => ({
              v,
              l: ROTULO_ANDAMENTO[v],
            })),
          ]}
        />
        <Escolha
          rotulo="Responsável"
          className="w-64"
          value={quem}
          onChange={setQuem}
          opcoes={[
            { v: "todos", l: "Todos os responsáveis" },
            ...pessoas.map((p) => ({ v: p, l: p })),
          ]}
        />
      </div>
      {lista.length === 0 ? (
        <Vazio>Nenhuma implantação com este filtro.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {lista.map((x) => {
            const a = andamentoDa(x);
            const atual = etapaAtual(x.etapas);
            return (
              <li key={x.empresa}>
                <button
                  type="button"
                  onClick={() => setAberta(x.empresa)}
                  className="grid w-full gap-2 rounded-lg border bg-card p-4 text-left hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 font-medium break-words">{x.nome}</span>
                    <Badge variant={COR_ANDAMENTO[a]}>{ROTULO_ANDAMENTO[a]}</Badge>
                  </span>
                  <Barra etapas={x.etapas} />
                  <span className="text-sm break-words text-muted-foreground">
                    {atual ? `Etapa atual: ${nomeDaEtapa(atual.n)}` : "Todas as etapas resolvidas"}
                    {x.parada_motivo && `. Motivo da parada: ${x.parada_motivo}`}
                  </span>
                  <span className="text-sm break-words text-muted-foreground">
                    Implantação: {x.responsavel ?? "ninguém"}. Acompanhamento:{" "}
                    {x.responsavel_cs ?? "ninguém"}.{" "}
                    {x.concluida_em
                      ? `Concluída em ${fmtData(x.concluida_em)}`
                      : `Começou há ${diasDesde(x.iniciada_em, agora)} dias`}
                  </span>
                  {diasSemAvanco(x, agora) >= DIAS_SEM_AVANCO && (
                    <span className="text-sm font-medium text-destructive">
                      Sem avanço há {diasSemAvanco(x, agora)} dias
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {i && (
        <Janela
          larga
          titulo={i.nome}
          descricao="Implantação do CRM em 16 etapas"
          fechar={() => setAberta(null)}
        >
          <FichaDeImplantacao i={i} painel={q.data} />
        </Janela>
      )}
    </div>
  );
}

/** O que a direção do cliente lê: o que já foi feito e o que falta. */
function SuaImplantacao({ empresa }: { empresa: string }) {
  const q = useMinhaImplantacao(empresa);
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  if (!q.data) return <Vazio>Esta empresa não tem implantação.</Vazio>;
  return (
    <div className="grid gap-4">
      <Barra etapas={q.data.etapas} />
      {q.data.concluida_em && (
        <p className="text-sm">Concluída em {fmtData(q.data.concluida_em)}.</p>
      )}
      <RespostasDoCliente f={q.data.formulario} />
      <Grupos etapas={q.data.etapas}>{() => null}</Grupos>
    </div>
  );
}

/** /marca/<empresa>/implantacao: o painel na SOE Sales, a própria ficha na empresa cliente. */
export function TelaDeImplantacao({ empresa }: { empresa: string }) {
  const tipo = telaDeImplantacao(empresa, useAcesso());
  if (!tipo) return <SemPermissao />;
  return tipo === "painel" ? (
    <div>
      <Cabecalho
        titulo="Implantação"
        descricao="As 16 etapas de cada cliente: em que ponto está, o que falta e quem cuida."
      />
      <Implantacoes />
    </div>
  ) : (
    <div>
      <Cabecalho
        titulo="Sua implantação"
        descricao="O que já foi feito no seu CRM e o que falta."
      />
      <SuaImplantacao empresa={empresa} />
    </div>
  );
}
