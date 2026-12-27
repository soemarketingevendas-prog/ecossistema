import { useState, type FormEvent, type ReactNode } from "react";

import { Campo } from "@/components/base";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function Janela({
  titulo,
  descricao,
  larga = false,
  fechar,
  children,
}: {
  titulo: ReactNode;
  descricao: string;
  larga?: boolean;
  fechar: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && fechar()}>
      <DialogContent
        className={`max-h-[90vh] overflow-y-auto ${larga ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
      >
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Pergunta antes de uma ação. Com `campo`, também pede um texto. */
export function Confirmar({
  titulo,
  descricao,
  botao,
  campo,
  campoObrigatorio = true,
  bloqueado = false,
  children,
  aoConfirmar,
  fechar,
}: {
  titulo: string;
  descricao: string;
  botao: string;
  campo?: string;
  campoObrigatorio?: boolean;
  /** Falta escolher algo dentro da janela. */
  bloqueado?: boolean;
  children?: ReactNode;
  /** Devolve true quando deu certo: a janela fecha. */
  aoConfirmar: (texto: string) => Promise<boolean>;
  fechar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const ok = await aoConfirmar(texto.trim());
    setEnviando(false);
    if (ok) fechar();
  }
  return (
    <Janela titulo={titulo} descricao={descricao} fechar={fechar}>
      <form onSubmit={enviar} className="grid gap-4">
        {campo && (
          <Campo rotulo={campo}>
            <Input
              aria-label={campo}
              maxLength={300}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
          </Campo>
        )}
        {children}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button
            type="submit"
            disabled={
              enviando || bloqueado || (campo !== undefined && campoObrigatorio && !texto.trim())
            }
          >
            {botao}
          </Button>
        </div>
      </form>
    </Janela>
  );
}
