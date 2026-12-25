import { useState } from "react";
import { toast } from "sonner";

import { Campo, Escolha } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Input } from "@/components/ui/input";
import { deInputLocal } from "@/lib/formato";
import { useMoverDa, type Etapa, type Negocio } from "@/modulos/crm/dados/empresa";

// Lista fechada: motivos escritos à mão não somam no relatório.
const MOTIVOS = [
  "Sem resposta",
  "Preço",
  "Fechou com outro",
  "Vai começar depois",
  "Não é o perfil",
  "Outro",
];

/** Muda a etapa e, quando o funil pede, pergunta o motivo da perda ou a data de retorno. */
export function useMudarEtapa(empresa: string) {
  const mover = useMoverDa(empresa);
  const [pedido, setPedido] = useState<{ negocio: Negocio; destino: Etapa } | null>(null);
  const [motivo, setMotivo] = useState("");
  const [data, setData] = useState("");

  function mudar(negocio: Negocio, destino: Etapa) {
    if (destino.id === negocio.etapa_id) return;
    if (destino.automatica) {
      toast.error(`"${destino.nome}" muda sozinha.`);
      return;
    }
    if (destino.tipo === "perdido" || destino.exige_data) {
      setMotivo("");
      setData("");
      setPedido({ negocio, destino });
    } else void mover(negocio.id, destino);
  }

  const perdeu = pedido?.destino.tipo === "perdido";
  const janela = pedido && (
    <Confirmar
      titulo={
        perdeu
          ? `Marcar ${pedido.negocio.contato.nome} como venda perdida`
          : `Retomar ${pedido.negocio.contato.nome} no futuro`
      }
      descricao={
        perdeu
          ? "O motivo aparece nos relatórios e mostra por que as vendas não fecham."
          : "Escolha quando a equipe deve voltar a falar com este cliente."
      }
      botao={perdeu ? "Marcar como perdida" : "Salvar data"}
      fechar={() => setPedido(null)}
      aoConfirmar={async () => {
        const quando = deInputLocal(data);
        if (perdeu ? !motivo : !quando) {
          toast.error(perdeu ? "Escolha o motivo." : "Escolha a data.");
          return false;
        }
        return mover(
          pedido.negocio.id,
          pedido.destino,
          perdeu ? { motivo_perda: motivo } : { proximo_contato: quando ?? "" },
        );
      }}
    >
      {perdeu ? (
        <Campo rotulo="Motivo da perda">
          <Escolha
            rotulo="Motivo da perda"
            value={motivo}
            onChange={setMotivo}
            opcoes={MOTIVOS.map((m) => ({ v: m, l: m }))}
          />
        </Campo>
      ) : (
        <Campo rotulo="Data para retomar">
          <Input
            type="datetime-local"
            aria-label="Data para retomar"
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        </Campo>
      )}
    </Confirmar>
  );
  return { mudar, janela };
}
