import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  GRUPOS_DE_CARGO,
  SETORES,
  SETORES_DE,
  aceitaDepartamentos,
  podeLiberar,
  setoresDoCargo,
  useAcesso,
  type Departamentos,
  type Perfil,
  type Setor,
} from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { dataSP, fmtData, instanteSP } from "@/lib/formato";
import { ROTULO_PERFIL, ROTULO_SETOR, VIA, rotulo } from "@/lib/rotulos";
import { liberarDepartamentos, useCargos, type Cargo } from "@/modulos/base/dados/cargos";
import { useLimitesDeEtapa } from "@/modulos/base/dados/etapas-do-acesso";

import { destinosDoAcesso, equipeDoGrupo, linhasDaEmpresa } from "@/modulos/base/regras/acessos";
import { CARGOS_DE_CLIENTE } from "@/modulos/base/regras/crms";
import { usaFunil } from "@/modulos/base/regras/etapas-do-acesso";
import { veAcessosDa, veAcessosDoGrupo } from "@/modulos/base/regras/navegacao";

import { SecaoCargos } from "./cargos";
import { EtapasDoAcesso, ResumoDeEtapas } from "./etapas-do-acesso";
import { QuemVeRota } from "./quem-ve-rota";
import { SeletorDepartamentos, resumoDepartamentos } from "./seletor-departamentos";

const DO_GRUPO: Perfil[] = ["super", "gestor_crm"];
const PREFIXO_CARGO = "cargo:";

function alternarSetor(lista: Setor[], s: Setor, marcada: boolean): Setor[] {
  return marcada ? (lista.includes(s) ? lista : [...lista, s]) : lista.filter((x) => x !== s);
}

