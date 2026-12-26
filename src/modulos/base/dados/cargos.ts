import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Departamentos, Setor } from "@/lib/acesso";
import { executar } from "@/lib/executar";

export interface Cargo {
  id: string;
  nome: string;
  nivel: "gestor" | "equipe";
  area: Setor;
  departamentos: Departamentos;
  ativo: boolean;
}
export type CargoNovo = Omit<Cargo, "id" | "ativo">;

export const useCargos = () =>
  useQuery({
    queryKey: ["cargos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cargos")
        .select("id,nome,nivel,area,departamentos,ativo")
        .order("nome");
      if (error) throw error;
      return data as Cargo[];
    },
  });

/** id null cria. Só o Diretor do grupo passa no banco. */
export function salvarCargo(id: string | null, c: CargoNovo) {
  const linha = { ...c, nome: c.nome.trim() };
  return executar(
    () =>
      id
        ? supabase.from("cargos").update(linha).eq("id", id).select("id")
        : supabase.from("cargos").insert(linha),
    id ? "Cargo atualizado." : "Cargo criado.",
  );
}

export const ligarCargo = (c: Cargo, ativo: boolean) =>
  executar(
    () => supabase.from("cargos").update({ ativo }).eq("id", c.id).select("id"),
    ativo ? "Cargo reativado." : "Cargo desativado. Quem já tem continua com ele.",
  );

/** Soma departamentos ao cargo de uma pessoa, em uma empresa. */
export const liberarDepartamentos = (acesso: string, departamentos: Departamentos) =>
  executar(
    () => supabase.from("acessos").update({ departamentos }).eq("id", acesso).select("id"),
    "Departamentos atualizados.",
  );
