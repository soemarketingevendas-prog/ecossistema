import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Campo } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — Ecossistema" },
      { name: "description", content: "Crie uma nova senha para o portal Ecossistema." },
      { property: "og:title", content: "Nova senha — Ecossistema" },
      { property: "og:description", content: "Crie uma nova senha para o portal Ecossistema." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NovaSenha,
});

function NovaSenha() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (senha.length < 8) {
      toast.error("Use pelo menos 8 caracteres na senha.");
      return;
    }
    setEnviando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setEnviando(false);
    if (error) {
      toast.error("Link inválido ou vencido. Peça um novo em Esqueci a senha.");
      return;
    }
    toast.success("Senha alterada.");
    await navigate({ to: "/painel", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <form onSubmit={enviar} className="grid w-full max-w-sm gap-4 rounded-lg border bg-card p-6">
        <h1 className="text-xl font-semibold">Nova senha</h1>
        <Campo rotulo="Nova senha">
          <Input
            type="password"
            autoComplete="new-password"
            required
            maxLength={72}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            aria-label="Nova senha"
          />
        </Campo>
        <Button type="submit" disabled={enviando}>
          Salvar senha
        </Button>
      </form>
    </div>
  );
}