function juntarE(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

function jaVemDoCargo(
  perfil: Perfil,
  cargo: Cargo | undefined,
  setoresDoAcesso: Setor[],
): string[] {
  if (perfil === "personalizado") return resumoDepartamentos(cargo?.departamentos);
  if (perfil === "supervisor") {
    return SETORES.filter((s) => setoresDoAcesso.includes(s)).map((s) => rotulo(ROTULO_SETOR, s));
  }
  return setoresDoCargo(perfil).map((s) => rotulo(ROTULO_SETOR, s));
}

/** Sem empresa: acessos do grupo. Com empresa: só os dela, e só libera para ela. */
export function Acessos({ empresa, acao }: { empresa?: string; acao?: ReactNode } = {}) {
  const acesso = useAcesso();
  if (empresa ? !veAcessosDa(empresa, acesso) : !veAcessosDoGrupo(acesso)) {
    return <SemPermissao />;
  }
  return <Tela fixa={empresa} acao={acao} />;
}

function Tela({ fixa, acao }: { fixa: string | undefined; acao: ReactNode }) {
  const acesso = useAcesso();
  const { email: eu, empresas, dirige, libera, souSuper } = acesso;
  const vePapeisDoGrupo =
    souSuper || empresas.some((e) => acesso.perfis(e.id).includes("gestor_crm"));
  const qc = useQueryClient();
  const cargosQ = useCargos();
  const limitesQ = useLimitesDeEtapa();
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

  // No grupo, só as empresas dele. A de cliente final abre na tela dela, para o administrador dela.
  const minhas = empresas.filter(
    (e) => libera(e.id) && (fixa ? e.id === fixa : e.tipo === "propria"),
  );
  const daDirecao = minhas.some((e) => dirige(e.id));
  const deCliente = minhas.some((e) => e.tipo === "cliente");
  const lista = fixa ? linhasDaEmpresa(q.data?.acessos ?? [], fixa) : (q.data?.acessos ?? []);
  const empresaUnica = minhas.length === 1 ? (minhas[0]?.id ?? "") : "";
  const empresasIniciais = empresaUnica ? [empresaUnica] : [];
  const hoje = dataSP(new Date());

  const [email, setEmail] = useState("");
  const [cargoEscolha, setCargoEscolha] = useState("");
  const [empresa, setEmpresa] = useState(empresaUnica);
  const [selecionadas, setSelecionadas] = useState<string[]>(empresasIniciais);
  const [setores, setSetores] = useState<Setor[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamentos>({});
  const [abrirDeptos, setAbrirDeptos] = useState(false);
  const [vinculo, setVinculo] = useState("");
  const [valeAte, setValeAte] = useState("");
  const [editandoData, setEditandoData] = useState<string | null>(null);
  const [novaData, setNovaData] = useState("");
  const [editandoSetores, setEditandoSetores] = useState<string | null>(null);
  const [novosSetores, setNovosSetores] = useState<Setor[]>([]);
  const [editandoDeptos, setEditandoDeptos] = useState<string | null>(null);
  const [novosDeptos, setNovosDeptos] = useState<Departamentos>({});
  const [editandoEtapas, setEditandoEtapas] = useState<string | null>(null);

  const ehCargoCriado = cargoEscolha.startsWith(PREFIXO_CARGO);
  const cargoId = ehCargoCriado ? cargoEscolha.slice(PREFIXO_CARGO.length) : null;
  const perfil: Perfil | "" = ehCargoCriado ? "personalizado" : (cargoEscolha as Perfil | "");
  const doGrupo = DO_GRUPO.includes(perfil as Perfil);
  const precisaVinculo = perfil === "instrutor" || perfil === "aluno";
  const consultor = perfil === "consultor";
  const opcoesSetorNovo = SETORES_DE[perfil as Perfil];
  const precisaSetor = perfil === "supervisor";
  const podeDepartamentos = !deCliente && perfil !== "" && aceitaDepartamentos(perfil);
  const qtdDeptos = Object.keys(departamentos).length;
  const cargosLista = cargosQ.data ?? [];
  const cargosAtivos = cargosLista.filter((c) => c.ativo);
  const cargoSelecionado = cargoId ? cargosLista.find((c) => c.id === cargoId) : undefined;
  const vemDoCargoNovo = perfil !== "" ? jaVemDoCargo(perfil, cargoSelecionado, setores) : [];
  const podeCargo = (p: Perfil) =>
    DO_GRUPO.includes(p)
      ? !fixa && podeLiberar(acesso, null, p, "")
      : minhas.some((m) => podeLiberar(acesso, m.id, p, ""));
  const opcoesCargo = GRUPOS_DE_CARGO.flatMap((g) =>
    g.perfis.flatMap((p) => {
      if (!podeCargo(p) || (deCliente && !CARGOS_DE_CLIENTE.includes(p))) return [];
      if (p === "personalizado") {
        return cargosAtivos
          .filter((c) => minhas.some((m) => podeLiberar(acesso, m.id, p, "", c.departamentos)))
          .map((c) => ({ v: `${PREFIXO_CARGO}${c.id}`, l: c.nome, grupo: g.nome }));
      }
      return [{ v: p, l: rotulo(ROTULO_PERFIL, p), grupo: g.nome }];
    }),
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
    const destinos = destinosDoAcesso({ doGrupo, precisaVinculo, empresa, selecionadas, fixa });
    const fim = consultor ? instanteSP(valeAte, "23:59").toISOString() : null;
    const setoresOrdenados = (opcoesSetorNovo ?? []).filter((s) => setores.includes(s));
    const deptosGravar = podeDepartamentos ? departamentos : {};
    const linhas = destinos.map((empresa_id) => ({
      email: email.trim().toLowerCase(),
      perfil,
      empresa_id,
      instrutor_id: perfil === "instrutor" ? vinculo : null,
      contato_id: perfil === "aluno" ? vinculo : null,
      vale_ate: fim,
      setores: setoresOrdenados,
      cargo_id: cargoId,
      departamentos: deptosGravar,
    }));
    const ok = await executar(() => supabase.from("acessos").insert(linhas), "Acesso liberado.");
    if (ok) {
      setEmail("");
      setCargoEscolha("");
      setEmpresa(empresaUnica);
      setSelecionadas(empresasIniciais);
      setSetores([]);
      setDepartamentos({});
      setAbrirDeptos(false);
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
    setEditandoDeptos(null);
    setEditandoEtapas(null);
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
    setEditandoDeptos(null);
    setEditandoEtapas(null);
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

  function abrirDeptosLinha(a: Tables<"acessos">) {
    setEditandoData(null);
    setEditandoSetores(null);
    setEditandoEtapas(null);
    setEditandoDeptos(a.id);
    setNovosDeptos({ ...((a.departamentos ?? {}) as Departamentos) });
  }

  function abrirEtapas(a: Tables<"acessos">) {
    setEditandoData(null);
    setEditandoSetores(null);
    setEditandoDeptos(null);
    setEditandoEtapas(a.id);
  }

  async function salvarDeptosLinha(a: Tables<"acessos">) {
    const ok = await liberarDepartamentos(a.id, novosDeptos);
    if (ok) {
      setEditandoDeptos(null);
      setNovosDeptos({});
      await qc.invalidateQueries({ queryKey: ["acessos"] });
    }
  }

  const agora = Date.now();

  return (
    <div>
      <Cabecalho
        titulo={fixa ? "Acessos" : "Acessos e cargos"}
        descricao={
          fixa
            ? `Quem pode entrar em ${minhas[0]?.nome ?? fixa}. Só entra quem tem um e-mail confirmado liberado aqui.`
            : "Só entra quem tem um e-mail confirmado liberado aqui."
        }
      >
        {acao}
      </Cabecalho>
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
              value={cargoEscolha}
              onChange={(v) => {
                setCargoEscolha(v);
                setVinculo("");
                setSetores([]);
                setDepartamentos({});
                setAbrirDeptos(false);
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
          {opcoesSetorNovo && (
            <fieldset className="grid gap-1.5 sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium">
                {consultor ? "Departamentos" : "Setores"}
              </legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {opcoesSetorNovo.map((s) => {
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
          {podeDepartamentos && (
            <Collapsible open={abrirDeptos} onOpenChange={setAbrirDeptos} className="col-span-full">
              <CollapsibleTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="gap-2">
                  <ChevronDown
                    aria-hidden
                    className={`size-4 transition-transform ${abrirDeptos ? "rotate-180" : ""}`}
                  />
                  <span>Permissões por departamento{qtdDeptos > 0 ? ` (${qtdDeptos})` : ""}</span>
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-3 rounded-md border p-3">
                {vemDoCargoNovo.length > 0 && (
                  <p className="mb-3 text-xs break-words text-muted-foreground">
                    Já vem do cargo: {vemDoCargoNovo.join(", ")}
                  </p>
                )}
                <SeletorDepartamentos
                  valor={departamentos}
                  aoMudar={setDepartamentos}
                  prefixo="novo-acesso"
                  semFinanceiro={!daDirecao}
                  comPoder={daDirecao}
                />
              </CollapsibleContent>
            </Collapsible>
          )}
          <Button type="submit" disabled={!pronto}>
            Liberar
          </Button>
        </form>
      </Cartao>

      {!fixa && vePapeisDoGrupo && q.data && (
        <QuemVeRota equipe={equipeDoGrupo(q.data.acessos, empresas)} />
      )}

      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : lista.length === 0 ? (
        <Vazio>Nenhum acesso liberado ainda.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {lista.map((a) => {
            const ligado =
              q.data.instrutores.find((i) => i.id === a.instrutor_id)?.nome ??
              q.data.contatos.find((c) => c.id === a.contato_id)?.nome;
            const cargoLinha =
              a.perfil === "personalizado"
                ? cargosLista.find((c) => c.id === a.cargo_id)
                : undefined;
            const possoMudar =
              // Na tela da empresa, quem entra em todas aparece só para leitura.
              (!fixa || a.empresa_id !== null) &&
              a.email !== eu &&
              podeLiberar(acesso, a.empresa_id, a.perfil, a.email, {
                ...cargoLinha?.departamentos,
                ...(a.departamentos as Departamentos),
              });
            const vencido = a.vale_ate !== null && new Date(a.vale_ate).getTime() < agora;
            const opcoesSetores = SETORES_DE[a.perfil];
            const setoresLinha = (a.setores ?? []) as Setor[];
            const nomeCargo = cargoLinha?.nome ?? rotulo(ROTULO_PERFIL, a.perfil);
            const cargoTexto =
              setoresLinha.length > 0
                ? `${nomeCargo}: ${juntarE(setoresLinha.map((s) => rotulo(ROTULO_SETOR, s)))}`
                : nomeCargo;
            const empresaLinha = a.empresa_id
              ? empresas.find((m) => m.id === a.empresa_id)
              : undefined;
            const deptosResumo = resumoDepartamentos((a.departamentos ?? {}) as Departamentos);
            const podeDeptosLinha =
              empresaLinha?.tipo === "propria" && aceitaDepartamentos(a.perfil);
            const podeEtapasLinha =
              possoMudar &&
              Boolean(a.empresa_id) &&
              limitesQ.data !== undefined &&
              usaFunil(a.perfil, {
                ...cargoLinha?.departamentos,
                ...(a.departamentos as Departamentos),
              });
            const vemDoCargoLinha = podeDeptosLinha
              ? jaVemDoCargo(a.perfil, cargoLinha, setoresLinha)
              : [];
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
                      a.empresa_id ? (empresaLinha?.nome ?? a.empresa_id) : "todas as empresas",
                      ligado,
                      a.perfil === "consultor" && a.vale_ate ? `até ${fmtData(a.vale_ate)}` : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  {deptosResumo.length > 0 && (
                    <p className="mt-0.5 text-xs break-words text-muted-foreground">
                      Departamentos: {deptosResumo.join(", ")}
                    </p>
                  )}
                  {a.empresa_id && <ResumoDeEtapas acesso={a.id} empresa={a.empresa_id} />}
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
                  {possoMudar && podeDeptosLinha && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => abrirDeptosLinha(a)}
                    >
                      Mudar permissões
                    </Button>
                  )}
                  {podeEtapasLinha && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => abrirEtapas(a)}
                    >
                      Etapas do funil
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
                {podeEtapasLinha && editandoEtapas === a.id && a.empresa_id && (
                  <div className="col-span-full grid gap-3 border-t pt-3">
                    <EtapasDoAcesso
                      acesso={a.id}
                      empresa={a.empresa_id}
                      nome={a.email}
                      fechar={() => setEditandoEtapas(null)}
                    />
                  </div>
                )}
                {possoMudar && editandoDeptos === a.id && podeDeptosLinha && (
                  <div className="col-span-full grid gap-3 border-t pt-3">
                    {vemDoCargoLinha.length > 0 && (
                      <p className="text-xs break-words text-muted-foreground">
                        Já vem do cargo: {vemDoCargoLinha.join(", ")}
                      </p>
                    )}
                    <SeletorDepartamentos
                      valor={novosDeptos}
                      aoMudar={setNovosDeptos}
                      prefixo={`acesso-${a.id}`}
                      semFinanceiro={!dirige(a.empresa_id ?? "")}
                      comPoder={dirige(a.empresa_id ?? "")}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" size="sm" onClick={() => void salvarDeptosLinha(a)}>
                        Salvar permissões
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditandoDeptos(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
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
      {souSuper && !fixa && <SecaoCargos />}
    </div>
  );
}
