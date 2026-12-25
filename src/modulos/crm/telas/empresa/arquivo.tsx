import { useQuery } from "@tanstack/react-query";
import { Download, FileText, Mic, Play, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { executar } from "@/lib/executar";
import { whatsapp, type Mensagem } from "@/modulos/crm/dados/empresa";
import { nomeDoTipo } from "@/modulos/crm/regras/arquivos";
import { fmtTempo } from "@/modulos/crm/regras/ligacoes";

const pedirLink = async (mensagem: string) => {
  const r = await whatsapp({ acao: "arquivo", mensagem });
  if (r.error || !r.data?.url) throw new Error(r.error?.message ?? "Arquivo indisponível.");
  return r.data.url;
};

/** Foto e áudio abrem sozinhos. Vídeo e documento só baixam quando a pessoa pede. */
export function ArquivoDaMensagem({ mensagem: m }: { mensagem: Mensagem }) {
  const [assistir, setAssistir] = useState(false);
  // shortcut: um pedido por foto ou áudio, pedir em lote se conversas longas ficarem lentas.
  const q = useQuery({
    queryKey: ["whatsapp-arquivo", m.id],
    queryFn: () => pedirLink(m.id),
    enabled: !!m.arquivo && (m.tipo === "imagem" || m.tipo === "audio" || assistir),
    // O link vale uma hora.
    staleTime: 50 * 60_000,
    gcTime: 50 * 60_000,
  });
  const nome = nomeDoTipo(m.tipo);

  if (!m.arquivo) return <p className="italic">{nome} ainda não disponível</p>;
  if (q.isError)
    return (
      <button type="button" className="min-h-8 underline" onClick={() => void q.refetch()}>
        {nome} não abriu. Tentar de novo
      </button>
    );
  if (m.tipo === "arquivo")
    return (
      <button
        type="button"
        className="flex min-h-10 max-w-full items-center gap-2 text-left underline"
        onClick={() =>
          void executar(async () => {
            const a = document.createElement("a");
            a.href = await pedirLink(m.id);
            a.download = m.arquivo_nome ?? "arquivo";
            a.click();
            return { error: null };
          })
        }
      >
        <FileText className="size-5 shrink-0" />
        <span className="min-w-0 truncate">{m.arquivo_nome ?? "Arquivo"}</span>
        <Download className="size-4 shrink-0" aria-label="Baixar" />
      </button>
    );
  if (m.tipo === "video" && !assistir)
    return (
      <button
        type="button"
        className="flex min-h-10 items-center gap-2 underline"
        onClick={() => setAssistir(true)}
      >
        <Play className="size-5" /> Ver vídeo
      </button>
    );
  if (!q.data) return <p role="status">Abrindo {nome.toLowerCase()}…</p>;
  if (m.tipo === "imagem")
    return (
      <a href={q.data} target="_blank" rel="noreferrer" aria-label="Abrir foto em outra aba">
        <img src={q.data} alt="Foto da conversa" className="max-h-72 max-w-full rounded" />
      </a>
    );
  if (m.tipo === "video")
    return <video src={q.data} controls autoPlay className="max-h-72 max-w-full rounded" />;
  return <audio src={q.data} controls aria-label="Áudio da conversa" className="max-w-full" />;
}

/** O que vai junto com a próxima mensagem. */
export function Anexo({ arquivo, tirar }: { arquivo: File; tirar: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(arquivo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [arquivo]);
  return (
    <div className="flex items-center gap-3 border-t p-3 text-sm">
      {url && arquivo.type.startsWith("image/") && (
        <img src={url} alt="" className="size-12 rounded object-cover" />
      )}
      {url && arquivo.type.startsWith("audio/") ? (
        <audio src={url} controls aria-label="Ouvir antes de enviar" className="min-w-0 flex-1" />
      ) : (
        <span className="min-w-0 flex-1 truncate">{arquivo.name}</span>
      )}
      <Button type="button" variant="ghost" size="icon" aria-label="Tirar arquivo" onClick={tirar}>
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

/** Grava pelo microfone. Ao parar, o áudio fica como anexo para ouvir antes de enviar. */
export function Gravador({
  pronto,
  desligado,
}: {
  pronto: (audio: File) => void;
  desligado: boolean;
}) {
  const gravador = useRef<MediaRecorder | null>(null);
  const saiu = useRef(false);
  const [inicio, setInicio] = useState<string | null>(null);
  const [agora, setAgora] = useState(0);

  useEffect(() => {
    if (!inicio) return;
    const t = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [inicio]);
  // Trocar de conversa solta o microfone e descarta a gravação.
  useEffect(() => {
    saiu.current = false;
    return () => {
      saiu.current = true;
      if (gravador.current?.state === "recording") gravador.current.stop();
    };
  }, []);

  async function comecar() {
    let som: MediaStream;
    try {
      som = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("O microfone não foi liberado. Permita o uso no navegador e tente de novo.");
      return;
    }
    const soltar = () => som.getTracks().forEach((t) => t.stop());
    if (saiu.current) return soltar();
    const g = new MediaRecorder(som);
    const partes: Blob[] = [];
    g.ondataavailable = (e) => partes.push(e.data);
    g.onstop = () => {
      soltar();
      if (saiu.current) return;
      setInicio(null);
      const tipo = (g.mimeType || "audio/webm").split(";")[0]!;
      pronto(new File(partes, `audio.${tipo.split("/")[1]}`, { type: tipo }));
    };
    g.start();
    gravador.current = g;
    setAgora(Date.now());
    setInicio(new Date().toISOString());
  }

  if (!inicio)
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Gravar áudio"
        disabled={desligado}
        onClick={() => void comecar()}
      >
        <Mic className="size-5" />
      </Button>
    );
  return (
    <Button type="button" variant="destructive" onClick={() => gravador.current?.stop()}>
      Parar {fmtTempo(inicio, agora)}
    </Button>
  );
}
