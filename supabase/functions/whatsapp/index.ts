// Junta as peças do WhatsApp no Supabase. As regras e os testes ficam em src/integracoes/whatsapp.
import { acessoDoPedido } from "../../../src/integracoes/whatsapp/acesso-banco.ts";
import { criarArmazemBanco } from "../../../src/integracoes/whatsapp/armazem-banco.ts";
import { clienteServidor } from "../../../src/integracoes/whatsapp/cliente-servidor.ts";
import { atender } from "../../../src/integracoes/whatsapp/porta.ts";
import { criarConectorUazapi } from "../../../src/integracoes/whatsapp/uazapi/conector.ts";

declare const Deno: {
  env: { get(nome: string): string | undefined };
  serve(atender: (pedido: Request) => Promise<Response>): void;
};
declare const EdgeRuntime: { waitUntil(tarefa: Promise<unknown>): void };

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
const registrar = (texto: string) => console.error(texto);

// Ao iniciar, diz pelo nome (nunca pelo valor) o que falta: a porta esconde o motivo da falha.
for (const nome of [
  "ORKESIO_URL",
  "ORKESIO_ADMIN_TOKEN",
  "WHATSAPP_CONTA_EMAIL",
  "WHATSAPP_CONTA_SENHA",
]) {
  if (!Deno.env.get(nome)) registrar(`Falta o segredo ${nome}`);
}
if (!(Deno.env.get("ORKESIO_URL") ?? "https://").startsWith("https://"))
  registrar("O segredo ORKESIO_URL precisa começar com https://");

Deno.serve((pedido) =>
  atender(
    {
      entrar: (p) => acessoDoPedido(p, url, chave),
      urlDosAvisos: (canal) => `${url}/functions/v1/whatsapp/avisos/${canal}`,
      registrar,
      dependencias: async () => ({
        conector: criarConectorUazapi({
          url: segredo("ORKESIO_URL"),
          adminToken: segredo("ORKESIO_ADMIN_TOKEN"),
        }),
        armazem: criarArmazemBanco(
          await clienteServidor({
            SUPABASE_URL: url,
            SUPABASE_PUBLISHABLE_KEY: chave,
            WHATSAPP_CONTA_EMAIL: segredo("WHATSAPP_CONTA_EMAIL"),
            WHATSAPP_CONTA_SENHA: segredo("WHATSAPP_CONTA_SENHA"),
          }),
          "uazapi",
        ),
        registrar,
        depois: (tarefa) => EdgeRuntime.waitUntil(tarefa),
      }),
    },
    pedido,
  ),
);
