import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Campo, Carregando, Escolha, Falha } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { executar } from "@/lib/executar";
import { fmtData } from "@/lib/formato";
import { ROTULO_CAMBIO, rotulo } from "@/lib/rotulos";

type Veiculo = Tables<"veiculos">;

export function VeiculosDoInstrutor({ id, editar }: { id: string; editar: boolean }) {
  const qc = useQueryClient();
  const recarregar = () => qc.invalidateQueries({ queryKey: ["instrutor", id] });
  const [form, setForm] = useState<Veiculo | "novo" | null>(null);
  const [excluindo, setExcluindo] = useState<Veiculo | null>(null);
  const q = useQuery({
    queryKey: ["instrutor", id, "veiculos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("veiculos")
        .select("*")
        .eq("instrutor_id", id)
        .order("modelo");
      if (error) throw error;
      return data;
    },
  });
  return (
    <>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum veículo cadastrado.</p>
      ) : (
        <ul className="grid gap-2">
          {q.data.map((v) => {
            const faltas = [
              !v.crlv_ok && "CRLV",
              !v.faixa_ok && "faixa",
              !v.estado_ok && "estado",
              !v.seguro_ok && "seguro",
            ].filter(Boolean);
            return (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {v.modelo} {v.ano}
                    {v.placa ? `, placa ${v.placa}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {v.tipo === "moto"
                      ? "Moto"
                      : `Carro, ${rotulo(ROTULO_CAMBIO, v.cambio).toLowerCase()}`}
                    {v.duplo_comando ? ", duplo comando" : ""}
                    {v.crlv_validade ? `, CRLV até ${fmtData(v.crlv_validade)}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {faltas.length === 0
                      ? "Tudo conferido"
                      : `Falta conferir: ${faltas.join(", ")}`}
                  </p>
                </div>
                {editar && (
                  <div className="flex shrink-0 gap-2">
                    <Button variant="outline" size="sm" onClick={() => setForm(v)}>
                      Editar
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setExcluindo(v)}>
                      Excluir
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editar && (
        <Button variant="outline" className="mt-3" onClick={() => setForm("novo")}>
          Adicionar veículo
        </Button>
      )}
      {form && (
        <VeiculoForm
          id={id}
          atual={form === "novo" ? null : form}
          salvo={recarregar}
          fechar={() => setForm(null)}
        />
      )}
      {excluindo && (
        <Confirmar
          titulo={`Excluir ${excluindo.modelo} ${excluindo.ano}?`}
          descricao={
            q.data?.length === 1
              ? "É o único veículo dele. Sem veículo, o instrutor some da busca."
              : "O veículo sai do cadastro. Não dá para desfazer."
          }
          botao="Excluir veículo"
          fechar={() => setExcluindo(null)}
          aoConfirmar={async () => {
            const ok = await executar(
              () => supabase.from("veiculos").delete().eq("id", excluindo.id).select("id"),
              "Veículo excluído.",
            );
            if (ok) await recarregar();
            return ok;
          }}
        />
      )}
    </>
  );
}

const CONFERENCIAS = [
  ["duplo_comando", "Tem duplo comando"],
  ["crlv_ok", "CRLV conferido"],
  ["faixa_ok", "Faixa de identificação conferida"],
  ["estado_ok", "Estado do veículo conferido"],
  ["seguro_ok", "Seguro conferido"],
] as const;

function VeiculoForm({
  id,
  atual,
  salvo,
  fechar,
}: {
  id: string;
  atual: Veiculo | null;
  salvo: () => Promise<void>;
  fechar: () => void;
}) {
  const [f, setF] = useState({
    tipo: atual?.tipo ?? "carro",
    modelo: atual?.modelo ?? "",
    ano: atual ? String(atual.ano) : "",
    placa: atual?.placa ?? "",
    cambio: atual?.cambio ?? "manual",
    proprietario: atual?.proprietario ?? "",
    crlv_validade: atual?.crlv_validade ?? "",
    duplo_comando: atual?.duplo_comando ?? false,
    crlv_ok: atual?.crlv_ok ?? false,
    faixa_ok: atual?.faixa_ok ?? false,
    estado_ok: atual?.estado_ok ?? false,
    seguro_ok: atual?.seguro_ok ?? false,
  });
  const campo = (k: "modelo" | "ano" | "placa" | "proprietario" | "crlv_validade") => ({
    value: f[k],
    onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
  });

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const campos = {
      ...f,
      modelo: f.modelo.trim(),
      ano: Number(f.ano),
      placa: f.placa.trim().toUpperCase() || null,
      cambio: f.tipo === "moto" ? null : f.cambio,
      proprietario: f.proprietario.trim() || null,
      crlv_validade: f.crlv_validade || null,
    };
    const ok = await executar(
      () =>
        atual
          ? supabase.from("veiculos").update(campos).eq("id", atual.id).select("id")
          : supabase.from("veiculos").insert({ instrutor_id: id, ...campos }),
      "Veículo salvo.",
    );
    if (ok) {
      await salvo();
      fechar();
    }
  }

  return (
    <Janela
      titulo={atual ? "Editar veículo" : "Adicionar veículo"}
      descricao="Carro com até 12 anos, moto com até 8."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Tipo">
          <Escolha
            rotulo="Tipo"
            value={f.tipo}
            onChange={(v) => setF({ ...f, tipo: v })}
            opcoes={[
              { v: "carro", l: "Carro" },
              { v: "moto", l: "Moto" },
            ]}
          />
        </Campo>
        {f.tipo === "carro" && (
          <Campo rotulo="Câmbio">
            <Escolha
              rotulo="Câmbio"
              value={f.cambio}
              onChange={(v) => setF({ ...f, cambio: v })}
              opcoes={[
                { v: "manual", l: "Manual" },
                { v: "automatico", l: "Automático" },
              ]}
            />
          </Campo>
        )}
        <Campo rotulo="Modelo">
          <Input aria-label="Modelo" required maxLength={100} {...campo("modelo")} />
        </Campo>
        <Campo rotulo="Ano">
          <Input aria-label="Ano" type="number" required min={1980} max={2100} {...campo("ano")} />
        </Campo>
        <Campo rotulo="Placa">
          <Input aria-label="Placa" maxLength={10} {...campo("placa")} />
        </Campo>
        <Campo rotulo="Proprietário">
          <Input aria-label="Proprietário" maxLength={200} {...campo("proprietario")} />
        </Campo>
        <Campo rotulo="Validade do CRLV">
          <Input aria-label="Validade do CRLV" type="date" {...campo("crlv_validade")} />
        </Campo>
        <div className="grid gap-2 text-sm sm:col-span-2">
          {CONFERENCIAS.map(([k, texto]) => (
            <label key={k} className="flex items-center gap-2">
              <Checkbox checked={f[k]} onCheckedChange={(v) => setF({ ...f, [k]: v === true })} />
              {texto}
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!f.modelo.trim() || !f.ano}>
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}
