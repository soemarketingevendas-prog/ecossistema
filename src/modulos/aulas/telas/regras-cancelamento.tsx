import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Campo } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { executar } from "@/lib/executar";
import { VIA } from "@/lib/rotulos";
import type { RegrasAula } from "@/modulos/aulas/regras/aulas";

const PRAZOS = [
  ["prazo_cancelar_horas", "Prazo para cancelar, em horas antes da aula"],
  ["prazo_remarcar_horas", "Prazo para pedir remarcação, em horas antes da aula"],
] as const;

export function RegrasCancelamento({ atuais, fechar }: { atuais: RegrasAula; fechar: () => void }) {
  const qc = useQueryClient();
  const [regras, setRegras] = useState(atuais);
  const [enviando, setEnviando] = useState(false);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const ok = await executar(
      () => supabase.from("regras_aula").update(regras).eq("empresa_id", VIA).select("empresa_id"),
      "Regras salvas.",
    );
    setEnviando(false);
    if (!ok) return;
    await qc.invalidateQueries({ queryKey: ["regras-aula"] });
    fechar();
  }
  return (
    <Janela
      titulo="Regras de cancelamento"
      descricao="Valem para as aulas já marcadas também. O aluno vê a regra antes de cancelar."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4">
        {PRAZOS.map(([campo, nome]) => (
          <Campo key={campo} rotulo={nome}>
            <Input
              type="number"
              min={0}
              max={168}
              required
              aria-label={nome}
              value={regras[campo]}
              onChange={(e) => setRegras({ ...regras, [campo]: e.target.valueAsNumber || 0 })}
            />
          </Campo>
        ))}
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={regras.tardia_consome}
            onCheckedChange={(v) => setRegras({ ...regras, tardia_consome: v === true })}
          />
          Cobrar a aula de quem cancela fora do prazo
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button type="submit" disabled={enviando}>
            Salvar regras
          </Button>
        </div>
      </form>
    </Janela>
  );
}
