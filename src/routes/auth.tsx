import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Campo } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { ROTULO_PERFIL, rotulo } from "@/lib/rotulos";
import { VERSAO } from "@/lib/versao";
import { nomeDaMarca } from "@/marcas";
import { idDe } from "@/modulos/base/regras/entrada";

export const Route = createFileRoute("/auth")({
  // De que link a pessoa veio: ela não deve ler ROTA aqui.
  validateSearch: (s: Record<string, unknown>): { empresa?: string } =>
    typeof s["empresa"] === "string" ? { empresa: idDe(s["empresa"]) } : {},
  head: () => ({
    meta: [
      { title: "Entrar" },
      { name: "description", content: "Acesso restrito." },
      { property: "og:title", content: "Entrar" },
      { property: "og:description", content: "Acesso restrito." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Entrar,
});

// Só no computador de quem desenvolve: o site publicado não tem estes botões nem a senha.
const SENHA_TESTE = import.meta.env.DEV ? import.meta.env["VITE_TESTE_SENHA"] : undefined;
const PERFIS_TESTE = Object.keys(ROTULO_PERFIL);

type Modo = "entrar" | "criar" | "esqueci";

function traduzir(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) {
    return "Confirme seu e-mail antes de entrar. Veja sua caixa de entrada.";
  }
  if (m.includes("already registered")) return "Este e-mail já tem senha. Use Entrar.";
  if (m.includes("password")) return "Senha fraca. Use pelo menos 8 caracteres.";
  if (m.includes("rate limit") || m.includes("security purposes")) {
    return "Muitas tentativas. Espere um pouco e tente de novo.";
  }
  return "Não foi possível concluir. Tente de novo.";
}

const TITULO: Record<Modo, string> = {
  entrar: "Entrar",
  criar: "Criar senha",
  esqueci: "Esqueci a senha",
};

function Entrar() {
  const navigate = useNavigate();
  const { empresa } = Route.useSearch();
  const [modo, setModo] = useState<Modo>("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/inicio", replace: true });
    });
  }, [navigate]);

  function trocar(m: Modo) {
    setModo(m);
    setAviso("");
    setSenha("");
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setAviso("");
    const mail = email.trim().toLowerCase();
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password: senha });
        if (error) toast.error(traduzir(error.message));
        else await navigate({ to: "/inicio", replace: true });
      } else if (modo === "criar") {
        if (senha.length < 8) {
          toast.error("Use pelo menos 8 caracteres na senha.");
          return;
        }
        const { error } = await supabase.auth.signUp({
          email: mail,
          password: senha,
          options: {
            emailRedirectTo: window.location.origin + (empresa ? `/entrar/${empresa}` : ""),
          },
        });
        if (error) toast.error(traduzir(error.message));
        else {
          setAviso(
            "Enviamos um e-mail de confirmação. Abra o link para confirmar e depois entre com sua senha.",
          );
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) toast.error(traduzir(error.message));
        else setAviso("Se este e-mail tiver cadastro, enviamos um link para criar uma nova senha.");
      }
    } catch {
      toast.error("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  async function entrarComo(perfil: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email: `${perfil}@teste.example`,
      password: SENHA_TESTE,
    });
    if (error) toast.error(traduzir(error.message));
    else await navigate({ to: "/inicio", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <p className="mb-4 text-center text-lg font-semibold tracking-tight">
          {empresa ? nomeDaMarca(empresa) : "ROTA"}
        </p>
        <div className="rounded-lg border bg-card p-6">
          <h1 className="text-xl font-semibold">{TITULO[modo]}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {modo === "entrar" && "Use o e-mail liberado pelo administrador."}
            {modo === "criar" && "Primeiro acesso? Crie sua senha com o e-mail liberado."}
            {modo === "esqueci" && "Enviamos um link para você criar uma nova senha."}
          </p>
          <form onSubmit={enviar} className="mt-5 grid gap-4">
            <Campo rotulo="E-mail">
              <Input
                type="email"
                autoComplete="email"
                required
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-label="E-mail"
              />
            </Campo>
            {modo !== "esqueci" && (
              <Campo rotulo="Senha">
                <Input
                  type="password"
                  autoComplete={modo === "entrar" ? "current-password" : "new-password"}
                  required
                  maxLength={72}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  aria-label="Senha"
                />
              </Campo>
            )}
            {aviso && (
              <p role="status" className="rounded-md border bg-accent px-3 py-2 text-sm">
                {aviso}
              </p>
            )}
            <Button type="submit" disabled={enviando}>
              {modo === "entrar" ? "Entrar" : modo === "criar" ? "Criar senha" : "Enviar link"}
            </Button>
          </form>
          <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
            {modo !== "entrar" && (
              <button type="button" className="underline" onClick={() => trocar("entrar")}>
                Já tenho senha
              </button>
            )}
            {modo !== "criar" && (
              <button type="button" className="underline" onClick={() => trocar("criar")}>
                Criar senha
              </button>
            )}
            {modo !== "esqueci" && (
              <button type="button" className="underline" onClick={() => trocar("esqueci")}>
                Esqueci a senha
              </button>
            )}
          </div>
        </div>
        {SENHA_TESTE && (
          <div className="mt-4 rounded-lg border bg-card p-4">
            <p className="mb-2 text-sm font-medium">Teste interno: entrar como</p>
            <div className="flex flex-wrap gap-2">
              {PERFIS_TESTE.map((p) => (
                <Button key={p} variant="outline" size="sm" onClick={() => void entrarComo(p)}>
                  {rotulo(ROTULO_PERFIL, p)}
                </Button>
              ))}
            </div>
          </div>
        )}
        <p className="mt-4 text-center text-xs text-muted-foreground">{VERSAO}</p>
      </div>
    </div>
  );
}
