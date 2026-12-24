import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { fmtData } from "@/lib/formato";
import {
  DIAS,
  ROTULO_CAMBIO,
  ROTULO_DOCUMENTO,
  ROTULO_ETAPA_INSTRUTOR,
  TIPOS_DOCUMENTO,
  VIA,
  explicarPendencia,
  rotulo,
} from "@/lib/rotulos";

export const Route = createFileRoute("/_authenticated/instrutores/$id")({
  head: () => ({ meta: [{ title: "Instrutor — Via Direta" }] }),
  component: Pagina,
});

type Instrutor = Tables<"instrutores">;
type Veiculo = Tables<"veiculos">;
type Documento = Tables<"instrutor_documentos">;

function useRecarregar(id: string) {
  const qc = useQueryClient();
  return async () => {
    await qc.invalidateQueries({ queryKey: ["instrutor", id] });
    await qc.invalidateQueries({ queryKey: ["instrutores"] });
  };
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Cartao>
      <h2 className="mb-3 text-base font-semibold">{titulo}</h2>
      {children}
    </Cartao>
  );
}

function Pagina() {
  const { id } = Route.useParams();
  const { pode } = useAcesso();
  const ver = pode(VIA, "admin", "comercial", "suporte", "financeiro");
  const q = useQuery({
    queryKey: ["instrutor", id, "dados"],
    enabled: ver,
    queryFn: async () => {
      const { data, error } = await supabase.from("instrutores").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (!ver) return <SemPermissao />;
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  if (!q.data) return <Vazio>Instrutor não encontrado.</Vazio>;
  const inst = q.data;
  const editar = pode(VIA, "admin", "suporte");

  return (
    <div>
      <Link to="/instrutores" className="text-sm text-muted-foreground underline">
        Voltar para a lista
      </Link>
      <div className="mt-2">
        <Cabecalho titulo={inst.nome} descricao={inst.cidade}>
          <Badge variant="secondary">{rotulo(ROTULO_ETAPA_INSTRUTOR, inst.etapa)}</Badge>
        </Cabecalho>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <Dados inst={inst} editar={editar} />
          {editar && <Contato id={id} />}
          {pode(VIA, "admin", "financeiro") && <Pix id={id} />}
          {editar && <Documentos id={id} />}
          <Veiculos id={id} editar={editar} />
          <Disponibilidade id={id} editar={editar} />
        </div>
        <div className="grid gap-4">
          <Pendencias inst={inst} />
          <Entrevista inst={inst} editar={editar} />
        </div>
      </div>
    </div>
  );
}

function Pendencias({ inst }: { inst: Instrutor }) {
  const { pode } = useAcesso();
  const recarregar = useRecarregar(inst.id);
  const q = useQuery({
    queryKey: ["instrutor", inst.id, "pendencias"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("pendencias_instrutor", { p: inst.id });
      if (error) throw error;
      return data ?? [];
    },
  });
  const aprovado = inst.etapa === "aprovado" || inst.etapa === "ativo";

  async function aprovar() {
    const ok = await executar(
      () => supabase.from("instrutores").update({ etapa: "aprovado" }).eq("id", inst.id),
      "Instrutor aprovado.",
    );
    if (ok) await recarregar();
  }

  return (
    <Secao titulo="O que falta">
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <p className="text-sm">Tudo certo. Nenhuma pendência.</p>
      ) : (
        <ul className="grid list-disc gap-1.5 pl-5 text-sm">
          {q.data.map((p) => (
            <li key={p}>{explicarPendencia(p)}</li>
          ))}
        </ul>
      )}
      {pode(VIA, "admin") && !aprovado && (
        <Button className="mt-4" onClick={() => void aprovar()}>
          Aprovar
        </Button>
      )}
    </Secao>
  );
}

function Entrevista({ inst, editar }: { inst: Instrutor; editar: boolean }) {
  const recarregar = useRecarregar(inst.id);
  async function mudar(v: boolean) {
    const ok = await executar(() =>
      supabase.from("instrutores").update({ entrevista_ok: v }).eq("id", inst.id),
    );
    if (ok) await recarregar();
  }
  return (
    <Secao titulo="Entrevista e aula de teste">
      <label className="flex items-center gap-3 text-sm">
        <Switch
          checked={inst.entrevista_ok}
          disabled={!editar}
          onCheckedChange={(v) => void mudar(v)}
          aria-label="Entrevista e aula de teste feitas"
        />
        {inst.entrevista_ok ? "Feitas e aprovadas" : "Ainda não feitas"}
      </label>
    </Secao>
  );
}

function Dados({ inst, editar }: { inst: Instrutor; editar: boolean }) {
  const recarregar = useRecarregar(inst.id);
  const [nome, setNome] = useState(inst.nome);
  const [cidade, setCidade] = useState(inst.cidade);
  const [bairros, setBairros] = useState(inst.bairros.join(", "));
  const [cats, setCats] = useState(inst.categorias);
  const [antecedencia, setAntecedencia] = useState(String(inst.antecedencia_horas));
  const [etapa, setEtapa] = useState(inst.etapa);
  const aprovado = inst.etapa === "aprovado" || inst.etapa === "ativo";
  // Entrar em aprovado é só pelo botão Aprovar, do administrador.
  const etapas = ["interessado", "triagem", "documentos", ...(aprovado ? ["aprovado", "ativo"] : []), "suspenso", "inativo"];

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ok = await executar(
      () =>
        supabase
          .from("instrutores")
          .update({
            nome: nome.trim(),
            cidade: cidade.trim(),
            bairros: bairros
              .split(",")
              .map((b) => b.trim())
              .filter(Boolean),
            categorias: cats,
            antecedencia_horas: Math.max(0, Number(antecedencia) || 0),
            etapa,
          })
          .eq("id", inst.id),
      "Dados salvos.",
    );
    if (ok) await recarregar();
  }

  return (
    <Secao titulo="Dados do instrutor">
      <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome">
          <Input aria-label="Nome" required maxLength={200} disabled={!editar} value={nome} onChange={(e) => setNome(e.target.value)} />
        </Campo>
        <Campo rotulo="Cidade">
          <Input aria-label="Cidade" required maxLength={100} disabled={!editar} value={cidade} onChange={(e) => setCidade(e.target.value)} />
        </Campo>
        <Campo rotulo="Bairros que atende, separados por vírgula" className="sm:col-span-2">
          <Input aria-label="Bairros" maxLength={500} disabled={!editar} value={bairros} onChange={(e) => setBairros(e.target.value)} />
        </Campo>
        <Campo rotulo="Antecedência mínima para marcar (horas)">
          <Input aria-label="Antecedência mínima" type="number" min={0} max={720} disabled={!editar} value={antecedencia} onChange={(e) => setAntecedencia(e.target.value)} />
        </Campo>
        <Campo rotulo="Etapa">
          <Escolha
            rotulo="Etapa"
            value={etapa}
            onChange={setEtapa}
            disabled={!editar}
            opcoes={etapas.map((e) => ({ v: e, l: rotulo(ROTULO_ETAPA_INSTRUTOR, e) }))}
          />
        </Campo>
        <div className="flex gap-4 text-sm sm:col-span-2">
          {["A", "B"].map((c) => (
            <label key={c} className="flex items-center gap-2">
              <Checkbox
                checked={cats.includes(c)}
                disabled={!editar}
                onCheckedChange={(v) =>
                  setCats(v === true ? [...cats, c].sort() : cats.filter((x) => x !== c))
                }
              />
              Categoria {c}
            </label>
          ))}
        </div>
        {editar && (
          <Button type="submit" className="justify-self-start">
            Salvar dados
          </Button>
        )}
      </form>
    </Secao>
  );
}

