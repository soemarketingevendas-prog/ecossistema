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
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAcesso, type Perfil } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { ROTULO_PERFIL, VIA, rotulo } from "@/lib/rotulos";

const DO_GRUPO: Perfil[] = ["super", "gestor_crm"];
const PERFIS: Perfil[] = [
  ...DO_GRUPO,
  "admin",
  "comercial",
  "suporte",
  "financeiro",
  "instrutor",
  "aluno",
];

export function Acessos() {
  const { pode } = useAcesso();
  if (!pode(VIA, "admin")) return <SemPermissao />;
  return <Tela />;
}

function Tela() {
  const { email: eu, empresas, souSuper, pode } = useAcesso();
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
  const [email, setEmail] = useState("");
  const [perfil, setPerfil] = useState("");
  const [empresa, setEmpresa] = useState(minhas.length === 1 ? (minhas[0]?.id ?? "") : "");
  const [vinculo, setVinculo] = useState("");
  const doGrupo = DO_GRUPO.includes(perfil as Perfil);
  const precisaVinculo = perfil === "instrutor" || perfil === "aluno";
  const perfis = souSuper ? PERFIS : PERFIS.filter((p) => !DO_GRUPO.includes(p) && p !== "admin");
  const cadastros = (
    (perfil === "instrutor" ? q.data?.instrutores : q.data?.contatos) ?? []
  ).filter((x) => x.empresa_id === empresa);
  const pronto =
    email.trim() !== "" &&
    perfil !== "" &&
    (doGrupo || empresa !== "") &&
    (!precisaVinculo || vinculo !== "");

  async function incluir(e: FormEvent) {
    e.preventDefault();
    const ok = await executar(
      () =>
        supabase.from("acessos").insert({
          email: email.trim().toLowerCase(),
          perfil: perfil as Perfil,
          empresa_id: doGrupo ? null : empresa,
          instrutor_id: perfil === "instrutor" ? vinculo : null,
          contato_id: perfil === "aluno" ? vinculo : null,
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
      () => supabase.from("acessos").update({ ativo: !a.ativo }).eq("id", a.id).select("id"),
      a.ativo ? "Acesso desativado." : "Acesso reativado.",
    );
    if (ok) await qc.invalidateQueries({ queryKey: ["acessos"] });
  }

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
          {!doGrupo && (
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
              a.email !== eu &&
              (souSuper || (!DO_GRUPO.includes(a.perfil) && a.perfil !== "admin"));
            return (
              <li
                key={a.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card p-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{a.email}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {[
                      rotulo(ROTULO_PERFIL, a.perfil),
                      a.empresa_id
                        ? (empresas.find((m) => m.id === a.empresa_id)?.nome ?? a.empresa_id)
                        : "todas as empresas",
                      ligado,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={a.ativo ? "secondary" : "outline"}>
                    {a.ativo ? "Ativo" : "Desativado"}
                  </Badge>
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
