import { Mic, MicOff, Phone, PhoneOff } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  useCanaisDa,
  useGravar,
  useLigacoesDa,
  whatsapp,
  type AcaoWhatsapp,
  type Ligacao,
} from "@/modulos/crm/dados/empresa";
import { fmtTempo } from "@/modulos/crm/regras/ligacoes";

import { Foto } from "./comum";

const Ctx = createContext<(contato: string) => Promise<void>>(async () => {});
/** Liga para um contato pelo primeiro número conectado para ligações. */
export const useLigar = () => useContext(Ctx);

const VIVAS = ["chamando", "tocando", "em_ligacao"];

/** Fica por cima de todas as telas da empresa: trocar de tela não derruba a ligação. */
export function Ligacoes({ empresa, children }: { empresa: string; children: ReactNode }) {
  const canais = useCanaisDa(empresa);
  const ligacoes = useLigacoesDa(empresa);
  const gravar = useGravar(empresa);
  const viva = ligacoes.data?.find((l) => VIVAS.includes(l.situacao));
  const pedir = (acao: AcaoWhatsapp) => gravar(() => whatsapp(acao));

  async function ligar(contato: string) {
    if (viva) {
      toast.error("Termine a ligação atual antes de começar outra.");
      return;
    }
    const canal = canais.data?.find((c) => c.usa_ligacoes && c.situacao === "ligado");
    if (!canal) {
      toast.error("Nenhum número conectado para ligações. Conecte um em Conexões.");
      return;
    }
    await pedir({ acao: "ligar", canal: canal.id, contato });
  }
  return (
    <Ctx.Provider value={ligar}>
      {children}
      {viva && <Painel key={viva.id} ligacao={viva} pedir={pedir} />}
    </Ctx.Provider>
  );
}

function Painel({
  ligacao: l,
  pedir,
}: {
  ligacao: Ligacao;
  pedir: (a: AcaoWhatsapp) => Promise<boolean>;
}) {
  const [agora, setAgora] = useState(() => Date.now());
  const [mudo, setMudo] = useState(false);
  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const tocando = l.situacao === "tocando";
  return (
    <section
      aria-label="Ligação"
      className="fixed right-4 bottom-4 z-40 w-[calc(100vw-2rem)] max-w-xs rounded-xl bg-sidebar p-4 text-sidebar-accent-foreground shadow-lg"
    >
      <div className="flex items-center gap-3">
        <Foto nome={l.contato.nome} className="bg-sidebar-accent" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{l.contato.nome}</p>
          <p className="text-sm tabular-nums" role="status">
            {tocando
              ? "Está ligando para você"
              : l.situacao === "chamando"
                ? "Chamando…"
                : fmtTempo(l.atendida_em, agora)}
          </p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        {tocando ? (
          <>
            <Button
              className="flex-1 bg-green-700 text-white hover:bg-green-800"
              onClick={() => void pedir({ acao: "atender", ligacao: l.id })}
            >
              <Phone className="size-4" /> Atender
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => void pedir({ acao: "recusar", ligacao: l.id })}
            >
              <PhoneOff className="size-4" /> Recusar
            </Button>
          </>
        ) : (
          <>
            {l.situacao === "em_ligacao" && (
              <Button
                variant="secondary"
                className="flex-1"
                aria-pressed={mudo}
                onClick={() => setMudo(!mudo)}
              >
                {mudo ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                {mudo ? "Sem som" : "Microfone"}
              </Button>
            )}
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => void pedir({ acao: "desligar", ligacao: l.id })}
            >
              <PhoneOff className="size-4" /> Desligar
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