function Contato({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["instrutor", id, "contato"],
    queryFn: async () => {
      const { data, error } = await supabase.from("instrutor_contato").select("*").eq("instrutor_id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return (
    <Secao titulo="Dados pessoais">
      {q.isPending ? <Carregando /> : q.isError ? <Falha erro={q.error} /> : <ContatoForm id={id} atual={q.data} />}
    </Secao>
  );
}

function ContatoForm({ id, atual }: { id: string; atual: Tables<"instrutor_contato"> | null }) {
  const recarregar = useRecarregar(id);
  const [f, setF] = useState({
    telefone: atual?.telefone ?? "",
    email: atual?.email ?? "",
    cpf_cnpj: atual?.cpf_cnpj ?? "",
    endereco: atual?.endereco ?? "",
  });
  const campo = (k: keyof typeof f, max: number) => ({
    value: f[k],
    maxLength: max,
    onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
  });
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ou = (v: string) => v.trim() || null;
    const ok = await executar(
      () =>
        supabase.from("instrutor_contato").upsert({
          instrutor_id: id,
          telefone: ou(f.telefone),
          email: ou(f.email.toLowerCase()),
          cpf_cnpj: ou(f.cpf_cnpj),
          endereco: ou(f.endereco),
        }),
      "Dados pessoais salvos.",
    );
    if (ok) await recarregar();
  }
  return (
    <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Telefone">
        <Input aria-label="Telefone" inputMode="tel" {...campo("telefone", 30)} />
      </Campo>
      <Campo rotulo="E-mail">
        <Input aria-label="E-mail" type="email" {...campo("email", 255)} />
      </Campo>
      <Campo rotulo="CPF ou CNPJ">
        <Input aria-label="CPF ou CNPJ" {...campo("cpf_cnpj", 20)} />
      </Campo>
      <Campo rotulo="Endereço">
        <Input aria-label="Endereço" {...campo("endereco", 300)} />
      </Campo>
      <Button type="submit" className="justify-self-start">
        Salvar dados pessoais
      </Button>
    </form>
  );
}

function Pix({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["instrutor", id, "pix"],
    queryFn: async () => {
      const { data, error } = await supabase.from("instrutor_pagamento").select("chave_pix").eq("instrutor_id", id).maybeSingle();
      if (error) throw error;
      return data?.chave_pix ?? "";
    },
  });
  return (
    <Secao titulo="Chave Pix">
      {q.isPending ? <Carregando /> : q.isError ? <Falha erro={q.error} /> : <PixForm id={id} atual={q.data} />}
    </Secao>
  );
}

