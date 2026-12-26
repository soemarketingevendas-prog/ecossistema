import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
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
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { fmtData } from "@/lib/formato";
import {
  ROTULO_DOCUMENTO,
  ROTULO_ETAPA_INSTRUTOR,
  TIPOS_DOCUMENTO,
  VIA,
  explicarPendencia,
  rotulo,
} from "@/lib/rotulos";

import { HorariosDaSemana } from "./horarios-da-semana";
import { VeiculosDoInstrutor } from "./veiculos-do-instrutor";

type Instrutor = Tables<"instrutores">;
type Documento = Tables<"instrutor_documentos">;

export function useRecarregarInstrutor(id: string) {
  const qc = useQueryClient();
  return async () => {
    await qc.invalidateQueries({ queryKey: ["instrutor", id] });
    await qc.invalidateQueries({ queryKey: ["instrutores"] });
    await qc.invalidateQueries({ queryKey: ["painel"] });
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

export function FichaInstrutor({ id }: { id: string }) {
  const { pode, ve } = useAcesso();
  const ver = ve(VIA, "admin", "comercial", "suporte", "financeiro");
  const q = useQuery({
    queryKey: ["instrutor", id, "dados"],
    enabled: ver,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutores")
        .select("*")
        .eq("id", id)
        .maybeSingle();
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
  const verOperacao = ve(VIA, "admin", "suporte");
  const editarPix = pode(VIA, "admin", "financeiro");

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
          <Secao titulo="Dados do instrutor">
            <Dados inst={inst} editar={editar} />
          </Secao>
          {verOperacao && <Contato id={id} editar={editar} />}
          {ve(VIA, "admin", "financeiro") && <Pix id={id} editar={editarPix} />}
          {verOperacao && <Documentos id={id} editar={editar} />}
          <Secao titulo="Veículos">
            <VeiculosDoInstrutor id={id} editar={editar} />
          </Secao>
          {ve(VIA, "admin", "comercial", "suporte") && (
            <Secao titulo="Horários da semana">
              <HorariosDaSemana id={id} editar={editar} />
            </Secao>
          )}
        </div>
        <div className="grid gap-4">
          <Situacao inst={inst} editar={editar} />
          <Entrevista inst={inst} editar={editar} />
        </div>
      </div>
    </div>
  );
}

/** A etapa fica separada dos dados: salvar um telefone nunca desfaz uma aprovação. */
function Situacao({ inst, editar }: { inst: Instrutor; editar: boolean }) {
  const { pode } = useAcesso();
  const recarregar = useRecarregarInstrutor(inst.id);
  const q = useQuery({
    queryKey: ["instrutor", inst.id, "pendencias"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("pendencias_instrutor", { p: inst.id });
      if (error) throw error;
      return data ?? [];
    },
  });
  const aprovado = inst.etapa === "aprovado" || inst.etapa === "ativo";
  // Entrar em aprovado é só pelo botão Aprovar, do administrador.
  const etapas = [
    "interessado",
    "triagem",
    "documentos",
    ...(aprovado ? ["aprovado", "ativo"] : []),
    "suspenso",
    "inativo",
  ];
  async function mudar(etapa: string, texto: string) {
    if (etapa === inst.etapa) return;
    const ok = await executar(
      () => supabase.from("instrutores").update({ etapa }).eq("id", inst.id).select("id"),
      texto,
    );
    if (ok) await recarregar();
  }
  return (
    <Secao titulo="Situação">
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
        <Button
          className="mt-4"
          disabled={!q.data || q.data.length > 0}
          onClick={() => void mudar("aprovado", "Instrutor aprovado.")}
        >
          Aprovar
        </Button>
      )}
      {editar && (
        <Campo rotulo="Etapa" className="mt-4">
          <Escolha
            rotulo="Etapa"
            value={inst.etapa}
            onChange={(v) => void mudar(v, "Etapa alterada.")}
            opcoes={etapas.map((e) => ({ v: e, l: rotulo(ROTULO_ETAPA_INSTRUTOR, e) }))}
          />
        </Campo>
      )}
    </Secao>
  );
}

function Entrevista({ inst, editar }: { inst: Instrutor; editar: boolean }) {
  const recarregar = useRecarregarInstrutor(inst.id);
  async function mudar(v: boolean) {
    const ok = await executar(() =>
      supabase.from("instrutores").update({ entrevista_ok: v }).eq("id", inst.id).select("id"),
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
  const recarregar = useRecarregarInstrutor(inst.id);
  const [nome, setNome] = useState(inst.nome);
  const [cidade, setCidade] = useState(inst.cidade);
  const [bairros, setBairros] = useState(inst.bairros.join(", "));
  const [cats, setCats] = useState(inst.categorias);
  const [antecedencia, setAntecedencia] = useState(String(inst.antecedencia_horas));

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
          })
          .eq("id", inst.id)
          .select("id"),
      "Dados salvos.",
    );
    if (ok) await recarregar();
  }

  return (
    <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Nome">
        <Input
          aria-label="Nome"
          required
          maxLength={200}
          disabled={!editar}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
      </Campo>
      <Campo rotulo="Cidade">
        <Input
          aria-label="Cidade"
          required
          maxLength={100}
          disabled={!editar}
          value={cidade}
          onChange={(e) => setCidade(e.target.value)}
        />
      </Campo>
      <Campo rotulo="Bairros que atende, separados por vírgula" className="sm:col-span-2">
        <Input
          aria-label="Bairros"
          maxLength={500}
          disabled={!editar}
          value={bairros}
          onChange={(e) => setBairros(e.target.value)}
        />
      </Campo>
      <Campo rotulo="Antecedência mínima para marcar (horas)">
        <Input
          aria-label="Antecedência mínima"
          type="number"
          min={0}
          max={720}
          disabled={!editar}
          value={antecedencia}
          onChange={(e) => setAntecedencia(e.target.value)}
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
  );
}

