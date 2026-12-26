import { Link } from "@tanstack/react-router";
import { MessageCircle, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Campo, Dado, Escolha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { deInputLocal, fmtDataHora, paraInputLocal } from "@/lib/formato";
import { haQuantoTempo } from "@/lib/semana";
import {
  banco,
  useConversasDa,
  useFunisDa,
  useGravar,
  type Negocio,
} from "@/modulos/crm/dados/empresa";

import { EditorDeEtiquetas } from "./comum";
import { useLigar } from "./chamada";
import { useMudarEtapa } from "./mudar-etapa";
import { NovaTarefa } from "./tarefas";

export function usePodeMudar(empresa: string) {
  const { email, pode } = useAcesso();
  return (n: { responsavel: string | null }) =>
    pode(empresa, "admin", "gestor_comercial", "suporte") ||
    (pode(empresa, "comercial") && n.responsavel === email);
}

/** Os dados da venda. Aparece na ficha do pipeline e ao lado da conversa. */
export function Oportunidade({ empresa, negocio: n }: { empresa: string; negocio: Negocio }) {
  const { pode } = useAcesso();
  const funis = useFunisDa(empresa);
  const gravar = useGravar(empresa);
  const { mudar, janela } = useMudarEtapa(empresa);
  const [tarefa, setTarefa] = useState(false);
  const [valor, setValor] = useState(String(n.valor));
  const [proximo, setProximo] = useState(paraInputLocal(n.proximo_contato));
  const podeMudar = usePodeMudar(empresa)(n);
  const podeCriarTarefa = pode(
    empresa,
    "admin",
    "comercial",
    "suporte",
    "financeiro",
    "cs",
    "social_media",
    "trafego",
    "treinador",
    "gestor_crm",
  );
  const etapas = funis.data?.find((f) => f.id === n.funil_id)?.etapas ?? [];
  const numero = Number(valor.replace(",", "."));

  function salvar(e: FormEvent) {
    e.preventDefault();
    void gravar(
      () =>
        banco
          .from("negocios")
          .update({ valor: numero, proximo_contato: deInputLocal(proximo) })
          .eq("id", n.id)
          .select("id"),
      "Oportunidade salva.",
    );
  }

  return (
    <div className="grid gap-4">
      <Campo rotulo="Etapa">
        <Escolha
          rotulo="Etapa"
          disabled={!podeMudar}
          value={n.etapa_id}
          onChange={(id) => {
            const destino = etapas.find((e) => e.id === id);
            if (destino) mudar(n, destino);
          }}
          opcoes={etapas
            .filter((e) => !e.automatica || e.id === n.etapa_id)
            .map((e) => ({ v: e.id, l: e.nome }))}
        />
      </Campo>
      {n.motivo_perda && <Dado rotulo="Motivo da perda">{n.motivo_perda}</Dado>}
      <form onSubmit={salvar} className="grid gap-3">
        <Campo rotulo="Valor (R$)">
          <Input
            aria-label="Valor (R$)"
            inputMode="decimal"
            disabled={!podeMudar}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Próximo contato">
          <Input
            type="datetime-local"
            aria-label="Próximo contato"
            disabled={!podeMudar}
            value={proximo}
            onChange={(e) => setProximo(e.target.value)}
          />
        </Campo>
        {podeMudar && (
          <Button type="submit" variant="outline" disabled={!(numero >= 0)}>
            Salvar
          </Button>
        )}
      </form>
      <dl className="grid grid-cols-2 gap-3">
        <Dado rotulo="Telefone">{n.contato.telefone ?? "—"}</Dado>
        <Dado rotulo="Cidade">{n.contato.cidade ?? "—"}</Dado>
        <Dado rotulo="Origem">{n.contato.origem ?? "—"}</Dado>
        <Dado rotulo="Nesta etapa">{haQuantoTempo(n.etapa_desde)}</Dado>
        <div className="col-span-2">
          <Dado rotulo="Responsável">{n.responsavel ?? "Sem responsável"}</Dado>
        </div>
      </dl>
      <div className="grid gap-1.5">
        <p className="text-sm font-medium">Etiquetas</p>
        <EditorDeEtiquetas empresa={empresa} contato={n.contato} editar={podeMudar} />
      </div>
      {podeCriarTarefa && (
        <Button type="button" variant="outline" onClick={() => setTarefa(true)}>
          Nova tarefa
        </Button>
      )}
      <Historico empresa={empresa} negocio={n} podeEscrever={podeMudar} />
      {janela}
      {tarefa && (
        <NovaTarefa empresa={empresa} contato={n.contato_id} fechar={() => setTarefa(false)} />
      )}
    </div>
  );
}

function Historico({
  empresa,
  negocio,
  podeEscrever,
}: {
  empresa: string;
  negocio: Negocio;
  podeEscrever: boolean;
}) {
  const { email } = useAcesso();
  const gravar = useGravar(empresa);
  const [nota, setNota] = useState("");
  async function anotar(e: FormEvent) {
    e.preventDefault();
    const texto = nota.trim();
    const ok = await gravar(
      () =>
        banco
          .from("negocio_historico")
          .insert({ negocio_id: negocio.id, tipo: "nota", texto, autor: email })
          .select("id"),
      "Anotação salva.",
    );
    if (ok) setNota("");
  }
  const passos = [...negocio.negocio_historico].reverse();
  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">Histórico</p>
      {podeEscrever && (
        <form onSubmit={anotar} className="flex gap-2">
          <Input
            aria-label="Anotação"
            placeholder="Escreva uma anotação"
            maxLength={500}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
          <Button type="submit" variant="outline" disabled={!nota.trim()}>
            Anotar
          </Button>
        </form>
      )}
      <ul className="grid gap-1.5 text-sm">
        {passos.map((h, i) => (
          <li key={i} className="border-l-2 pl-2 text-muted-foreground">
            {h.texto}
          </li>
        ))}
        {passos.length === 0 && <li className="text-muted-foreground">Nada anotado ainda.</li>}
      </ul>
    </div>
  );
}

export function FichaDaOportunidade({
  empresa,
  negocio,
  fechar,
}: {
  empresa: string;
  negocio: Negocio;
  fechar: () => void;
}) {
  const { pode, temModulo } = useAcesso();
  const ligar = useLigar();
  const comConversas = temModulo(empresa, "conversas");
  const conversas = useConversasDa(empresa, comConversas);
  const conversa = conversas.data?.find((c) => c.contato_id === negocio.contato_id);
  const podeLigar = pode(empresa, "admin", "comercial", "suporte", "financeiro");
  return (
    <Janela
      titulo={negocio.contato.nome}
      descricao={`Chegou em ${fmtDataHora(negocio.criado_em)}`}
      fechar={fechar}
    >
      {comConversas && (conversa || (podeLigar && negocio.contato.telefone)) && (
        <div className="flex flex-wrap gap-2">
          {conversa && (
            <Button asChild variant="outline">
              <Link
                to="/marca/$marcaId/$tela"
                params={{ marcaId: empresa, tela: "inbox" }}
                search={{ conversa: conversa.id }}
              >
                <MessageCircle className="size-4" /> Abrir conversa
              </Link>
            </Button>
          )}
          {podeLigar && negocio.contato.telefone && (
            <Button
              variant="outline"
              onClick={() => {
                fechar();
                void ligar(negocio.contato_id);
              }}
            >
              <Phone className="size-4" /> Ligar
            </Button>
          )}
        </div>
      )}
      <Oportunidade empresa={empresa} negocio={negocio} />
    </Janela>
  );
}
