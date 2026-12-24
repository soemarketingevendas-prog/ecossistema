import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import {
  Cabecalho,
  Campo,
  Carregando,
  Cartao,
  Escolha,
  Falha,
  SemPermissao,
  Vazio,
} from "@/components/base";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { agendaDoDia } from "@/lib/agenda";
import { executar } from "@/lib/executar";
import { dataSP, diaSemana, fmtData, fmtHora, iniciais, instanteSP, somarDias } from "@/lib/formato";
import { DIAS, ROTULO_CAMBIO, VIA, rotulo } from "@/lib/rotulos";

export const Route = createFileRoute("/_authenticated/encontrar-instrutor")({
  head: () => ({ meta: [{ title: "Encontrar instrutor — Via Direta" }] }),
  component: Encontrar,
});

interface Filtro {
  cidade: string;
  categoria: string;
  cambio: string;
  bairro: string;
}

function Encontrar() {
  const { pode } = useAcesso();
  if (!pode(VIA, "admin", "comercial", "suporte")) return <SemPermissao />;
  return <Busca />;
}

function Busca() {
  const [leadId, setLeadId] = useState("");
  const [f, setF] = useState<Filtro>({ cidade: "", categoria: "", cambio: "tanto_faz", bairro: "" });
  const [busca, setBusca] = useState<Filtro | null>(null);
  const [agenda, setAgenda] = useState<{ id: string; nome: string } | null>(null);
  const [registrada, setRegistrada] = useState(false);

  const alunos = useQuery({
    queryKey: ["leads", "para-busca"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leads")
        .select("id,nome,cidade,bairro,categoria,cambio,modelos,horarios")
        .eq("marca_id", VIA)
        .neq("etapa", "perdido")
        .order("nome")
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const aluno = alunos.data?.find((l) => l.id === leadId);

  const resultado = useQuery({
    queryKey: ["buscar-instrutores", busca],
    enabled: busca !== null,
    queryFn: async () => {
      if (!busca) return [];
      const { data, error } = await supabase.rpc("buscar_instrutores", {
        p_cidade: busca.cidade,
        p_categoria: busca.categoria,
        p_cambio: busca.cambio || "tanto_faz",
        ...(busca.bairro ? { p_bairro: busca.bairro } : {}),
      });
      if (error) throw error;
      return data;
    },
  });

  function buscar(filtro: Filtro) {
    setRegistrada(false);
    const limpo = { ...filtro, cidade: filtro.cidade.trim(), bairro: filtro.bairro.trim() };
    setBusca(limpo.cidade && limpo.categoria ? limpo : null);
  }

  function escolherAluno(id: string) {
    setLeadId(id);
    const l = alunos.data?.find((x) => x.id === id);
    if (!l) return;
    const novo = {
      cidade: l.cidade ?? "",
      categoria: l.categoria ?? "",
      cambio: l.cambio ?? "tanto_faz",
      bairro: l.bairro ?? "",
    };
    setF(novo);
    buscar(novo);
  }

  async function registrarProcura() {
    if (!busca) return;
    const ok = await executar(
      () =>
        supabase.from("procura_sem_instrutor").insert({
          marca_id: VIA,
          lead_id: leadId || null,
          cidade: busca.cidade,
          categoria: busca.categoria,
          cambio: busca.cambio,
        }),
      "Procura registrada.",
    );
    if (ok) setRegistrada(true);
  }

  return (
    <div>
      <Cabecalho
        titulo="Encontrar instrutor"
        descricao="Os filtros já vêm preenchidos com o que o aluno pediu no cadastro."
      />
      <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Cartao className="grid gap-4">
          <Campo rotulo="Aluno">
            {alunos.isError ? (
              <Falha erro={alunos.error} />
            ) : (
              <Escolha
                rotulo="Aluno"
                value={leadId}
                onChange={escolherAluno}
                placeholder={
                  alunos.isPending
                    ? "Carregando…"
                    : alunos.data.length === 0
                      ? "Nenhum aluno cadastrado"
                      : "Escolha o aluno"
                }
                disabled={!alunos.data || alunos.data.length === 0}
                opcoes={(alunos.data ?? []).map((l) => ({ v: l.id, l: l.nome }))}
              />
            )}
            {aluno && (aluno.modelos || aluno.horarios) && (
              <p className="text-xs text-muted-foreground">
                {[aluno.modelos && `Prefere ${aluno.modelos}`, aluno.horarios]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
          </Campo>
          <Campo rotulo="Cidade">
            <Input
              aria-label="Cidade"
              value={f.cidade}
              maxLength={100}
              onChange={(e) => setF({ ...f, cidade: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Bairro, para ordenar">
            <Input
              aria-label="Bairro, para ordenar"
              value={f.bairro}
              maxLength={100}
              onChange={(e) => setF({ ...f, bairro: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Categoria">
            <Escolha
              rotulo="Categoria"
              value={f.categoria}
              onChange={(v) => setF({ ...f, categoria: v })}
              opcoes={["A", "B", "A+B"].map((c) => ({ v: c, l: c }))}
            />
          </Campo>
          <Campo rotulo="Câmbio">
            <Escolha
              rotulo="Câmbio"
              value={f.cambio}
              onChange={(v) => setF({ ...f, cambio: v })}
              opcoes={Object.entries(ROTULO_CAMBIO).map(([v, l]) => ({ v, l }))}
            />
          </Campo>
          <Button disabled={!f.cidade.trim() || !f.categoria} onClick={() => buscar(f)}>
            Buscar
          </Button>
        </Cartao>

        <div className="grid gap-3">
          {!busca ? (
            <Vazio>Escolha um aluno ou informe cidade e categoria para buscar.</Vazio>
          ) : resultado.isPending ? (
            <Carregando />
          ) : resultado.isError ? (
            <Falha erro={resultado.error} />
          ) : resultado.data.length === 0 ? (
            <Vazio>
              <p>Nenhum instrutor credenciado encontrado em {busca.cidade} para este pedido.</p>
              {registrada ? (
                <p className="mt-3 font-medium text-foreground">Procura registrada.</p>
              ) : (
                <Button className="mt-4" onClick={() => void registrarProcura()}>
                  Registrar procura
                </Button>
              )}
            </Vazio>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {resultado.data.length === 1
                  ? "1 instrutor credenciado"
                  : `${resultado.data.length} instrutores credenciados`}{" "}
                em {busca.cidade}
              </p>
              {resultado.data.map((i) => (
                <Cartao key={i.id}>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                    {i.foto_url ? (
                      <img
                        src={i.foto_url}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold">
                        {iniciais(i.nome)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{i.nome}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {i.bairros.join(", ") || i.cidade}
                        {i.no_bairro ? " · mesmo bairro" : ""}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm">
                    <span className="font-semibold">
                      {i.nota === null ? "Sem avaliação" : String(i.nota).replace(".", ",")}
                    </span>{" "}
                    · {i.categorias.join(" e ")}
                  </p>
                  <Veiculos lista={i.veiculos} />
                  <Button
                    variant="outline"
                    className="mt-3"
                    onClick={() => setAgenda({ id: i.id, nome: i.nome })}
                  >
                    Ver agenda
                  </Button>
                </Cartao>
              ))}
            </>
          )}
        </div>
      </div>
      {agenda && <Agenda instrutor={agenda} fechar={() => setAgenda(null)} />}
    </div>
  );
}

function Veiculos({ lista }: { lista: unknown }) {
  if (!Array.isArray(lista) || lista.length === 0) {
    return <p className="mt-1 text-xs text-muted-foreground">Sem veículo cadastrado.</p>;
  }
  return (
    <ul className="mt-1 text-xs text-muted-foreground">
      {lista.map((v: Record<string, unknown>, n) => (
        <li key={n}>
          {[
            `${String(v["modelo"] ?? "")} ${String(v["ano"] ?? "")}`.trim(),
            v["tipo"] === "moto" ? "moto" : rotulo(ROTULO_CAMBIO, String(v["cambio"] ?? "")).toLowerCase(),
            v["duplo_comando"] === true ? "duplo comando" : "",
          ]
            .filter((x) => x && x !== "—")
            .join(", ")}
        </li>
      ))}
    </ul>
  );
}

function Agenda({ instrutor, fechar }: { instrutor: { id: string; nome: string }; fechar: () => void }) {
  const hoje = dataSP(new Date());
  const dias = Array.from({ length: 7 }, (_, n) => somarDias(hoje, n));
  const q = useQuery({
    queryKey: ["agenda", instrutor.id, hoje],
    queryFn: async () => {
      const [d, o] = await Promise.all([
        supabase
          .from("disponibilidade")
          .select("dia_semana,inicio,fim")
          .eq("instrutor_id", instrutor.id),
        supabase.rpc("agenda_ocupada", {
          p_instrutor: instrutor.id,
          p_de: instanteSP(hoje, "00:00").toISOString(),
          p_ate: instanteSP(somarDias(hoje, 7), "00:00").toISOString(),
        }),
      ]);
      if (d.error) throw d.error;
      if (o.error) throw o.error;
      return { janelas: d.data, ocupados: o.data };
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Agenda de {instrutor.nome}</DialogTitle>
          <DialogDescription>Próximos 7 dias, no horário de Brasília.</DialogDescription>
        </DialogHeader>
        {q.isPending ? (
          <Carregando />
        ) : q.isError ? (
          <Falha erro={q.error} />
        ) : q.data.janelas.length === 0 ? (
          <Vazio>Este instrutor ainda não informou os horários da semana.</Vazio>
        ) : (
          <ul className="grid gap-3">
            {dias.map((dia) => {
              const faixas = agendaDoDia(dia, q.data.janelas, q.data.ocupados);
              return (
                <li key={dia}>
                  <p className="mb-1 text-sm font-medium">
                    {DIAS[diaSemana(dia)]}, {fmtData(dia)}
                  </p>
                  {faixas.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Não atende neste dia.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {faixas.map((x) => (
                        <span
                          key={x.inicio.toISOString()}
                          className={
                            x.livre
                              ? "rounded-md border border-primary bg-accent px-2 py-1 text-xs"
                              : "rounded-md border bg-muted px-2 py-1 text-xs text-muted-foreground line-through"
                          }
                        >
                          {fmtHora(x.inicio)} {x.livre ? "livre" : "ocupado"}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