function Contato({ id, editar }: { id: string; editar: boolean }) {
  const q = useQuery({
    queryKey: ["instrutor", id, "contato"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutor_contato")
        .select("*")
        .eq("instrutor_id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return (
    <Secao titulo="Dados pessoais">
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <ContatoForm id={id} atual={q.data} editar={editar} />
      )}
    </Secao>
  );
}

function ContatoForm({
  id,
  atual,
  editar,
}: {
  id: string;
  atual: Tables<"instrutor_contato"> | null;
  editar: boolean;
}) {
  const recarregar = useRecarregarInstrutor(id);
  const [f, setF] = useState({
    telefone: atual?.telefone ?? "",
    email: atual?.email ?? "",
    cpf_cnpj: atual?.cpf_cnpj ?? "",
    endereco: atual?.endereco ?? "",
  });
  const campo = (k: keyof typeof f, max: number) => ({
    value: f[k],
    maxLength: max,
    disabled: !editar,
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
      {editar && (
        <Button type="submit" className="justify-self-start">
          Salvar dados pessoais
        </Button>
      )}
    </form>
  );
}

function Pix({ id, editar }: { id: string; editar: boolean }) {
  const q = useQuery({
    queryKey: ["instrutor", id, "pix"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutor_pagamento")
        .select("chave_pix")
        .eq("instrutor_id", id)
        .maybeSingle();
      if (error) throw error;
      return data?.chave_pix ?? "";
    },
  });
  return (
    <Secao titulo="Chave Pix">
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <PixForm id={id} atual={q.data} editar={editar} />
      )}
    </Secao>
  );
}

