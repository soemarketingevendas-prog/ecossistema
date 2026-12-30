import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Campo, Carregando, Cartao, Escolha, Falha, Vazio } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ETIQUETAS } from "@/marcas/paleta";
import type { PainelCrms } from "@/modulos/base/regras/crms";
import {
  banco,
  useCamposDa,
  useEtiquetasDa,
  useFunisDa,
  useGravar,
  useProdutosDa,
  useSetoresDa,
} from "@/modulos/crm/dados/empresa";
import { Configurar } from "@/modulos/crm/telas/empresa/configurar";

export function Padroes({ padroes }: { padroes: PainelCrms["padroes"] }) {
  const [id, setId] = useState("");
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        O padrão é o que um cliente novo recebe da empresa que vendeu. É separado do funil que a
        própria empresa usa. Mudar aqui não mexe em quem já é cliente.
      </p>
      <Campo rotulo="Padrão de" className="max-w-72">
        <Escolha
          rotulo="Padrão de"
          value={id}
          onChange={setId}
          opcoes={padroes.map((p) => ({ v: p.id, l: p.marca_nome }))}
        />
      </Campo>
      {id && <Padrao key={id} id={id} />}
    </div>
  );
}

function Padrao({ id }: { id: string }) {
  const qc = useQueryClient();
  const funis = useFunisDa(id);
  const produtos = useProdutosDa(id);
  const campos = useCamposDa(id);
  const setores = useSetoresDa(id);
  const etiquetas = useEtiquetasDa(id);
  const [escolhido, setEscolhido] = useState("");
  if (funis.isPending) return <Carregando />;
  if (funis.isError) return <Falha erro={funis.error} />;
  const funil = funis.data.find((f) => f.id === escolhido) ?? funis.data[0];
  const nomes = (l: { nome: string }[] | undefined) =>
    l ? l.map((x) => x.nome).join(", ") || "nenhum" : "…";
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Cartao className="grid content-start gap-3 lg:col-span-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <Campo rotulo="Funil" className="min-w-52">
            <Escolha
              rotulo="Funil"
              value={funil?.id ?? ""}
              onChange={setEscolhido}
              opcoes={funis.data.map((f) => ({ v: f.id, l: f.nome }))}
            />
          </Campo>
          <Configurar
            empresa={id}
            funil={funil}
            principal={funis.data[0]}
            desenha
            escolher={setEscolhido}
            atualizar={() => qc.invalidateQueries({ queryKey: ["crm", id] })}
          />
        </div>
        {funil ? (
          <div className="grid gap-1 text-sm">
            <p>Etapas: {nomes(funil.etapas)}</p>
            <p>Checklist: {funil.checklist.map((c) => c.texto).join(", ") || "nenhum item"}</p>
          </div>
        ) : (
          <Vazio>Sem funil. Crie um em Configurar: sem ele, não dá para criar cliente.</Vazio>
        )}
        <div className="grid gap-1 text-sm text-muted-foreground">
          <p>Produtos: {nomes(produtos.data?.filter((p) => p.ativo))}</p>
          <p>Campos da ficha: {nomes(campos.data)}</p>
        </div>
      </Cartao>
      <Nomes id={id} tabela="setores" titulo="Departamentos" novo="Novo departamento" q={setores} />
      <Nomes id={id} tabela="etiquetas" titulo="Etiquetas" novo="Nova etiqueta" q={etiquetas} />
    </div>
  );
}

function Nomes({
  id,
  tabela,
  titulo,
  novo,
  q,
}: {
  id: string;
  tabela: "setores" | "etiquetas";
  titulo: string;
  novo: string;
  q: { data?: { id: string; nome: string }[] | undefined; isError: boolean; error: unknown };
}) {
  const gravar = useGravar(id);
  const [nome, setNome] = useState("");
  const lista = q.data ?? [];
  async function criar(e: FormEvent) {
    e.preventDefault();
    const cor = tabela === "etiquetas" ? { cor: ETIQUETAS[lista.length % ETIQUETAS.length] } : {};
    const ok = await gravar(
      () =>
        banco
          .from(tabela)
          .insert({ empresa_id: id, nome: nome.trim(), ...cor })
          .select("id"),
      "Incluído no padrão.",
    );
    if (ok) setNome("");
  }
  return (
    <Cartao className="grid content-start gap-3">
      <h3 className="font-semibold">{titulo}</h3>
      {q.isError ? (
        <Falha erro={q.error} />
      ) : !q.data ? (
        <Carregando />
      ) : lista.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {lista.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-2 px-3 py-1 text-sm">
              <span className="min-w-0 break-words">{x.nome}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Tirar ${x.nome}`}
                onClick={() =>
                  void gravar(
                    () => banco.from(tabela).delete().eq("id", x.id).select("id"),
                    "Tirado do padrão.",
                  )
                }
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={criar} className="flex gap-2">
        <Input
          aria-label={novo}
          placeholder={novo}
          maxLength={60}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <Button type="submit" disabled={!nome.trim()}>
          Adicionar
        </Button>
      </form>
    </Cartao>
  );
}
