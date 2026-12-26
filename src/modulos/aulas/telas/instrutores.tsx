import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Cabecalho, Campo, Carregando, Falha, SemPermissao, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { traduzirErro } from "@/lib/executar";
import { ROTULO_ETAPA_INSTRUTOR, VIA, rotulo } from "@/lib/rotulos";

export function Instrutores() {
  const { pode, ve } = useAcesso();
  const [novo, setNovo] = useState(false);
  const ver = ve(VIA, "admin", "comercial", "suporte", "financeiro");
  const q = useQuery({
    queryKey: ["instrutores"],
    enabled: ver,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutores")
        .select("id,nome,cidade,bairros,categorias,etapa")
        .eq("empresa_id", VIA)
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
                    {i.categorias.length > 0 ? `, categoria ${i.categorias.join(" e ")}` : ""}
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
  const [f, setF] = useState({ nome: "", telefone: "", email: "", cidade: "", bairros: "" });
  const [cats, setCats] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const campo = (k: keyof typeof f, max: number) => ({
    value: f[k],
    maxLength: max,
    onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
  });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    // O vendedor grava o telefone por aqui, mas não lê os dados pessoais depois.
    const { data, error } = await supabase.rpc("cadastrar_instrutor", {
      p_nome: f.nome.trim(),
      p_cidade: f.cidade.trim(),
      p_bairros: f.bairros
        .split(",")
        .map((b) => b.trim())
        .filter(Boolean),
      p_categorias: cats,
      p_telefone: f.telefone.trim(),
      ...(f.email.trim() ? { p_email: f.email.trim() } : {}),
    });
    setSalvando(false);
    if (error) {
      toast.error(traduzirErro(error));
      return;
    }
    await qc.invalidateQueries({ queryKey: ["instrutores"] });
    await navigate({ to: "/instrutores/$id", params: { id: data } });
  }

  return (
    <Janela
      titulo="Novo instrutor"
      descricao="Os documentos e o veículo entram na próxima tela."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" className="sm:col-span-2">
          <Input aria-label="Nome" required {...campo("nome", 200)} />
        </Campo>
        <Campo rotulo="Telefone">
          <Input aria-label="Telefone" inputMode="tel" required {...campo("telefone", 30)} />
        </Campo>
        <Campo rotulo="E-mail">
          <Input aria-label="E-mail" type="email" {...campo("email", 255)} />
        </Campo>
        <Campo rotulo="Cidade">
          <Input aria-label="Cidade" required {...campo("cidade", 100)} />
        </Campo>
        <Campo rotulo="Bairros, separados por vírgula">
          <Input aria-label="Bairros" {...campo("bairros", 500)} />
        </Campo>
        <div className="flex gap-4 text-sm sm:col-span-2">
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
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={salvando || !f.nome.trim() || !f.cidade.trim() || !f.telefone.trim()}
          >
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}
