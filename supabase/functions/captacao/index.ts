// Recebe os leads das plataformas de anúncio. As regras e os testes ficam em src/integracoes/captacao.
import { atender } from "../../../src/integracoes/captacao/porta.ts";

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
// Google e "Outra plataforma" funcionam sem estes três. A Meta só liga com todos.
const [app, segredoDoApp, senhaDoAviso] = [
  "META_APP_ID",
  "META_APP_SECRET",
  "META_AVISO_SENHA",
].map((nome) => Deno.env.get(nome));

Deno.serve((pedido) =>
  atender(
    {
      // Sem chave de administrador: o serviço entra no banco como visitante ou como a pessoa da tela.
      rpc: async (nome, args, login) => {
        const r = await fetch(`${url}/rest/v1/rpc/${nome}`, {
          method: "POST",
          headers: {
            apikey: chave,
            authorization: `Bearer ${login ?? chave}`,
            "content-type": "application/json",
          },
          body: JSON.stringify(args),
        });
        const corpo = (await r.json().catch(() => null)) as {
          code?: string;
          message?: string;
        } | null;
        // P0001 é a recusa escrita no banco, feita para a pessoa ler.
        if (!r.ok)
          throw new Error(corpo?.code === "P0001" && corpo.message ? corpo.message : "Banco");
        return corpo;
      },
      meta:
        app && segredoDoApp && senhaDoAviso ? { app, segredo: segredoDoApp, senhaDoAviso } : null,
      buscar: (endereco, opcoes) => fetch(endereco, opcoes),
      registrar: (texto) => console.error(texto),
    },
    pedido,
  ),
);
