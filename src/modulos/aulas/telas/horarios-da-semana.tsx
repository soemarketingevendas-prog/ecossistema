import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Campo, Carregando, Escolha, Falha } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { executar } from "@/lib/executar";
import { DIAS } from "@/lib/rotulos";

/** Dias e horas em que o instrutor atende. Usada na ficha dele e na agenda dele. */
export function HorariosDaSemana({ id, editar }: { id: string; editar: boolean }) {
  const qc = useQueryClient();
  const [dia, setDia] = useState("1");
  const [inicio, setInicio] = useState("08:00");
  const [fim, setFim] = useState("12:00");
  const q = useQuery({
    queryKey: ["agenda", id, "disponibilidade"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("disponibilidade")
        .select("*")
        .eq("instrutor_id", id)
        .order("dia_semana")
        .order("inicio");
      if (error) throw error;
      return data;
    },
  });
  const recarregar = () => qc.invalidateQueries({ queryKey: ["agenda", id] });
  // Dois horários que se cruzam fariam a mesma hora aparecer duas vezes na agenda.
  const cruza = (q.data ?? []).some(
    (d) => d.dia_semana === Number(dia) && d.inicio.slice(0, 5) < fim && d.fim.slice(0, 5) > inicio,
  );

  async function incluir(e: FormEvent) {
    e.preventDefault();
    const ok = await executar(
      () =>
        supabase
          .from("disponibilidade")
          .insert({ instrutor_id: id, dia_semana: Number(dia), inicio, fim }),
      "Horário adicionado.",
    );
    if (ok) await recarregar();
  }
  async function excluir(linha: string) {
    const ok = await executar(
      () => supabase.from("disponibilidade").delete().eq("id", linha).select("id"),
      "Horário retirado.",
    );
    if (ok) await recarregar();
  }

  return (
    <>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum horário informado.</p>
      ) : (
        <ul className="grid gap-1.5 text-sm md:grid-cols-2">
          {q.data.map((d) => (
            <li
              key={d.id}
              className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
            >
              <span>
                {DIAS[d.dia_semana]}, {d.inicio.slice(0, 5)} às {d.fim.slice(0, 5)}
              </span>
              {editar && (
                <Button variant="outline" size="sm" onClick={() => void excluir(d.id)}>
                  Excluir
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editar && (
        <form
          onSubmit={incluir}
          className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px_120px_auto] sm:items-end"
        >
          <Campo rotulo="Dia">
            <Escolha
              rotulo="Dia"
              value={dia}
              onChange={setDia}
              opcoes={DIAS.map((l, n) => ({ v: String(n), l }))}
            />
          </Campo>
          <Campo rotulo="Início">
            <Input
              aria-label="Início"
              type="time"
              required
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Fim">
            <Input
              aria-label="Fim"
              type="time"
              required
              value={fim}
              onChange={(e) => setFim(e.target.value)}
            />
          </Campo>
          <Button type="submit" variant="outline" disabled={fim <= inicio || cruza}>
            Adicionar horário
          </Button>
          {cruza && (
            <p className="text-xs text-muted-foreground sm:col-span-4">
              Este horário cruza com outro do mesmo dia.
            </p>
          )}
        </form>
      )}
    </>
  );
}