function PixForm({ id, atual }: { id: string; atual: string }) {
  const recarregar = useRecarregar(id);
  const [chave, setChave] = useState(atual);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ok = await executar(
      () => supabase.from("instrutor_pagamento").upsert({ instrutor_id: id, chave_pix: chave.trim() }),
      "Chave Pix salva.",
    );
    if (ok) await recarregar();
  }
  return (
    <form onSubmit={salvar} className="flex flex-wrap items-end gap-3">
      <Campo rotulo="Chave" className="min-w-0 flex-1">
        <Input aria-label="Chave Pix" required maxLength={150} value={chave} onChange={(e) => setChave(e.target.value)} />
      </Campo>
      <Button type="submit" disabled={!chave.trim()}>
        Salvar chave
      </Button>
    </form>
  );
}

function Documentos({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["instrutor", id, "documentos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("instrutor_documentos").select("*").eq("instrutor_id", id);
      if (error) throw error;
      return data;
    },
  });
  return (
    <Secao titulo="Documentos">
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <ul className="grid gap-4">
          {TIPOS_DOCUMENTO.map((t) => {
            const doc = q.data.find((d) => d.tipo === t);
            return <DocLinha key={`${t}-${doc?.id ?? "novo"}`} id={id} tipo={t} doc={doc} />;
          })}
        </ul>
      )}
    </Secao>
  );
}

function DocLinha({ id, tipo, doc }: { id: string; tipo: string; doc: Documento | undefined }) {
  const recarregar = useRecarregar(id);
  const [arquivo, setArquivo] = useState(doc?.arquivo ?? "");
  const [validade, setValidade] = useState(doc?.validade ?? "");
  const nome = rotulo(ROTULO_DOCUMENTO, tipo);

  async function salvar() {
    const campos = { arquivo: arquivo.trim() || null, validade: validade || null };
    const ok = await executar(
      () =>
        doc
          ? supabase.from("instrutor_documentos").update(campos).eq("id", doc.id)
          : supabase.from("instrutor_documentos").insert({ instrutor_id: id, tipo, ...campos }),
      "Documento salvo.",
    );
    if (ok) await recarregar();
  }
  async function conferir(v: boolean) {
    const ok = await executar(() =>
      doc
        ? supabase.from("instrutor_documentos").update({ conferido: v }).eq("id", doc.id)
        : supabase.from("instrutor_documentos").insert({
            instrutor_id: id,
            tipo,
            arquivo: arquivo.trim() || null,
            validade: validade || null,
            conferido: v,
          }),
    );
    if (ok) await recarregar();
  }

  return (
    <li className="grid gap-2 border-b pb-4 last:border-b-0 last:pb-0">
      <p className="text-sm font-medium">{nome}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px_auto] sm:items-end">
        <Campo rotulo="Arquivo (texto por enquanto)">
          <Input aria-label={`Arquivo: ${nome}`} maxLength={500} value={arquivo} onChange={(e) => setArquivo(e.target.value)} />
        </Campo>
        <Campo rotulo="Validade">
          <Input aria-label={`Validade: ${nome}`} type="date" value={validade} onChange={(e) => setValidade(e.target.value)} />
        </Campo>
        <Button variant="outline" onClick={() => void salvar()}>
          Salvar
        </Button>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <Checkbox checked={doc?.conferido ?? false} onCheckedChange={(v) => void conferir(v === true)} />
        Conferido
        {doc?.conferido && (
          <span className="text-xs text-muted-foreground">
            por {doc.conferido_por ?? "—"} em {fmtData(doc.conferido_em)}
          </span>
        )}
      </label>
    </li>
  );
}

