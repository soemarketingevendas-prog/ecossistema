// Entra como cada pessoa da equipe no banco de TESTE e confere o que ela vê. Só lê e tenta o que deve ser recusado.
// Uso, depois do 58: node banco/conferir-equipe.mjs (lê .env.local)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const GRUPO = "elevare elevauto soe soe-sales studio-ufo via-direta viagemads";
const TRES = "soe studio-ufo viagemads";
// nome: [perfil, empresas, empresas em que lê vendas, lê o financeiro]. Sem lista, vale para o grupo todo.
const equipe = {
  matias: ["super", null, null, true],
  neto: ["gestor_crm", null, null, true],
  jennifer: ["gestor_comercial", TRES, TRES, false],
  karoline: ["cs", GRUPO, "", false],
  luan: ["financeiro", GRUPO, null, true],
  luiz: ["comercial", "soe-sales viagemads", "soe-sales viagemads", false],
  elisandra: ["comercial", "studio-ufo", "studio-ufo", false],
  caua: ["trafego", "soe studio-ufo", "", false],
  adalberto: ["trafego", "viagemads", "", false],
  vitor: ["trafego", "viagemads", "", false],
  rui: ["personalizado", TRES, "", false],
  eduardo: ["personalizado", "soe", "", false],
  instrutor: ["instrutor", "via-direta", "", null],
  aluno: ["aluno", "via-direta", null, false],
};
const certo = async (q) => {
  const { data, error } = await q;
  assert.equal(error, null, error?.message);
  return data;
};
const conferir = async ([nome, [perfil, empresas, vendas, financeiro]]) => {
  const c = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { error } = await c.auth.signInWithPassword({
    email: `${nome}@teste.example`,
    password: env.VITE_TESTE_SENHA,
  });
  assert.equal(error, null, `${nome} não entrou: ${error?.message}`);
  const [minhas, negocios, repasses, niveis] = await Promise.all([
    certo(c.rpc("minhas_empresas")),
    certo(c.from("negocios").select("empresa_id")),
    certo(c.from("repasses").select("id")),
    certo(c.rpc("ver_como_opcoes")),
  ]);
  const lista = (l) => [...new Set(l.map((x) => x.empresa_id))].sort().join(" ");
  assert.ok(minhas.length && minhas.every((m) => m.perfil === perfil), `${nome}: perfil`);
  if (empresas !== null) assert.equal(lista(minhas), empresas, `${nome}: empresas`);
  if (vendas !== null) assert.equal(lista(negocios), vendas, `${nome}: vendas`);
  if (financeiro !== null) assert.equal(repasses.length > 0, financeiro, `${nome}: financeiro`);
  assert.equal(niveis.length > 0, nome === "matias", `${nome}: Ver como`);
  if (!["matias", "neto"].includes(nome)) {
    const r = await c
      .from("acessos")
      .insert({ email: "ninguem@teste.example", perfil: "comercial", empresa_id: "soe" });
    assert.match(r.error?.message ?? "entrou", /row-level security/, `${nome}: liberar acesso`);
  }
  console.log(`ok - ${nome}`);
};
const todos = Object.entries(equipe);
for (let i = 0; i < todos.length; i += 7) await Promise.all(todos.slice(i, i + 7).map(conferir));
console.log("Tudo certo.");
