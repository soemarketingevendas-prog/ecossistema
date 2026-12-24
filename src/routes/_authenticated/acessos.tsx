import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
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
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAcesso, type Perfil } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { ROTULO_PERFIL, VIA, rotulo } from "@/lib/rotulos";

export const Route = createFileRoute("/_authenticated/acessos")({
  head: () => ({ meta: [{ title: "Acessos — Ecossistema" }] }),
  component: Acessos,
});

const PERFIS: Perfil[] = ["super", "admin", "comercial", "suporte", "financeiro", "instrutor", "aluno"];

function Acessos() {
  const { pode } = useAcesso();
  if (!pode(VIA, "admin")) return <SemPermissao />;
  return <Tela />;
}

function Tela() {
  const { email: eu, marcas, souSuper, pode } = useAcesso();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["acessos"],
    queryFn: async () => {
      const [a, i, l] = await Promise.all([
        supabase.from("acessos").select("*").order("email").order("id").limit(1000),
        supabase.from("instrutores").select("id,nome,marca_id").order("nome").order("id").limit(1000),
        supabase.from("leads").select("id,nome,marca_id").order("nome").order("id").limit(1000),
      ]);
      if (a.error) throw a.error;
      if (i.error) throw i.error;
      if (l.error) throw l.error;
      return { acessos: a.data, instrutores: i.data, leads: l.data };
    },
  });

  const marcasQueAdministro = marcas.filter((m) => souSuper || pode(m.id, "admin"));
  const perfis = souSuper ? PERFIS : PERFIS.filter((p) => p !== "super" && p !== "admin");
  const [email, setEmail] = useState("");
  const [perfil, setPerfil] = useState("");
  const [marca, setMarca] = useState(marcasQueAdministro.length === 1 ? (marcasQueAdministro[0]?.id ?? "") : "");
  const [vinculo, setVinculo] = useState("");
  const precisaVinculo = perfil === "instrutor" || perfil === "aluno";
  const opcoesVinculo = (perfil === "instrutor" ? q.data?.instrutores : q.data?.leads) ?? [];

  async function incluir(e: FormEvent) {
    e.preventDefault();
    const ok = await executar(
      () =>
        supabase.from("acessos").insert({
          email: email.trim().toLowerCase(),
          perfil: perfil as Perfil,
          marca_id: perfil === "super" ? null : marca,
          instrutor_id: perfil === "instrutor" ? vinculo : null,
          lead_id: perfil === "aluno" ? vinculo : null,
        }),
      "Acesso liberado.",
    );
    if (ok) {
      setEmail("");
      setVinculo("");
      await qc.invalidateQueries({ queryKey: ["acessos"] });
    }
  }

  async function alternar(a: Tables<"acessos">) {
    const ok = await executar(
      () => supabase.from("acessos").update({ ativo: !a.ativo }).eq("id", a.id),
      a.ativo ? "Acesso desativado." : "Acesso reativado.",
    );
    if (ok) await qc.invalidateQueries({ queryKey: ["acessos"] });
  }

  const pronto =
    email.trim() !== "" && perfil !== "" && (perfil === "super" || marca !== "") && (!precisaVinculo || vinculo !== "");

  return (
    <div>
      <Cabecalho titulo="Acessos" descricao="Só entra quem tem um e-mail confirmado liberado aqui." />
      <Cartao className="mb-6">
        <h2 className="mb-3 text-base font-semibold">Liberar acesso</h2>
        <form onSubmit={incluir} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <Campo rotulo="E-mail">
            <Input aria-label="E-mail" type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Campo>
          <Campo rotulo="Perfil">
            <Escolha
              rotulo="Perfil"
              value={perfil}
              onChange={(v) => {
                setPerfil(v);
                setVinculo("");
              }}
              opcoes={perfis.map((p) => ({ v: p, l: rotulo(ROTULO_PERFIL, p) }))}
            />
          </Campo>
          {perfil !== "super" && (
            <Campo rotulo="Marca">
              <Escolha
                rotulo="Marca"
                value={marca}
                onChange={(v) => {
                  setMarca(v);
                  setVinculo("");
                }}
                opcoes={marcasQueAdministro.map((m) => ({ v: m.id, l: m.nome }))}
              />
            </Campo>
          )}
          {precisaVinculo && (
            <Campo rotulo={perfil === "instrutor" ? "Cadastro do instrutor" : "Cadastro do aluno"}>
              <Escolha
                rotulo="Cadastro relacionado"
                value={vinculo}
                onChange={setVinculo}
                placeholder={marca ? "Escolha o cadastro" : "Escolha a marca antes"}
                disabled={!marca}
                opcoes={opcoesVinculo.filter((x) => x.marca_id === marca).map((x) => ({ v: x.id, l: x.nome }))}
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
              q.data.leads.find((l) => l.id === a.lead_id)?.nome;
            const possoMudar = a.email !== eu && (souSuper || (a.perfil !== "super" && a.perfil !== "admin"));
            return (
              <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card p-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{a.email}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {rotulo(ROTULO_PERFIL, a.perfil)}
                    {a.marca_id ? ` · ${marcas.find((m) => m.id === a.marca_id)?.nome ?? a.marca_id}` : " · todas as marcas"}
                    {ligado ? ` · ${ligado}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={a.ativo ? "secondary" : "outline"}>{a.ativo ? "Ativo" : "Desativado"}</Badge>
                  {possoMudar && (
                    <Button variant="outline" size="sm" onClick={() => void alternar(a)}>
                      {a.ativo ? "Desativar" : "Reativar"}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
