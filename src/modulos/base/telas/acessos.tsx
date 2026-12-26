import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  GRUPOS_DE_CARGO,
  SETORES_DE,
  podeLiberar,
  useAcesso,
  type Perfil,
  type Setor,
} from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { dataSP, fmtData, instanteSP } from "@/lib/formato";
import { ROTULO_PERFIL, ROTULO_SETOR, VIA, rotulo } from "@/lib/rotulos";

const DO_GRUPO: Perfil[] = ["super", "gestor_crm"];

function alternarSetor(lista: Setor[], s: Setor, marcada: boolean): Setor[] {
  return marcada ? (lista.includes(s) ? lista : [...lista, s]) : lista.filter((x) => x !== s);
}

function juntarE(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

export function Acessos() {
  const { empresas, pode } = useAcesso();
  if (!empresas.some((e) => e.tipo === "propria" && pode(e.id, "admin"))) {
    return <SemPermissao />;
  }
  return <Tela />;
}

function Tela() {
  const acesso = useAcesso();
  const { email: eu, empresas, pode } = acesso;
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["acessos"],
    queryFn: async () => {
      const [a, i, c] = await Promise.all([
        supabase.from("acessos").select("*").order("email").order("id").limit(1000),
        supabase
          .from("instrutores")
          .select("id,nome,empresa_id")
          .order("nome")
          .order("id")
          .limit(1000),
        supabase
          .from("contatos")
          .select("id,nome,empresa_id")
          .eq("empresa_id", VIA)
          .order("nome")
          .order("id")
          .limit(1000),
      ]);
      if (a.error) throw a.error;
      if (i.error) throw i.error;
      if (c.error) throw c.error;
      return { acessos: a.data, instrutores: i.data, contatos: c.data };
    },
  });

  // Aqui só as empresas do grupo. As de cliente final têm administrador próprio.
  const minhas = empresas.filter((e) => e.tipo === "propria" && pode(e.id, "admin"));
  const empresaUnica = minhas.length === 1 ? (minhas[0]?.id ?? "") : "";
  const empresasIniciais = empresaUnica ? [empresaUnica] : [];
  const hoje = dataSP(new Date());

  const [email, setEmail] = useState("");
  const [perfil, setPerfil] = useState("");
  const [empresa, setEmpresa] = useState(empresaUnica);
  const [selecionadas, setSelecionadas] = useState<string[]>(empresasIniciais);
  const [setores, setSetores] = useState<Setor[]>([]);
  const [vinculo, setVinculo] = useState("");
  const [valeAte, setValeAte] = useState("");
  const [editandoData, setEditandoData] = useState<string | null>(null);
  const [novaData, setNovaData] = useState("");
  const [editandoSetores, setEditandoSetores] = useState<string | null>(null);
  const [novosSetores, setNovosSetores] = useState<Setor[]>([]);

  const doGrupo = DO_GRUPO.includes(perfil as Perfil);
  const precisaVinculo = perfil === "instrutor" || perfil === "aluno";
  const consultor = perfil === "consultor";
  const setoresDoCargo = SETORES_DE[perfil as Perfil];
  const precisaSetor = perfil === "supervisor";
  const podeCargo = (p: Perfil) =>
    DO_GRUPO.includes(p)
      ? podeLiberar(acesso, null, p, "")
      : minhas.some((m) => podeLiberar(acesso, m.id, p, ""));
  const opcoesCargo = GRUPOS_DE_CARGO.flatMap((g) =>
    g.perfis.filter(podeCargo).map((p) => ({
      v: p,
      l: rotulo(ROTULO_PERFIL, p),
      grupo: g.nome,
    })),
  );
  const cadastros = (
    (perfil === "instrutor" ? q.data?.instrutores : q.data?.contatos) ?? []
  ).filter((x) => x.empresa_id === empresa);
  const dataValida = valeAte !== "" && valeAte >= hoje;
  const pronto =
    email.trim() !== "" &&
    perfil !== "" &&
    (doGrupo || (precisaVinculo ? empresa !== "" && vinculo !== "" : selecionadas.length > 0)) &&
    (!precisaSetor || setores.length > 0) &&
    (!consultor || dataValida);

  function alternarEmpresa(id: string, marcada: boolean) {
    setSelecionadas((atual) =>
      marcada ? (atual.includes(id) ? atual : [...atual, id]) : atual.filter((x) => x !== id),
    );
  }

  async function incluir(e: FormEvent) {
    e.preventDefault();
    if (!pronto) return;
    const destinos: (string | null)[] = doGrupo
      ? [null]
      : precisaVinculo
        ? [empresa]
        : selecionadas;
    const fim = consultor ? instanteSP(valeAte, "23:59").toISOString() : null;
    const setoresOrdenados = (setoresDoCargo ?? []).filter((s) => setores.includes(s));
    const linhas = destinos.map((empresa_id) => ({
      email: email.trim().toLowerCase(),
      perfil: perfil as Perfil,
      empresa_id,
      instrutor_id: perfil === "instrutor" ? vinculo : null,
      contato_id: perfil === "aluno" ? vinculo : null,
      vale_ate: fim,
      setores: setoresOrdenados,
    }));
    const ok = await executar(() => supabase.from("acessos").insert(linhas), "Acesso liberado.");
    if (ok) {
      setEmail("");
      setPerfil("");
      setEmpresa(empresaUnica);
      setSelecionadas(empresasIniciais);
      setSetores([]);
      setVinculo("");
      setValeAte("");
      await qc.invalidateQueries({ queryKey: ["acessos"] });
    }
  }

  async function alternar(a: Tables<"acessos">) {
    const ok = await executar(
      () => supabase.from("acessos").update({ ativo: !a.ativo }).eq("id", a.id).select("id"),
      a.ativo ? "Acesso desativado." : "Acesso reativado.",
    );
    if (ok) await qc.invalidateQueries({ queryKey: ["acessos"] });
  }

  function abrirData(a: Tables<"acessos">) {
    setEditandoSetores(null);
    setEditandoData(a.id);
    const atual = a.vale_ate ? dataSP(new Date(a.vale_ate)) : "";
    setNovaData(atual >= hoje ? atual : "");
  }

  async function salvarData(a: Tables<"acessos">) {
    if (!novaData || novaData < hoje) return;
    const ok = await executar(
      () =>
        supabase
          .from("acessos")
          .update({ vale_ate: instanteSP(novaData, "23:59").toISOString() })
          .eq("id", a.id)
          .select("id"),
      "Data atualizada.",
    );
    if (ok) {
      setEditandoData(null);
      setNovaData("");
      await qc.invalidateQueries({ queryKey: ["acessos"] });
    }
  }

  function abrirSetores(a: Tables<"acessos">) {
    setEditandoData(null);
    setEditandoSetores(a.id);
    setNovosSetores([...((a.setores ?? []) as Setor[])]);
  }

  async function salvarSetores(a: Tables<"acessos">) {
    const opcoes = SETORES_DE[a.perfil];
    if (!opcoes) return;
    if (a.perfil === "supervisor" && novosSetores.length === 0) return;
    const ordenados = opcoes.filter((s) => novosSetores.includes(s));
    const ok = await executar(
      () => supabase.from("acessos").update({ setores: ordenados }).eq("id", a.id).select("id"),
      "Setores atualizados.",
    );
    if (ok) {
      setEditandoSetores(null);
      setNovosSetores([]);
      await qc.invalidateQueries({ queryKey: ["acessos"] });
    }
  }

  const agora = Date.now();

  return (
    <div>
      <Cabecalho
        titulo="Acessos"
        descricao="Só entra quem tem um e-mail confirmado liberado aqui."
      />
      <Cartao className="mb-6">
        <h2 className="mb-3 text-base font-semibold">Liberar acesso</h2>
        <form onSubmit={incluir} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <Campo rotulo="E-mail">
            <Input
              aria-label="E-mail"
              type="email"
              required
              maxLength={255}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Cargo">
            <Escolha
              rotulo="Cargo"
              value={perfil}
              onChange={(v) => {
                setPerfil(v);
                setVinculo("");
                setSetores([]);
                if (v !== "consultor") setValeAte("");
              }}
              opcoes={opcoesCargo}
            />
          </Campo>
          {!doGrupo && precisaVinculo && (
            <Campo rotulo="Empresa">
              <Escolha
                rotulo="Empresa"
                value={empresa}
                onChange={(v) => {
                  setEmpresa(v);
                  setVinculo("");
                }}
                opcoes={minhas.map((m) => ({ v: m.id, l: m.nome }))}
              />
            </Campo>
          )}
          {!doGrupo && !precisaVinculo && (
            <fieldset className="grid gap-1.5 sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium">Empresas</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {minhas.map((m) => {
                  const id = `empresa-${m.id}`;
                  return (
                    <label
                      key={m.id}
                      htmlFor={id}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <Checkbox
                        id={id}
                        checked={selecionadas.includes(m.id)}
                        onCheckedChange={(v) => alternarEmpresa(m.id, v === true)}
                      />
                      <span>{m.nome}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {setoresDoCargo && (
            <fieldset className="grid gap-1.5 sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium">
                {consultor ? "Departamentos" : "Setores"}
              </legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {setoresDoCargo.map((s) => {
                  const id = `setor-${s}`;
                  return (
                    <label
                      key={s}
                      htmlFor={id}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <Checkbox
                        id={id}
                        checked={setores.includes(s)}
                        onCheckedChange={(v) =>
                          setSetores((atual) => alternarSetor(atual, s, v === true))
                        }
                      />
                      <span>{rotulo(ROTULO_SETOR, s)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {consultor && (
            <Campo rotulo="Vale até">
              <Input
                type="date"
                aria-label="Vale até"
                min={hoje}
                required
                value={valeAte}
                onChange={(e) => setValeAte(e.target.value)}
              />
            </Campo>
          )}
          {precisaVinculo && (
            <Campo rotulo={perfil === "instrutor" ? "Cadastro do instrutor" : "Cadastro do aluno"}>
              <Escolha
                rotulo="Cadastro relacionado"
                value={vinculo}
                onChange={setVinculo}
                placeholder={
                  !empresa
                    ? "Escolha a empresa antes"
                    : cadastros.length === 0
                      ? "Nenhum cadastro nesta empresa"
                      : "Escolha o cadastro"
                }
                disabled={cadastros.length === 0}
                opcoes={cadastros.map((x) => ({ v: x.id, l: x.nome }))}
              />
            </Campo>
          )}
          <Button type="submit" disabled={!pronto}>
            Liberar
          </Button>
        </form>
      </Cartao>

      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.acessos.length === 0 ? (
        <Vazio>Nenhum acesso liberado ainda.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {q.data.acessos.map((a) => {
            const ligado =
              q.data.instrutores.find((i) => i.id === a.instrutor_id)?.nome ??
              q.data.contatos.find((c) => c.id === a.contato_id)?.nome;
            const possoMudar =
              a.email !== eu && podeLiberar(acesso, a.empresa_id, a.perfil, a.email);
            const vencido = a.vale_ate !== null && new Date(a.vale_ate).getTime() < agora;
            const opcoesSetores = SETORES_DE[a.perfil];
            const setoresLinha = (a.setores ?? []) as Setor[];
            const cargoTexto =
              setoresLinha.length > 0
                ? `${rotulo(ROTULO_PERFIL, a.perfil)}: ${juntarE(setoresLinha.map((s) => rotulo(ROTULO_SETOR, s)))}`
                : rotulo(ROTULO_PERFIL, a.perfil);
            return (
              <li
                key={a.id}
                className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{a.email}</p>
                  <p className="text-sm break-words text-muted-foreground">
                    {[
                      cargoTexto,
                      a.empresa_id
                        ? (empresas.find((m) => m.id === a.empresa_id)?.nome ?? a.empresa_id)
                        : "todas as empresas",
                      ligado,
                      a.perfil === "consultor" && a.vale_ate ? `até ${fmtData(a.vale_ate)}` : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Badge variant={!a.ativo ? "outline" : vencido ? "destructive" : "secondary"}>
                    {!a.ativo ? "Desativado" : vencido ? "Vencido" : "Ativo"}
                  </Badge>
                  {possoMudar && opcoesSetores && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => abrirSetores(a)}
                    >
                      Mudar setores
                    </Button>
                  )}
                  {possoMudar && a.perfil === "consultor" && (
                    <Button type="button" variant="outline" size="sm" onClick={() => abrirData(a)}>
                      Mudar data
                    </Button>
                  )}
                  {possoMudar && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void alternar(a)}
                    >
                      {a.ativo ? "Desativar" : "Reativar"}
                    </Button>
                  )}
                </div>
                {possoMudar && editandoSetores === a.id && opcoesSetores && (
                  <div className="col-span-full flex flex-wrap items-center gap-3 border-t pt-3">
                    <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <legend className="sr-only">
                        {a.perfil === "consultor" ? "Departamentos" : "Setores"} de {a.email}
                      </legend>
                      {opcoesSetores.map((s) => {
                        const id = `setor-${a.id}-${s}`;
                        return (
                          <label
                            key={s}
                            htmlFor={id}
                            className="flex cursor-pointer items-center gap-2 text-sm"
                          >
                            <Checkbox
                              id={id}
                              checked={novosSetores.includes(s)}
                              onCheckedChange={(v) =>
                                setNovosSetores((atual) => alternarSetor(atual, s, v === true))
                              }
                            />
                            <span>{rotulo(ROTULO_SETOR, s)}</span>
                          </label>
                        );
                      })}
                    </fieldset>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={a.perfil === "supervisor" && novosSetores.length === 0}
                        onClick={() => void salvarSetores(a)}
                      >
                        Salvar setores
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditandoSetores(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
                {possoMudar && editandoData === a.id && (
                  <div className="col-span-full flex flex-wrap items-center gap-2 border-t pt-3">
                    <Input
                      type="date"
                      aria-label={`Nova data para ${a.email}`}
                      min={hoje}
                      value={novaData}
                      onChange={(e) => setNovaData(e.target.value)}
                      className="w-auto"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={!novaData || novaData < hoje}
                      onClick={() => void salvarData(a)}
                    >
                      Salvar data
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditandoData(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
