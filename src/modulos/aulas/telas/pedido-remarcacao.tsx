import { useState } from "react";

import { Campo } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { executar } from "@/lib/executar";
import { deInputLocal, fmtDataHora } from "@/lib/formato";
import { useRecarregarOperacao } from "@/modulos/aulas/dados/pacotes";
import type { Pedido } from "@/modulos/aulas/dados/remarcacao";

/** O aluno propõe outro horário para a aula. */
export function PedirRemarcacao({
  aula,
  fechar,
}: {
  aula: { id: string; inicio: string };
  fechar: () => void;
}) {
  const recarregar = useRecarregarOperacao();
  const [quando, setQuando] = useState("");
  return (
    <Confirmar
      titulo="Pedir outro horário"
      descricao={`Aula de ${fmtDataHora(aula.inicio)}. Ela continua marcada até o pedido ser aceito.`}
      campo="Motivo"
      botao="Enviar pedido"
      fechar={fechar}
      aoConfirmar={async (motivo) => {
        const ok = await executar(
          () =>
            supabase.rpc("pedir_remarcacao", {
              p_aula: aula.id,
              p_inicio: deInputLocal(quando) as string,
              p_motivo: motivo,
            }),
          "Pedido enviado. Avisamos aqui quando responderem.",
        );
        if (ok) await recarregar();
        return ok;
      }}
    >
      <Campo rotulo="Novo dia e horário">
        <Input
          type="datetime-local"
          required
          aria-label="Novo dia e horário"
          value={quando}
          onChange={(e) => setQuando(e.target.value)}
        />
      </Campo>
    </Confirmar>
  );
}

/** Mostra o pedido pendente e, para quem decide, os botões de resposta. */
export function PedidoPendente({ pedido, decide }: { pedido: Pedido; decide: boolean }) {
  const recarregar = useRecarregarOperacao();
  const [recusando, setRecusando] = useState(false);
  async function responder(aceita: boolean, resposta?: string) {
    const ok = await executar(
      () =>
        supabase.rpc("responder_remarcacao", {
          p_pedido: pedido.id,
          p_aceita: aceita,
          ...(resposta ? { p_resposta: resposta } : {}),
        }),
      aceita ? "Horário trocado." : "Pedido recusado.",
    );
    if (ok) await recarregar();
    return ok;
  }
  return (
    <div className="grid gap-2 rounded-md border p-3 text-sm">
      <p>
        {decide ? "O aluno pediu" : "Você pediu"} para mudar para{" "}
        <strong>{fmtDataHora(pedido.inicio)}</strong>. Motivo: {pedido.motivo}
      </p>
      {decide ? (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void responder(true)}>Aceitar novo horário</Button>
          <Button variant="outline" onClick={() => setRecusando(true)}>
            Recusar
          </Button>
        </div>
      ) : (
        <p className="text-muted-foreground">Esperando resposta.</p>
      )}
      {recusando && (
        <Confirmar
          titulo="Recusar o novo horário"
          descricao="A aula continua no horário de antes."
          campo="Motivo"
          botao="Recusar pedido"
          fechar={() => setRecusando(false)}
          aoConfirmar={(texto) => responder(false, texto)}
        />
      )}
    </div>
  );
}