const VEICULO_VAZIO = {
  tipo: "carro",
  modelo: "",
  ano: "",
  placa: "",
  cambio: "manual",
  proprietario: "",
  crlv_validade: "",
  duplo_comando: false,
  crlv_ok: false,
  faixa_ok: false,
  estado_ok: false,
  seguro_ok: false,
};

function Veiculos({ id, editar }: { id: string; editar: boolean }) {
  const recarregar = useRecarregar(id);
  const [form, setForm] = useState<Veiculo | "novo" | null>(null);
  const q = useQuery({
    queryKey: ["instrutor", id, "veiculos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("veiculos").select("*").eq("instrutor_id", id).order("modelo");
      if (error) throw error;
      return data;
    },
  });
  async function excluir(v: Veiculo) {
    const ok = await executar(() => supabase.from("veiculos").delete().eq("id", v.id), "Veículo excluído.");
    if (ok) await recarregar();
  }
  return (
    <Secao titulo="Veículos">
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum veículo cadastrado.</p>
      ) : (
        <ul className="grid gap-2">
          {q.data.map((v) => {
            const faltas = [
              !v.crlv_ok && "CRLV",
              !v.faixa_ok && "faixa",
              !v.estado_ok && "estado",
              !v.seguro_ok && "seguro",
            ].filter(Boolean);
            return (
              <li key={v.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {v.modelo} {v.ano}
                    {v.placa ? ` · ${v.placa}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {v.tipo === "moto" ? "Moto" : `Carro, ${rotulo(ROTULO_CAMBIO, v.cambio).toLowerCase()}`}
                    {v.duplo_comando ? ", duplo comando" : ""}
                    {v.crlv_validade ? ` · CRLV até ${fmtData(v.crlv_validade)}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {faltas.length === 0 ? "Tudo conferido" : `Falta conferir: ${faltas.join(", ")}`}
                  </p>
                </div>
                {editar && (
                  <div className="flex shrink-0 gap-2">
                    <Button variant="outline" size="sm" onClick={() => setForm(v)}>
                      Editar
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => void excluir(v)}>
                      Excluir
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editar && (
        <Button variant="outline" className="mt-3" onClick={() => setForm("novo")}>
          Adicionar veículo
        </Button>
      )}
      {form && <VeiculoForm id={id} atual={form === "novo" ? null : form} fechar={() => setForm(null)} />}
    </Secao>
  );
}

function VeiculoForm({ id, atual, fechar }: { id: string; atual: Veiculo | null; fechar: () => void }) {
  const recarregar = useRecarregar(id);
  const [f, setF] = useState(
    atual
      ? {
          tipo: atual.tipo,
          modelo: atual.modelo,
          ano: String(atual.ano),
          placa: atual.placa ?? "",
          cambio: atual.cambio ?? "manual",
          proprietario: atual.proprietario ?? "",
          crlv_validade: atual.crlv_validade ?? "",
          duplo_comando: atual.duplo_comando,
          crlv_ok: atual.crlv_ok,
          faixa_ok: atual.faixa_ok,
          estado_ok: atual.estado_ok,
          seguro_ok: atual.seguro_ok,
        }
      : VEICULO_VAZIO,
  );
  const checks = [
    ["duplo_comando", "Tem duplo comando"],
    ["crlv_ok", "CRLV conferido"],
    ["faixa_ok", "Faixa de identificação conferida"],
    ["estado_ok", "Estado do veículo conferido"],
    ["seguro_ok", "Seguro conferido"],
  ] as const;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const campos = {
      tipo: f.tipo,
      modelo: f.modelo.trim(),
      ano: Number(f.ano),
      placa: f.placa.trim().toUpperCase() || null,
      cambio: f.tipo === "moto" ? null : f.cambio,
      proprietario: f.proprietario.trim() || null,
      crlv_validade: f.crlv_validade || null,
      duplo_comando: f.duplo_comando,
      crlv_ok: f.crlv_ok,
      faixa_ok: f.faixa_ok,
      estado_ok: f.estado_ok,
      seguro_ok: f.seguro_ok,
    };
    const ok = await executar(
      () =>
        atual
          ? supabase.from("veiculos").update(campos).eq("id", atual.id)
          : supabase.from("veiculos").insert({ instrutor_id: id, ...campos }),
      "Veículo salvo.",
    );
    if (ok) {
      await recarregar();
      fechar();
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{atual ? "Editar veículo" : "Adicionar veículo"}</DialogTitle>
          <DialogDescription>Carro com até 12 anos, moto com até 8.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Tipo">
            <Escolha rotulo="Tipo" value={f.tipo} onChange={(v) => setF({ ...f, tipo: v })} opcoes={[{ v: "carro", l: "Carro" }, { v: "moto", l: "Moto" }]} />
          </Campo>
          {f.tipo === "carro" && (
            <Campo rotulo="Câmbio">
              <Escolha rotulo="Câmbio" value={f.cambio} onChange={(v) => setF({ ...f, cambio: v })} opcoes={[{ v: "manual", l: "Manual" }, { v: "automatico", l: "Automático" }]} />
            </Campo>
          )}
          <Campo rotulo="Modelo">
            <Input aria-label="Modelo" required maxLength={100} value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })} />
          </Campo>
          <Campo rotulo="Ano">
            <Input aria-label="Ano" type="number" required min={1980} max={2100} value={f.ano} onChange={(e) => setF({ ...f, ano: e.target.value })} />
          </Campo>
          <Campo rotulo="Placa">
            <Input aria-label="Placa" maxLength={10} value={f.placa} onChange={(e) => setF({ ...f, placa: e.target.value })} />
          </Campo>
          <Campo rotulo="Proprietário">
            <Input aria-label="Proprietário" maxLength={200} value={f.proprietario} onChange={(e) => setF({ ...f, proprietario: e.target.value })} />
          </Campo>
          <Campo rotulo="Validade do CRLV">
            <Input aria-label="Validade do CRLV" type="date" value={f.crlv_validade} onChange={(e) => setF({ ...f, crlv_validade: e.target.value })} />
          </Campo>
          <div className="grid gap-2 text-sm sm:col-span-2">
            {checks.map(([k, texto]) => (
              <label key={k} className="flex items-center gap-2">
                <Checkbox checked={f[k]} onCheckedChange={(v) => setF({ ...f, [k]: v === true })} />
                {texto}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={fechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!f.modelo.trim() || !f.ano}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Disponibilidade({ id, editar }: { id: string; editar: boolean }) {
  const recarregar = useRecarregar(id);
  const [dia, setDia] = useState("1");
  const [inicio, setInicio] = useState("08:00");
  const [fim, setFim] = useState("12:00");
  const q = useQuery({
    queryKey: ["instrutor", id, "disponibilidade"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("disponibilidade")
        .select("*")
        .eq("instrutor_id", id)
        .order("dia_semana")
        .order("inicio");
      if (error) throw error;
      return data;
    },
  });
  async function incluir(e: FormEvent) {
    e.preventDefault();
    const ok = await executar(() =>
      supabase.from("disponibilidade").insert({ instrutor_id: id, dia_semana: Number(dia), inicio, fim }),
    );
    if (ok) await recarregar();
  }
  async function excluir(linha: string) {
    const ok = await executar(() => supabase.from("disponibilidade").delete().eq("id", linha));
    if (ok) await recarregar();
  }
  return (
    <Secao titulo="Horários da semana">
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum horário informado.</p>
      ) : (
        <ul className="grid gap-1.5 text-sm">
          {q.data.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
              <span>
                {DIAS[d.dia_semana]}, {d.inicio.slice(0, 5)} às {d.fim.slice(0, 5)}
              </span>
              {editar && (
                <Button variant="outline" size="sm" onClick={() => void excluir(d.id)}>
                  Excluir
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editar && (
        <form onSubmit={incluir} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px_120px_auto] sm:items-end">
          <Campo rotulo="Dia">
            <Escolha rotulo="Dia" value={dia} onChange={setDia} opcoes={DIAS.map((l, n) => ({ v: String(n), l }))} />
          </Campo>
          <Campo rotulo="Início">
            <Input aria-label="Início" type="time" required value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </Campo>
          <Campo rotulo="Fim">
            <Input aria-label="Fim" type="time" required value={fim} onChange={(e) => setFim(e.target.value)} />
          </Campo>
          <Button type="submit" variant="outline" disabled={fim <= inicio}>
            Adicionar horário
          </Button>
        </form>
      )}
    </Secao>
  );
}
