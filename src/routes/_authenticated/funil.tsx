import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent, type ReactNode } from "react";

import {
  Cabecalho,
  Campo,
  Carregando,
  Dado,
  Escolha,
  Falha,
  SemPermissao,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { deInputLocal, fmtData, fmtDataHora, paraInputLocal } from "@/lib/formato";
import {
  ETAPAS_INSTRUTOR,
  ETAPAS_LEAD,
  ROTULO_CAMBIO,
  ROTULO_ETAPA_INSTRUTOR,
  ROTULO_ETAPA_LEAD,
  VIA,
  etapasPermitidas,
  rotulo,
} from "@/lib/rotulos";

type Lead = Tables<"leads">;

export const Route = createFileRoute("/_authenticated/funil")({
  validateSearch: (s: Record<string, unknown>): { aba?: "instrutores" } =>
    s["aba"] === "instrutores" ? { aba: "instrutores" } : {},
  head: () => ({ meta: [{ title: "Funil comercial — Via Direta" }] }),
  component: Funil,
});

function Funil() {
  const { pode } = useAcesso();
  const { aba } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [novo, setNovo] = useState(false);
  if (!pode(VIA, "admin", "comercial", "suporte")) return <SemPermissao />;
  const podeIncluir = pode(VIA, "admin", "comercial");

  return (
    <div>
      <Cabecalho titulo="Funil comercial" descricao="Alunos e instrutores por etapa.">
        {podeIncluir && aba !== "instrutores" && (
          <Button onClick={() => setNovo(true)}>Novo aluno</Button>
        )}
      </Cabecalho>
      <Tabs
        value={aba ?? "alunos"}
        onValueChange={(v) =>
          void navigate({ to: ".", search: v === "instrutores" ? { aba: "instrutores" } : {} })
        }
      >
        <TabsList>
          <TabsTrigger value="alunos">Alunos</TabsTrigger>
          <TabsTrigger value="instrutores">Instrutores</TabsTrigger>
        </TabsList>
        <TabsContent value="alunos" className="mt-4">
          <Alunos />
        </TabsContent>
        <TabsContent value="instrutores" className="mt-4">
          <Instrutores />
        </TabsContent>
      </Tabs>
      {novo && <NovoLead fechar={() => setNovo(false)} />}
    </div>
  );
}

function Coluna({ titulo, total, children }: { titulo: string; total: number; children: ReactNode }) {
  return (
    <section className="w-64 shrink-0 rounded-lg border bg-muted/50 p-2" aria-label={titulo}>
      <h2 className="flex items-center justify-between px-1 pb-2 text-sm font-semibold">
        <span>{titulo}</span>
        <span className="text-muted-foreground">{total}</span>
      </h2>
      <div className="grid gap-2">
        {total === 0 ? <p className="px-1 pb-1 text-xs text-muted-foreground">Ninguém aqui.</p> : children}
      </div>
    </section>
  );
}

function Alunos() {
  const [aberto, setAberto] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["leads"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leads")
        .select("*")
        .eq("marca_id", VIA)
        .order("criado_em", { ascending: false })
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  const lead = q.data.find((l) => l.id === aberto);

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-3">
        {ETAPAS_LEAD.map((e) => {
          const itens = q.data.filter((l) => l.etapa === e);
          return (
            <Coluna key={e} titulo={rotulo(ROTULO_ETAPA_LEAD, e)} total={itens.length}>
              {itens.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setAberto(l.id)}
                  className="rounded-md border bg-card p-3 text-left text-sm hover:border-ring"
                >
                  <p className="font-medium">{l.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {[l.cidade, l.bairro].filter(Boolean).join(", ") || "Sem cidade"}
                    {l.categoria ? ` · ${l.categoria}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {l.responsavel ?? "Sem responsável"}
                  </p>
                  {l.proximo_contato && (
                    <p className="mt-1 text-xs">Contato: {fmtDataHora(l.proximo_contato)}</p>
                  )}
                </button>
              ))}
            </Coluna>
          );
        })}
      </div>
      {lead && <DetalheLead lead={lead} fechar={() => setAberto(null)} />}
    </>
  );
}

function DetalheLead({ lead, fechar }: { lead: Lead; fechar: () => void }) {
  const { email, pode } = useAcesso();
  const qc = useQueryClient();
  const equipe = pode(VIA, "admin", "suporte");
  const meu = lead.responsavel === email;
  const podeMudar = equipe || meu;
  const podeAssumir = !meu && (equipe || lead.responsavel === null);
  const opcoes = etapasPermitidas(lead.etapa);
  const [etapa, setEtapa] = useState("");
  const [motivo, setMotivo] = useState("");
  const [contato, setContato] = useState(paraInputLocal(lead.proximo_contato));
  const [nota, setNota] = useState("");

  const notas = useQuery({
    queryKey: ["lead-historico", lead.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_historico")
        .select("*")
        .eq("lead_id", lead.id)
        .order("criado_em", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const recarregar = () => qc.invalidateQueries({ queryKey: ["leads"] });

  async function assumir() {
    if (await executar(() => supabase.from("leads").update({ responsavel: email }).eq("id", lead.id), "Lead assumido.")) {
      await recarregar();
    }
  }
  async function mover() {
    if (!etapa) return;
    const perdido = etapa === "perdido";
    if (perdido && !motivo.trim()) return;
    const ok = await executar(
      () =>
        supabase
          .from("leads")
          .update(perdido ? { etapa, motivo_perda: motivo.trim() } : { etapa })
          .eq("id", lead.id),
      "Etapa alterada.",
    );
    if (ok) {
      setEtapa("");
      setMotivo("");
      await recarregar();
    }
  }
  async function salvarContato() {
    const ok = await executar(
      () => supabase.from("leads").update({ proximo_contato: deInputLocal(contato) }).eq("id", lead.id),
      "Próximo contato salvo.",
    );
    if (ok) await recarregar();
  }
  async function anotar(e: FormEvent) {
    e.preventDefault();
    const texto = nota.trim();
    if (!texto) return;
    const ok = await executar(() =>
      supabase.from("lead_historico").insert({ lead_id: lead.id, texto, autor: email, tipo: "nota" }),
    );
    if (ok) {
      setNota("");
      await qc.invalidateQueries({ queryKey: ["lead-historico", lead.id] });
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {lead.nome}
            <Badge variant="secondary">{rotulo(ROTULO_ETAPA_LEAD, lead.etapa)}</Badge>
          </DialogTitle>
          <DialogDescription>Cadastrado em {fmtData(lead.criado_em)}</DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Dado rotulo="WhatsApp">{lead.whatsapp || "—"}</Dado>
          <Dado rotulo="E-mail">{lead.email || "—"}</Dado>
          <Dado rotulo="Cidade e bairro">{[lead.cidade, lead.bairro].filter(Boolean).join(", ") || "—"}</Dado>
          <Dado rotulo="Categoria">{lead.categoria || "—"}</Dado>
          <Dado rotulo="Câmbio">{rotulo(ROTULO_CAMBIO, lead.cambio)}</Dado>
          <Dado rotulo="Licença de aprendizagem">{lead.licenca_aprendizagem ? "Sim" : "Não"}</Dado>
          <Dado rotulo="Modelos preferidos">{lead.modelos || "—"}</Dado>
          <Dado rotulo="Horários">{lead.horarios || "—"}</Dado>
          <Dado rotulo="Origem">{lead.origem || "—"}</Dado>
          <Dado rotulo="Responsável">{lead.responsavel ?? "Sem responsável"}</Dado>
          {lead.motivo_perda && <Dado rotulo="Motivo da perda">{lead.motivo_perda}</Dado>}
        </dl>

        {podeAssumir && (
          <div>
            <Button onClick={() => void assumir()}>Assumir lead</Button>
            {!podeMudar && (
              <p className="mt-1 text-xs text-muted-foreground">
                Assuma o lead para mudar a etapa ou marcar contato.
              </p>
            )}
          </div>
        )}

        {podeMudar && (
          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
            <div className="grid content-start gap-2">
              <Campo rotulo="Mover para">
                <Escolha
                  rotulo="Mover para"
                  value={etapa}
                  onChange={setEtapa}
                  placeholder="Escolha a etapa"
                  opcoes={opcoes.map((e) => ({ v: e, l: rotulo(ROTULO_ETAPA_LEAD, e) }))}
                />
              </Campo>
              {etapa === "perdido" && (
                <Campo rotulo="Motivo da perda">
                  <Input
                    aria-label="Motivo da perda"
                    value={motivo}
                    maxLength={300}
                    onChange={(e) => setMotivo(e.target.value)}
                  />
                </Campo>
              )}
              <Button
                variant="outline"
                disabled={!etapa || (etapa === "perdido" && !motivo.trim())}
                onClick={() => void mover()}
              >
                Mover
              </Button>
              {(lead.etapa === "aguardando_pagamento" ||
                lead.etapa === "pago" ||
                lead.etapa === "em_aulas") && (
                <p className="text-xs text-muted-foreground">
                  Pagamento e aulas mudam sozinhos pela venda, pelo pagamento ou pela aula.
                </p>
              )}
            </div>
            <div className="grid content-start gap-2">
              <Campo rotulo="Próximo contato">
                <Input
                  type="datetime-local"
                  aria-label="Próximo contato"
                  value={contato}
                  onChange={(e) => setContato(e.target.value)}
                />
              </Campo>
              <Button variant="outline" onClick={() => void salvarContato()}>
                Salvar contato
              </Button>
            </div>
          </div>
        )}

        <div className="border-t pt-4">
          <h3 className="mb-2 text-sm font-semibold">Anotações</h3>
          <form onSubmit={anotar} className="mb-3 grid gap-2">
            <Textarea
              aria-label="Nova anotação"
              placeholder="Escreva uma anotação"
              value={nota}
              maxLength={2000}
              onChange={(e) => setNota(e.target.value)}
            />
            <Button type="submit" variant="outline" className="justify-self-start" disabled={!nota.trim()}>
              Adicionar anotação
            </Button>
          </form>
          {notas.isPending ? (
            <Carregando />
          ) : notas.isError ? (
            <Falha erro={notas.error} />
          ) : notas.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma anotação ainda.</p>
          ) : (
            <ul className="grid gap-2">
              {notas.data.map((n) => (
                <li key={n.id} className="rounded-md border p-3 text-sm">
                  <p className="whitespace-pre-wrap">{n.texto}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {n.autor ?? "—"} · {fmtDataHora(n.criado_em)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const VAZIO = {
  nome: "",
  whatsapp: "",
  email: "",
  cidade: "",
  bairro: "",
  categoria: "",
  cambio: "",
  modelos: "",
  horarios: "",
  origem: "",
};

function NovoLead({ fechar }: { fechar: () => void }) {
  const { email, pode } = useAcesso();
  const qc = useQueryClient();
  const [f, setF] = useState(VAZIO);
  const [licenca, setLicenca] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const campo = (k: keyof typeof VAZIO, max = 200) => ({
    value: f[k],
    maxLength: max,
    onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
  });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!f.nome.trim()) return;
    setSalvando(true);
    const ou = (v: string) => v.trim() || null;
    const ok = await executar(
      () =>
        supabase.from("leads").insert({
          marca_id: VIA,
          nome: f.nome.trim(),
          whatsapp: ou(f.whatsapp),
          email: ou(f.email.toLowerCase()),
          cidade: ou(f.cidade),
          bairro: ou(f.bairro),
          categoria: f.categoria || null,
          cambio: f.cambio || null,
          modelos: ou(f.modelos),
          horarios: ou(f.horarios),
          origem: ou(f.origem),
          licenca_aprendizagem: licenca,
          // Vendedor já entra como responsável; administrador deixa livre para alguém assumir.
          responsavel: pode(VIA, "admin") ? null : email,
        }),
      "Aluno cadastrado.",
    );
    setSalvando(false);
    if (ok) {
      await qc.invalidateQueries({ queryKey: ["leads"] });
      fechar();
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Novo aluno</DialogTitle>
          <DialogDescription>Só o nome é obrigatório.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome" className="sm:col-span-2">
            <Input aria-label="Nome" required {...campo("nome")} />
          </Campo>
          <Campo rotulo="WhatsApp">
            <Input aria-label="WhatsApp" inputMode="tel" {...campo("whatsapp", 30)} />
          </Campo>
          <Campo rotulo="E-mail">
            <Input aria-label="E-mail" type="email" {...campo("email", 255)} />
          </Campo>
          <Campo rotulo="Cidade">
            <Input aria-label="Cidade" {...campo("cidade", 100)} />
          </Campo>
          <Campo rotulo="Bairro">
            <Input aria-label="Bairro" {...campo("bairro", 100)} />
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
          <Campo rotulo="Modelos preferidos">
            <Input aria-label="Modelos preferidos" {...campo("modelos")} />
          </Campo>
          <Campo rotulo="Horários">
            <Input aria-label="Horários" {...campo("horarios")} />
          </Campo>
          <Campo rotulo="Origem" className="sm:col-span-2">
            <Input aria-label="Origem" placeholder="Indicação, anúncio, Instagram…" {...campo("origem")} />
          </Campo>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <Checkbox checked={licenca} onCheckedChange={(v) => setLicenca(v === true)} />
            Já tem a licença de aprendizagem
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={fechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando || !f.nome.trim()}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Instrutores() {
  const q = useQuery({
    queryKey: ["instrutores"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutores")
        .select("id,nome,cidade,bairros,categorias,etapa")
        .eq("marca_id", VIA)
        .order("nome")
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {ETAPAS_INSTRUTOR.map((e) => {
        const itens = q.data.filter((i) => i.etapa === e);
        return (
          <Coluna key={e} titulo={rotulo(ROTULO_ETAPA_INSTRUTOR, e)} total={itens.length}>
            {itens.map((i) => (
              <Link
                key={i.id}
                to="/instrutores/$id"
                params={{ id: i.id }}
                className="rounded-md border bg-card p-3 text-sm hover:border-ring"
              >
                <p className="font-medium">{i.nome}</p>
                <p className="text-xs text-muted-foreground">
                  {i.cidade}
                  {i.categorias.length > 0 ? ` · ${i.categorias.join(" e ")}` : ""}
                </p>
              </Link>
            ))}
          </Coluna>
        );
      })}
    </div>
  );
}
