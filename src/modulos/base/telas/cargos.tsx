import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SETORES, type Departamentos, type Setor } from "@/lib/acesso";
import { ROTULO_NIVEL, ROTULO_SETOR, rotulo } from "@/lib/rotulos";
import { ligarCargo, salvarCargo, useCargos, type Cargo } from "@/modulos/base/dados/cargos";

import { SeletorDepartamentos, resumoDepartamentos } from "./seletor-departamentos";

const OPCOES_NIVEL = (["gestor", "equipe"] as const).map((v) => ({
  v,
  l: rotulo(ROTULO_NIVEL, v),
}));

const OPCOES_AREA = SETORES.map((s) => ({ v: s, l: rotulo(ROTULO_SETOR, s) }));

export function SecaoCargos() {
  const qc = useQueryClient();
  const q = useCargos();
  const [form, setForm] = useState<Cargo | "novo" | null>(null);

  async function alternar(c: Cargo) {
    const ok = await ligarCargo(c, !c.ativo);
    if (ok) await qc.invalidateQueries({ queryKey: ["cargos"] });
  }

  return (
    <section aria-labelledby="titulo-cargos" className="mt-8 border-t pt-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titulo-cargos" className="text-lg font-semibold">
            Cargos
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            O cargo sozinho não libera acesso para outras pessoas. Esse poder é marcado na pessoa,
            em cada empresa.
          </p>
        </div>
        <Button type="button" onClick={() => setForm("novo")}>
          Criar cargo
        </Button>
      </div>

      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <Vazio>Nenhum cargo criado ainda.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {q.data.map((c) => {
            const deptos = resumoDepartamentos(c.departamentos);
            return (
              <li
                key={c.id}
                className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{c.nome}</p>
                  <p className="text-sm break-words text-muted-foreground">
                    {rotulo(ROTULO_NIVEL, c.nivel)}, {rotulo(ROTULO_SETOR, c.area)}
                  </p>
                  {deptos.length > 0 && (
                    <p className="mt-0.5 text-xs break-words text-muted-foreground">
                      {deptos.join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Badge variant={c.ativo ? "secondary" : "outline"}>
                    {c.ativo ? "Ativo" : "Desativado"}
                  </Badge>
                  <Button type="button" variant="outline" size="sm" onClick={() => setForm(c)}>
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void alternar(c)}
                  >
                    {c.ativo ? "Desativar" : "Reativar"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {form && (
        <FormCargo
          key={form === "novo" ? "novo" : form.id}
          atual={form === "novo" ? null : form}
          fechar={() => setForm(null)}
        />
      )}
    </section>
  );
}

function FormCargo({ atual, fechar }: { atual: Cargo | null; fechar: () => void }) {
  const qc = useQueryClient();
  const [nome, setNome] = useState(atual?.nome ?? "");
  const [nivel, setNivel] = useState<"" | "gestor" | "equipe">(atual?.nivel ?? "");
  const [area, setArea] = useState<"" | Setor>(atual?.area ?? "");
  const [departamentos, setDepartamentos] = useState<Departamentos>(
    atual ? { ...atual.departamentos } : {},
  );
  const [salvando, setSalvando] = useState(false);

  const nomeLimpo = nome.trim();
  const pronto =
    nomeLimpo.length >= 2 &&
    nomeLimpo.length <= 60 &&
    (nivel === "gestor" || nivel === "equipe") &&
    area !== "" &&
    Boolean(departamentos[area]) &&
    !salvando;

  function escolherArea(valor: string) {
    const s = valor as Setor;
    setArea(s);
    setDepartamentos((atualDeptos) => ({ ...atualDeptos, [s]: "mexer" }));
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!pronto) return;
    setSalvando(true);
    const ok = await salvarCargo(atual?.id ?? null, {
      nome: nomeLimpo,
      nivel,
      area,
      departamentos,
    });
    setSalvando(false);
    if (ok) {
      await qc.invalidateQueries({ queryKey: ["cargos"] });
      fechar();
    }
  }

  return (
    <Janela
      larga
      titulo={atual ? "Editar cargo" : "Criar cargo"}
      descricao={
        atual
          ? "A mudança vale na hora para quem já tem este cargo."
          : "O cargo sozinho não libera acesso para outras pessoas. Esse poder é marcado na pessoa, em cada empresa."
      }
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4">
        <Campo rotulo="Nome">
          <Input
            aria-label="Nome"
            required
            minLength={2}
            maxLength={60}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nível">
            <Escolha
              rotulo="Nível"
              value={nivel}
              onChange={(v) => setNivel(v as "gestor" | "equipe")}
              opcoes={OPCOES_NIVEL}
            />
          </Campo>
          <Campo rotulo="Área">
            <Escolha rotulo="Área" value={area} onChange={escolherArea} opcoes={OPCOES_AREA} />
          </Campo>
        </div>
        <div className="grid gap-2">
          <p className="text-sm font-medium">Departamentos</p>
          <div className="rounded-md border p-3">
            <SeletorDepartamentos
              valor={departamentos}
              aoMudar={setDepartamentos}
              obrigatorio={area || undefined}
              prefixo="cargo-form"
            />
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!pronto}>
            Salvar cargo
          </Button>
        </div>
      </form>
    </Janela>
  );
}
