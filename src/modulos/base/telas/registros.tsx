import { useEffect, useState } from "react";

import {
  Cabecalho,
  Campo,
  Carregando,
  Escolha,
  Falha,
  SemPermissao,
  Vazio,
} from "@/components/base";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SETORES, useAcesso, type Setor } from "@/lib/acesso";
import { fmtDataHora } from "@/lib/formato";
import { ROTULO_SETOR, rotulo } from "@/lib/rotulos";
import {
  useAtividades,
  useErros,
  type Atividade,
  type Erro,
  type FiltroRegistros,
} from "@/modulos/base/dados/registros";
import { porOrdemDoGrupo } from "@/modulos/base/regras/capa";
import { veRegistrosDa, veRegistrosDoGrupo } from "@/modulos/base/regras/navegacao";
import { EntradasEmClientes } from "@/modulos/base/telas/entrada-no-cliente";
import {
  ROTULO_TIPO_ERRO,
  departamentoDa,
  fraseDe,
  mudancasDe,
} from "@/modulos/base/regras/registros";

const PERIODOS = [
  { v: "1", l: "Hoje" },
  { v: "7", l: "7 dias" },
  { v: "30", l: "30 dias" },
  { v: "90", l: "90 dias" },
];

const OPCOES_DEPARTAMENTO = [
  { v: "todos", l: "Todos" },
  ...SETORES.map((s) => ({ v: s, l: rotulo(ROTULO_SETOR, s) })),
];

