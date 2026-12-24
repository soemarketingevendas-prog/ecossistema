import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Cabecalho, Campo, Carregando, Falha, SemPermissao, Vazio } from "@/components/base";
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
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { ROTULO_ETAPA_INSTRUTOR, VIA, rotulo } from "@/lib/rotulos";

export const Route = createFileRoute("/_authenticated/instrutores/")({
  head: () => ({ meta: [{ title: "Cadastro de instrutor — Via Direta" }] }),
  component: Lista,
});

function Lista() {
  const { pode } = useAcesso();
  const [novo, setNovo] = useState(false);
  const ver = pode(VIA, "admin", "comercial", "suporte", "financeiro");
  const q = useQuery({
    queryKey: ["instrutores"],
    enabled: ver,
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
  if (!ver) return <SemPermissao />;

  return (
    <div>
      <Cabecalho titulo="Cadastro de instrutor" descricao="Instrutores independentes da central.">
        {pode(VIA, "admin", "comercial", "suporte") && (
          <Button onClick={() => setNovo(true)}>Novo instrutor</Button>
        )}
      </Cabecalho>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <Vazio>Nenhum instrutor cadastrado ainda.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {q.data.map((i) => (
            <li key={i.id}>
              <Link
                to="/instrutores/$id"
                params={{ id: i.id }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-card p-4 hover:border-ring"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.nome}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {i.cidade}
                    {i.categorias.length > 0 ? ` · ${i.categorias.join(" e ")}` : ""}
                  </p>
                </div>
                <Badge variant="secondary">{rotulo(ROTULO_ETAPA_INSTRUTOR, i.etapa)}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {novo && <Novo fechar={() => setNovo(false)} />}
    </div>
  );
}

function Novo({ fechar }: { fechar: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [nome, setNome] = useState("");
  const [cidade, setCidade] = useState("");
  const [bairros, setBairros] = useState("");
  const [cats, setCats] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const { data, error } = await supabase
      .from("instrutores")
      .insert({
        marca_id: VIA,
        nome: nome.trim(),
        cidade: cidade.trim(),
        bairros: bairros
          .split(",")
          .map((b) => b.trim())
          .filter(Boolean),
        categorias: cats,
      })
      .select("id")
      .single();
    setSalvando(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["instrutores"] });
    await navigate({ to: "/instrutores/$id", params: { id: data.id } });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && fechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo instrutor</DialogTitle>
          <DialogDescription>O restante do cadastro é preenchido na próxima tela.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="grid gap-4">
          <Campo rotulo="Nome">
            <Input aria-label="Nome" required maxLength={200} value={nome} onChange={(e) => setNome(e.target.value)} />
          </Campo>
          <Campo rotulo="Cidade">
            <Input aria-label="Cidade" required maxLength={100} value={cidade} onChange={(e) => setCidade(e.target.value)} />
          </Campo>
          <Campo rotulo="Bairros que atende, separados por vírgula">
            <Input aria-label="Bairros" maxLength={500} value={bairros} onChange={(e) => setBairros(e.target.value)} />
          </Campo>
          <div className="flex gap-4 text-sm">
            {["A", "B"].map((c) => (
              <label key={c} className="flex items-center gap-2">
                <Checkbox
                  checked={cats.includes(c)}
                  onCheckedChange={(v) =>
                    setCats(v === true ? [...cats, c].sort() : cats.filter((x) => x !== c))
                  }
                />
                Categoria {c}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={fechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando || !nome.trim() || !cidade.trim()}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
