import { useState } from "react";
import { toast } from "sonner";

import { Campo, Escolha } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Input } from "@/components/ui/input";
import { deInputLocal } from "@/lib/formato";
import {
  banco,
  useFunisDa,
  useGravar,
  useMoverDa,
  usePartesDa,
  type Etapa,
  type Negocio,
} from "@/modulos/crm/dados/empresa";
import { faltaNoChecklist } from "@/modulos/crm/regras/oportunidade";

import { JanelaDeResponsaveis } from "./responsaveis";

// Lista fechada: motivos escritos à mão não somam no relatório.
const MOTIVOS = [
  "Sem resposta",
  "Preço",
  "Fechou com outro",
  "Vai começar depois",
  "Não é o perfil",
  "Outro",
];

/** Muda a etapa e pergunta o que falta: motivo da perda, data de retorno ou quem cuida da venda. */
export function useMudarEtapa(empresa: string) {
  const mover = useMoverDa(empresa);
  const gravar = useGravar(empresa);
  const partes = usePartesDa(empresa);
  const funis = useFunisDa(empresa);
  const [venda, setVenda] = useState<{ negocio: Negocio; destino: Etapa } | null>(null);
  const [pedido, setPedido] = useState<{ negocio: Negocio; destino: Etapa } | null>(null);
  const [motivo, setMotivo] = useState("");
  const [data, setData] = useState("");

  async function ganhar(negocio: Negocio, destino: Etapa) {
    const funil = funis.data?.find((f) => f.id === negocio.funil_id);
    const incompleto = faltaNoChecklist(funil?.checklist ?? [], negocio.negocio_checklist);
    // Prospecção ganha ainda não é venda. Com o checklist incompleto, o banco recusa e explica.
    if (funil?.modelo === "prospeccao" || incompleto.length > 0) {
      void mover(negocio.id, destino);
      return;
    }
    const catalogo = partes.data ?? (await partes.refetch()).data;
    if (!catalogo) toast.error("Não foi possível abrir os responsáveis. Tente de novo.");
    else if (catalogo.some((p) => p.ativo)) setVenda({ negocio, destino });
    else void mover(negocio.id, destino);
  }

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
    } else if (destino.tipo === "ganho" && negocio.situacao !== "ganho") {
      void ganhar(negocio, destino);
    } else void mover(negocio.id, destino);
  }

  const perdeu = pedido?.destino.tipo === "perdido";
  const janelaDaVenda = venda && (
    <JanelaDeResponsaveis
      empresa={empresa}
      titulo={`Venda ganha: ${venda.negocio.contato.nome}`}
      descricao="Marque o que foi vendido e quem cuida de cada parte. Cada pessoa recebe a atividade e passa a ver este cliente."
      botao="Marcar como ganha"
      fechar={() => setVenda(null)}
      salvar={(escolhidas) =>
        gravar(
          () =>
            banco.rpc("ganhar_venda", {
              p_negocio: venda.negocio.id,
              p_etapa: venda.destino.id,
              p_partes: escolhidas,
            }),
          "Venda ganha. Os responsáveis já receberam as atividades.",
        )
      }
    />
  );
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
  return { mudar, janela: janelaDaVenda ?? janela };
}