function comoObjeto(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** Sem empresa: registros do grupo, com filtro. Com empresa: só os dela. */
export function Registros({ empresa: fixa }: { empresa?: string } = {}) {
  const acesso = useAcesso();
  const { empresas, ve } = acesso;
  const veAtividades = fixa
    ? veRegistrosDa(fixa, acesso) && ve(fixa, "admin")
    : empresas.some((e) => e.tipo === "propria" && ve(e.id, "admin"));
  const veErros = fixa ? veRegistrosDa(fixa, acesso) : veRegistrosDoGrupo(acesso);
  if (!veAtividades && !veErros) return <SemPermissao />;
  return <Tela veAtividades={veAtividades} fixa={fixa} />;
}

function Tela({ veAtividades, fixa }: { veAtividades: boolean; fixa: string | undefined }) {
  const { empresas, souSuper, ve, rota } = useAcesso();
  // As entradas em clientes são do grupo: o banco entrega todas ao Diretor do grupo e, aos outros, as próprias.
  const veEntradas = !fixa && rota;
  const [aba, setAba] = useState<"atividades" | "erros" | "entradas">(
    veAtividades ? "atividades" : "erros",
  );
  const [empresa, setEmpresa] = useState("todas");
  const [departamento, setDepartamento] = useState("todos");
  const [pessoaInput, setPessoaInput] = useState("");
  const [pessoa, setPessoa] = useState("");
  const [dias, setDias] = useState("7");

  useEffect(() => {
    const t = window.setTimeout(() => setPessoa(pessoaInput), 300);
    return () => window.clearTimeout(t);
  }, [pessoaInput]);

  const abaAtual = aba === "atividades" && !veAtividades ? "erros" : aba;
  const empresasVisiveis = empresas
    .filter((e) =>
      abaAtual === "atividades"
        ? e.tipo === "propria" && ve(e.id, "admin")
        : (e.tipo === "propria" && ve(e.id, "admin", "gestor_crm")) ||
          (e.tipo === "cliente" && (souSuper || ve(e.id, "gestor_crm"))),
    )
    .sort(porOrdemDoGrupo);
  const empresaValida =
    fixa ??
    (empresa !== "todas" && empresasVisiveis.some((e) => e.id === empresa) ? empresa : "todas");

  const filtro: FiltroRegistros = {
    empresa: empresaValida === "todas" ? null : empresaValida,
    departamento: departamento === "todos" ? null : (departamento as Setor),
    pessoa,
    dias: Number(dias),
  };

  const atividades = useAtividades(filtro, veAtividades && abaAtual === "atividades");
  const erros = useErros(filtro, abaAtual === "erros");

  const nomeEmpresa = (id: string | null) =>
    id ? (empresas.find((e) => e.id === id)?.nome ?? "Cliente") : "Grupo";

  return (
    <div>
      <Cabecalho
        titulo="Registros"
        descricao="Acompanhe o que mudou no sistema e os erros que aconteceram."
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
        {!fixa && (
          <Campo rotulo="Empresa" className="w-full sm:w-48">
            <Escolha
              rotulo="Empresa"
              value={empresaValida}
              onChange={setEmpresa}
              opcoes={[
                { v: "todas", l: "Todas" },
                ...empresasVisiveis.map((e) => ({ v: e.id, l: e.nome })),
              ]}
            />
          </Campo>
        )}
        <Campo rotulo="Departamento" className="w-full sm:w-48">
          <Escolha
            rotulo="Departamento"
            value={departamento}
            onChange={setDepartamento}
            opcoes={OPCOES_DEPARTAMENTO}
          />
        </Campo>
        <Campo rotulo="Pessoa" className="w-full sm:w-56">
          <Input
            aria-label="Pessoa"
            type="search"
            placeholder="Parte do e-mail"
            maxLength={255}
            value={pessoaInput}
            onChange={(e) => setPessoaInput(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Período" className="w-full sm:w-40">
          <Escolha rotulo="Período" value={dias} onChange={setDias} opcoes={PERIODOS} />
        </Campo>
      </div>

      <Tabs value={abaAtual} onValueChange={(v) => setAba(v as typeof aba)}>
        <TabsList>
          {veAtividades && <TabsTrigger value="atividades">Atividades</TabsTrigger>}
          <TabsTrigger value="erros">Erros</TabsTrigger>
          {veEntradas && <TabsTrigger value="entradas">Entradas em clientes</TabsTrigger>}
        </TabsList>

        {veEntradas && (
          <TabsContent value="entradas" className="mt-4">
            {abaAtual === "entradas" && <EntradasEmClientes dias={Number(dias)} pessoa={pessoa} />}
          </TabsContent>
        )}

        {veAtividades && (
          <TabsContent value="atividades" className="mt-4">
            {atividades.isPending ? (
              <Carregando />
            ) : atividades.isError ? (
              <Falha erro={atividades.error} />
            ) : atividades.data.length === 0 ? (
              <Vazio>Nenhuma atividade neste período.</Vazio>
            ) : (
              <>
                <ul className="grid gap-2">
                  {atividades.data.map((a) => (
                    <LinhaAtividade key={a.id} atividade={a} empresa={nomeEmpresa(a.empresa_id)} />
                  ))}
                </ul>
                {atividades.hasNextPage && (
                  <div className="mt-4 flex justify-center">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={atividades.isFetchingNextPage}
                      onClick={() => void atividades.fetchNextPage()}
                    >
                      {atividades.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
                    </Button>
                  </div>
                )}
              </>
            )}
          </TabsContent>
        )}

        <TabsContent value="erros" className="mt-4">
          {erros.isPending ? (
            <Carregando />
          ) : erros.isError ? (
            <Falha erro={erros.error} />
          ) : erros.data.length === 0 ? (
            <Vazio>Nenhum erro neste período.</Vazio>
          ) : (
            <>
              <ul className="grid gap-2">
                {erros.data.map((e) => (
                  <LinhaErro key={e.id} erro={e} empresa={nomeEmpresa(e.empresa_id)} />
                ))}
              </ul>
              {erros.hasNextPage && (
                <div className="mt-4 flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={erros.isFetchingNextPage}
                    onClick={() => void erros.fetchNextPage()}
                  >
                    {erros.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function LinhaAtividade({ atividade: a, empresa }: { atividade: Atividade; empresa: string }) {
  const [aberto, setAberto] = useState(false);
  const depto = departamentoDa(a.tabela);
  const mudancas = mudancasDe(comoObjeto(a.antes), comoObjeto(a.depois));

  return (
    <li className="grid gap-2 rounded-lg border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium break-words">{fraseDe(a.acao, a.tabela)}</p>
          <p className="mt-0.5 text-xs break-words text-muted-foreground">
            {[
              fmtDataHora(a.criado_em),
              a.autor ?? "Sistema",
              empresa,
              depto ? rotulo(ROTULO_SETOR, depto) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={aberto}
          onClick={() => setAberto((v) => !v)}
        >
          {aberto ? "Ocultar mudanças" : "Ver mudanças"}
        </Button>
      </div>
      {aberto && (
        <div className="border-t pt-2">
          {mudancas.length === 0 ? (
            <p className="text-xs text-muted-foreground">Sem detalhes de mudança.</p>
          ) : (
            <ul className="grid gap-1 text-xs">
              {mudancas.map((m) => (
                <li key={m.campo} className="[overflow-wrap:anywhere]">
                  <span className="font-medium">{m.campo}:</span> de {m.antes} para {m.depois}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function LinhaErro({ erro: e, empresa }: { erro: Erro; empresa: string }) {
  return (
    <li className="grid gap-1.5 rounded-lg border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="destructive">{rotulo(ROTULO_TIPO_ERRO, e.tipo)}</Badge>
        <span className="text-xs text-muted-foreground tabular-nums">
          {fmtDataHora(e.criado_em)}
        </span>
        <span className="text-xs break-words text-muted-foreground">{e.autor}</span>
      </div>
      <p className="font-medium [overflow-wrap:anywhere]">{e.mensagem}</p>
      <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">
        {[
          empresa,
          e.departamento ? rotulo(ROTULO_SETOR, e.departamento) : null,
          `Tela: ${e.tela}`,
          e.codigo ? `Código: ${e.codigo}` : null,
          e.versao ? `Versão: ${e.versao}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </li>
  );
}
