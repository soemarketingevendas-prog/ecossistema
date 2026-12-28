import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";

import { useAcesso } from "@/lib/acesso";
import { banco } from "@/modulos/crm/dados/empresa";
import { leadEParaMim } from "@/modulos/crm/regras/captacao";

function tocar() {
  try {
    const som = new AudioContext();
    const nota = som.createOscillator();
    const volume = som.createGain();
    nota.connect(volume);
    volume.connect(som.destination);
    nota.frequency.value = 880;
    volume.gain.setValueAtTime(0.1, som.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, som.currentTime + 0.4);
    nota.start();
    nota.stop(som.currentTime + 0.4);
    nota.onended = () => void som.close();
  } catch {
    // Sem som, o aviso na tela continua valendo.
  }
}

interface Chegada {
  empresa_id: string;
  nome: string;
  canal: string;
  campanha: string;
  responsavel: string | null;
}

/** Avisa na hora quem deve atender o lead que acabou de chegar. O banco só entrega o que a pessoa pode ver. */
export function AvisoDeLead() {
  const { email, pode } = useAcesso();
  const navigate = useNavigate();
  useEffect(() => {
    const canal = banco
      .channel("leads-novos")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "captacao_envios" },
        (mudanca: { new: Chegada }) => {
          const lead = mudanca.new;
          const gestao = pode(lead.empresa_id, "admin", "gestor_comercial");
          if (!leadEParaMim(lead.responsavel, email, gestao)) return;
          const titulo = `Novo lead: ${lead.nome}`;
          const detalhe = `${lead.canal}, campanha ${lead.campanha}${lead.responsavel ? "" : ". Ainda sem responsável"}`;
          const avisos = "Notification" in window ? Notification.permission : "denied";
          toast(titulo, {
            description: detalhe,
            duration: 20000,
            action: {
              label: "Abrir contatos",
              onClick: () =>
                void navigate({
                  to: "/marca/$marcaId/$tela",
                  params: { marcaId: lead.empresa_id, tela: "contatos" },
                }),
            },
            ...(avisos === "default"
              ? {
                  cancel: {
                    label: "Avisar fora desta aba",
                    onClick: () => void Notification.requestPermission(),
                  },
                }
              : {}),
          });
          tocar();
          if (avisos === "granted" && document.hidden) new Notification(titulo, { body: detalhe });
        },
      )
      .subscribe();
    return () => void banco.removeChannel(canal);
  }, [email, pode, navigate]);
  return null;
}
