import { Check, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { iniciais } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { ETIQUETAS, SEM_COR } from "@/marcas/paleta";
import {
  banco,
  useEtiquetasDa,
  useGravar,
  type Contato,
  type Etiqueta,
} from "@/modulos/crm/dados/empresa";

export function Foto({ nome, className }: { nome: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-sidebar text-xs font-semibold text-sidebar-accent-foreground",
        className,
      )}
    >
      {iniciais(nome)}
    </span>
  );
}

export function Selo({ etiqueta }: { etiqueta: Etiqueta }) {
  return (
    <span className="inline-flex items-center gap-1 rounded border bg-card px-1.5 py-0.5 text-xs">
      <span
        aria-hidden
        className="size-2 rounded-full"
        style={{ background: etiqueta.cor ?? SEM_COR }}
      />
      {etiqueta.nome}
    </span>
  );
}

export function Selos({ empresa, contato }: { empresa: string; contato: Contato }) {
  const q = useEtiquetasDa(empresa);
  const minhas = (q.data ?? []).filter((e) =>
    contato.contato_etiquetas.some((c) => c.etiqueta_id === e.id),
  );
  if (minhas.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {minhas.map((e) => (
        <Selo key={e.id} etiqueta={e} />
      ))}
    </span>
  );
}

/** Marca, desmarca e cria etiquetas do contato. */
export function EditorDeEtiquetas({
  empresa,
  contato,
  editar = true,
}: {
  empresa: string;
  contato: Contato;
  editar?: boolean;
}) {
  const q = useEtiquetasDa(empresa);
  const gravar = useGravar(empresa);
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState("");
  const lista = q.data ?? [];

  if (!editar) {
    const temAlguma = lista.some((e) =>
      contato.contato_etiquetas.some((c) => c.etiqueta_id === e.id),
    );
    return temAlguma ? (
      <Selos empresa={empresa} contato={contato} />
    ) : (
      <p className="text-sm text-muted-foreground">Nenhuma etiqueta.</p>
    );
  }

  const marcar = (etiqueta_id: string) =>
    gravar(() =>
      banco
        .from("contato_etiquetas")
        .insert({ empresa_id: empresa, contato_id: contato.id, etiqueta_id })
        .select("etiqueta_id"),
    );
  const desmarcar = (etiqueta_id: string) =>
    gravar(() =>
      banco
        .from("contato_etiquetas")
        .delete()
        .eq("contato_id", contato.id)
        .eq("etiqueta_id", etiqueta_id)
        .select("etiqueta_id"),
    );

  async function criar(e: FormEvent) {
    e.preventDefault();
    let id = "";
    const ok = await gravar(async () => {
      const r = await banco
        .from("etiquetas")
        .insert({
          empresa_id: empresa,
          nome: nome.trim(),
          cor: ETIQUETAS[lista.length % ETIQUETAS.length],
        })
        .select("id");
      id = (r.data?.[0] as { id: string } | undefined)?.id ?? "";
      return r;
    });
    if (!ok) return;
    if (id) await marcar(id);
    setNome("");
    setCriando(false);
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-1.5">
        {lista.map((e) => {
          const tem = contato.contato_etiquetas.some((c) => c.etiqueta_id === e.id);
          return (
            <button
              key={e.id}
              type="button"
              aria-pressed={tem}
              onClick={() => void (tem ? desmarcar(e.id) : marcar(e.id))}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2 text-xs hover:border-ring",
                tem ? "border-foreground bg-card font-medium" : "text-muted-foreground",
              )}
            >
              {tem ? (
                <Check className="size-3" />
              ) : (
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ background: e.cor ?? SEM_COR }}
                />
              )}
              {e.nome}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setCriando(!criando)}
          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-dashed px-2 text-xs hover:border-ring"
        >
          <Plus className="size-3" /> Nova etiqueta
        </button>
      </div>
      {criando && (
        <form onSubmit={criar} className="flex gap-2">
          <Input
            aria-label="Nome da etiqueta"
            placeholder="Nome da etiqueta"
            maxLength={40}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          <Button type="submit" disabled={!nome.trim()}>
            Criar
          </Button>
        </form>
      )}
    </div>
  );
}
