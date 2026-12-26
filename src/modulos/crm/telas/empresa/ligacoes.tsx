import { PhoneIncoming, PhoneMissed, PhoneOutgoing, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Cabecalho, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAcesso } from "@/lib/acesso";
import { DEMONSTRACAO } from "@/lib/demonstracao";
import { fmtDataHora } from "@/lib/formato";
import {
  useCanaisDa,
  useContatosDa,
  useGravar,
  useLigacoesDa,
  whatsapp,
} from "@/modulos/crm/dados/empresa";
import { fmtTempo } from "@/modulos/crm/regras/ligacoes";

import { useLigar } from "./chamada";

const SITUACAO: Record<string, string> = {
  chamando: "Chamando",
  tocando: "Tocando",
  em_ligacao: "Em ligação",
  recusada: "Recusada",
};

export function ListaDeLigacoes({ empresa }: { empresa: string }) {
  const { pode } = useAcesso();
  const q = useLigacoesDa(empresa);
  const contatos = useContatosDa(empresa);
  const canais = useCanaisDa(empresa);
  const gravar = useGravar(empresa);
  const ligar = useLigar();
  const [contato, setContato] = useState("");
  const canal = canais.data?.find((c) => c.usa_ligacoes && c.situacao === "ligado");
  const comTelefone = (contatos.data ?? []).filter((c) => c.telefone);
  const podeLigar = pode(empresa, "admin", "comercial", "suporte", "financeiro");
  return (
    <div>
      <Cabecalho
        titulo="Ligações"
        descricao={
          canal
            ? `Saem pelo número ${canal.numero ?? canal.nome}, pelo WhatsApp.`
            : "Conecte um número em Conexões para ligar."
        }
      >
        {DEMONSTRACAO && canal && podeLigar && (
          <Button
            variant="outline"
            onClick={() =>
              void gravar(() =>
                whatsapp({
                  acao: "simular_chamada",
                  canal: canal.id,
                  contato: comTelefone[0]?.id ?? "",
                }),
              )
            }
          >
            Simular chamada recebida
          </Button>
        )}
      </Cabecalho>
      <Alert className="mb-6 border-amber-300 bg-amber-50 text-amber-950 [&>svg]:text-amber-700">
        <TriangleAlert className="size-4" />
        <AlertDescription>
          Simulado: as ligações ainda não estão ligadas ao serviço.
        </AlertDescription>
      </Alert>
      {podeLigar && (
        <div className="mb-6 flex gap-2 sm:max-w-md">
          <Escolha
            rotulo="Para quem ligar"
            placeholder="Para quem ligar"
            value={contato}
            onChange={setContato}
            opcoes={comTelefone.map((c) => ({ v: c.id, l: c.nome }))}
          />
          <Button disabled={!contato || !canal} onClick={() => void ligar(contato)}>
            Ligar
          </Button>
        </div>
      )}
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <Vazio>Nenhuma ligação ainda.</Vazio>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {q.data.map((l) => {
            const Icone =
              l.situacao === "perdida"
                ? PhoneMissed
                : l.direcao === "entrada"
                  ? PhoneIncoming
                  : PhoneOutgoing;
            const semResposta = l.direcao === "entrada" ? "Perdida" : "Não atendeu";
            return (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <Icone
                  className={`size-4 shrink-0 ${l.situacao === "perdida" ? "text-destructive" : ""}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.contato.nome}</span>
                  <span className="block text-xs text-muted-foreground">
                    {l.direcao === "entrada" ? "Recebida" : "Feita"} em {fmtDataHora(l.inicio)}
                  </span>
                </span>
                <span className="tabular-nums">
                  {l.situacao === "encerrada"
                    ? fmtTempo(l.atendida_em, l.fim)
                    : (SITUACAO[l.situacao] ?? semResposta)}
                </span>
                {podeLigar && (
                  <Button variant="outline" size="sm" onClick={() => void ligar(l.contato_id)}>
                    Ligar
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