function PixForm({ id, atual, editar }: { id: string; atual: string; editar: boolean }) {
  const recarregar = useRecarregarInstrutor(id);
  const [chave, setChave] = useState(atual);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ok = await executar(
      () =>
        supabase.from("instrutor_pagamento").upsert({ instrutor_id: id, chave_pix: chave.trim() }),
      "Chave Pix salva.",
    );
    if (ok) await recarregar();
  }
  return (
    <form onSubmit={salvar} className="flex flex-wrap items-end gap-3">
      <Campo rotulo="Chave" className="min-w-0 flex-1">
        <Input
          aria-label="Chave Pix"
          required
          maxLength={150}
          disabled={!editar}
          value={chave}
          onChange={(e) => setChave(e.target.value)}
        />
      </Campo>
      {editar && (
        <Button type="submit" disabled={!chave.trim()}>
          Salvar chave
        </Button>
      )}
    </form>
  );
}

function Documentos({ id, editar }: { id: string; editar: boolean }) {
  const q = useQuery({
    queryKey: ["instrutor", id, "documentos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutor_documentos")
        .select("*")
        .eq("instrutor_id", id);
      if (error) throw error;
      return data;
    },
  });
  return (
    <Secao titulo="Documentos">
      <p className="mb-4 text-sm text-muted-foreground">
        Trocar o arquivo ou a validade desmarca o Conferido: alguém precisa conferir de novo.
      </p>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <ul className="grid gap-4">
          {TIPOS_DOCUMENTO.map((t) => {
            const doc = q.data.find((d) => d.tipo === t);
            return (
              <DocLinha
                key={`${t}-${doc?.id ?? "novo"}`}
                id={id}
                tipo={t}
                doc={doc}
                editar={editar}
              />
            );
          })}
        </ul>
      )}
    </Secao>
  );
}

function DocLinha({
  id,
  tipo,
  doc,
  editar,
}: {
  id: string;
  tipo: string;
  doc: Documento | undefined;
  editar: boolean;
}) {
  const recarregar = useRecarregarInstrutor(id);
  const [arquivo, setArquivo] = useState(doc?.arquivo ?? "");
  const [validade, setValidade] = useState(doc?.validade ?? "");
  const nome = rotulo(ROTULO_DOCUMENTO, tipo);
  const mudou = arquivo.trim() !== (doc?.arquivo ?? "") || validade !== (doc?.validade ?? "");

  async function gravar(conferido: boolean | null, texto: string) {
    const campos = {
      arquivo: arquivo.trim() || null,
      validade: validade || null,
      ...(conferido === null ? {} : { conferido }),
    };
    const ok = await executar(
      () =>
        doc
          ? supabase.from("instrutor_documentos").update(campos).eq("id", doc.id).select("id")
          : supabase.from("instrutor_documentos").insert({ instrutor_id: id, tipo, ...campos }),
      texto,
    );
    if (ok) await recarregar();
  }

  return (
    <li className="grid gap-2 border-b pb-4 last:border-b-0 last:pb-0">
      <p className="text-sm font-medium">{nome}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px_auto] sm:items-end">
        <Campo rotulo="Arquivo (texto por enquanto)">
          <Input
            aria-label={`Arquivo: ${nome}`}
            maxLength={500}
            disabled={!editar}
            value={arquivo}
            onChange={(e) => setArquivo(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Validade">
          <Input
            aria-label={`Validade: ${nome}`}
            type="date"
            disabled={!editar}
            value={validade}
            onChange={(e) => setValidade(e.target.value)}
          />
        </Campo>
        {editar && (
          <Button
            variant="outline"
            disabled={!mudou}
            onClick={() => void gravar(null, "Documento salvo.")}
          >
            Salvar
          </Button>
        )}
      </div>
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <Checkbox
          checked={doc?.conferido ?? false}
          disabled={!editar || mudou}
          onCheckedChange={(v) =>
            void gravar(v === true, v === true ? "Documento conferido." : "Conferência retirada.")
          }
        />
        Conferido
        {mudou ? (
          <span className="text-xs text-muted-foreground">Salve antes de conferir</span>
        ) : (
          doc?.conferido && (
            <span className="text-xs text-muted-foreground">
              por {doc.conferido_por ?? "—"} em {fmtData(doc.conferido_em)}
            </span>
          )
        )}
      </label>
    </li>
  );
}
