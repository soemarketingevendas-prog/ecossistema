// Liga o Google Agenda de cada pessoa. As regras e os testes ficam em src/integracoes/google.
import { atender } from "../../../src/integracoes/google/porta.ts";

declare const Deno: {
  env: { get(nome: string): string | undefined };
  serve(atender: (pedido: Request) => Promise<Response>): void;
};

function segredo(nome: string): string {
  const valor = Deno.env.get(nome);
  if (!valor) throw new Error(`Falta o segredo ${nome}`);
  return valor;
}

/** Projetos novos trazem a chave pública num JSON; os antigos, em SUPABASE_ANON_KEY. */
function chavePublica(): string {
  const novas = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  const chave = novas && (JSON.parse(novas) as Record<string, string>)["default"];
  return chave || segredo("SUPABASE_ANON_KEY");
}

const url = segredo("SUPABASE_URL");
const chave = chavePublica();
// Sem estes dois a tela só mostra que o Google ainda não foi configurado.
const [cliente, segredoDoCliente] = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"].map((nome) =>
  Deno.env.get(nome),
);
// Os sites que podem receber a volta da autorização. GOOGLE_SITES troca o padrão (os endereços do projeto na Vercel).
const origens = new RegExp(
  Deno.env.get("GOOGLE_SITES") ??
    "^https://ecossistema[a-z0-9-]*-soemkts-projects\\.vercel\\.app$|^http://localhost:\\d+$",
);

Deno.serve((pedido) =>
  atender(
    {
      // Sem chave de administrador: o serviço entra no banco como a pessoa da tela.
      rpc: async (nome, args, login) => {
        const r = await fetch(`${url}/rest/v1/rpc/${nome}`, {
          method: "POST",
          headers: {
            apikey: chave,
            authorization: `Bearer ${login}`,
            "content-type": "application/json",
          },
          body: JSON.stringify(args),
        });
        const corpo: unknown = await r.json().catch(() => null);
        if (!r.ok) throw new Error(`Banco ${r.status} em ${nome}`);
        return corpo;
      },
      google: cliente && segredoDoCliente ? { cliente, segredo: segredoDoCliente } : null,
      retorno: `${url}/functions/v1/google-agenda`,
      origens,
      buscar: (endereco, opcoes) => fetch(endereco, opcoes),
      registrar: (texto) => console.error(texto),
    },
    pedido,
  ),
);
