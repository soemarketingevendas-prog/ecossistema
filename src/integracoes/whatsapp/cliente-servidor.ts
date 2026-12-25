import { createClient } from "@supabase/supabase-js";
import type { ClienteBanco } from "./armazem-banco.ts";

// Entra no banco com a conta técnica do WhatsApp. Só no servidor: importar isto em uma tela
// levaria o nome das variáveis para o navegador e não funcionaria.
// As quatro variáveis ficam nos segredos da hospedagem, sem prefixo VITE_.

const FOLGA_MS = 60_000;

export interface AmbienteServidor {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  WHATSAPP_CONTA_EMAIL?: string;
  WHATSAPP_CONTA_SENHA?: string;
}

interface Entrada {
  cliente: ClienteBanco;
  venceEm: number;
}

let guardado: { entrada: Promise<Entrada>; venceEm: number } | undefined;

async function entrar(ambiente: AmbienteServidor): Promise<Entrada> {
  const {
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: chave,
    WHATSAPP_CONTA_EMAIL: email,
    WHATSAPP_CONTA_SENHA: password,
  } = ambiente;
  if (!url || !chave || !email || !password) {
    throw new Error("Faltam variáveis da conta técnica do WhatsApp");
  }
  const cliente = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await cliente.auth.signInWithPassword({ email, password });
  // O erro original fica de fora para não levar dados da conta ao registro.
  if (error || !data.session) throw new Error("A conta técnica do WhatsApp não entrou no banco");
  return { cliente, venceEm: (data.session.expires_at ?? 0) * 1000 };
}

/** Reaproveita a mesma entrada enquanto ela vale, para não fazer login a cada aviso. */
export async function clienteServidor(
  ambiente: AmbienteServidor = process.env,
  agora: number = Date.now(),
): Promise<ClienteBanco> {
  // Pedidos ao mesmo tempo esperam o mesmo login.
  if (guardado && guardado.venceEm - FOLGA_MS > agora) return (await guardado.entrada).cliente;
  const novo = { entrada: entrar(ambiente), venceEm: Number.POSITIVE_INFINITY };
  guardado = novo;
  try {
    const { cliente, venceEm } = await novo.entrada;
    novo.venceEm = venceEm;
    return cliente;
  } catch (erro) {
    if (guardado === novo) guardado = undefined;
    throw erro;
  }
}
