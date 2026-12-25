import assert from "node:assert/strict";
import { afterEach, test, vi } from "vitest";
import { clienteServidor } from "../cliente-servidor.ts";

const AMBIENTE = {
  SUPABASE_URL: "https://banco.test",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_teste",
  WHATSAPP_CONTA_EMAIL: "servidor@eco.test",
  WHATSAPP_CONTA_SENHA: "senha-de-teste",
};
const HORA = 3_600_000;

afterEach(() => vi.unstubAllGlobals());

function banco(status = 200) {
  const falso = vi.fn(async () =>
    Response.json(
      status === 200
        ? {
            access_token: "a.b.c",
            refresh_token: "r",
            token_type: "bearer",
            expires_in: 3600,
            expires_at: Math.floor((Date.now() + HORA) / 1000),
            user: { id: "u1" },
          }
        : { code: status, msg: "Invalid login credentials" },
      { status },
    ),
  );
  vi.stubGlobal("fetch", falso);
  return falso;
}

test("falha sem expor a conta e deixa tentar de novo; depois entra uma vez só até vencer", async () => {
  await assert.rejects(clienteServidor({}), /Faltam variáveis/);
  banco(400);
  await assert.rejects(
    clienteServidor(AMBIENTE),
    (e: Error) => !`${e.stack}`.includes("senha-de-teste") && /não entrou/.test(e.message),
  );
  const falso = banco();
  const [a, b] = await Promise.all([clienteServidor(AMBIENTE), clienteServidor(AMBIENTE)]);
  assert.equal(a, b);
  assert.equal(await clienteServidor(AMBIENTE), a);
  assert.equal(falso.mock.calls.length, 1);
  assert.notEqual(await clienteServidor(AMBIENTE, Date.now() + HORA), a);
  assert.equal(falso.mock.calls.length, 2);
});
