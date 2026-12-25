// Entra como cada perfil no banco de TESTE e prova as regras. Deixa a aula e o prazo como encontrou; ficam os pedidos e duas reuniões de teste.
// Uso: node banco/conferir.mjs (lê .env.local)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const novo = () =>
  createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
const p = {};
for (const perfil of [
  "super",
  "admin",
  "comercial",
  "suporte",
  "financeiro",
  "instrutor",
  "aluno",
]) {
  p[perfil] = novo();
  const { error } = await p[perfil].auth.signInWithPassword({
    email: `${perfil}@teste.example`,
    password: env.VITE_TESTE_SENHA,
  });
  assert.equal(error, null, `${perfil} não entrou: ${error?.message}`);
}
const certo = async (q) => {
  const { data, error } = await q;
  assert.equal(error, null, error?.message);
  return data;
};
const recusa = async (q, trecho) => {
  const { error } = await q;
  assert.ok(error, `devia recusar: ${trecho}`);
  assert.match(error.message, new RegExp(trecho));
};
const conta = async (c, t) => (await certo(c.from(t).select("*"))).length;
const ok = (t) => console.log("ok -", t);

// Quem não entrou não lê nada
const fora = novo();
for (const t of [
  "contatos",
  "instrutores",
  "instrutor_pagamento",
  "aulas",
  "regras_aula",
  "integracao_chaves",
])
  await recusa(fora.from(t).select("*"), "permission denied");
await recusa(fora.rpc("minhas_aulas"), "permission denied");
ok("sem entrar, nenhuma tabela nem função abre");

// Dados sensíveis do instrutor
assert.equal(await conta(p.comercial, "instrutor_pagamento"), 0);
assert.equal(await conta(p.comercial, "instrutor_contato"), 0);
assert.equal(await conta(p.comercial, "instrutor_documentos"), 0);
assert.equal(await conta(p.suporte, "instrutor_pagamento"), 0);
for (const t of [
  "instrutor_pagamento",
  "instrutor_contato",
  "instrutor_documentos",
  "contatos",
  "repasses",
  "bloqueios",
])
  assert.equal(await conta(p.aluno, t), 0, t);
assert.equal(await conta(p.instrutor, "instrutor_pagamento"), 1);
assert.equal(await conta(p.instrutor, "instrutores"), 1);
assert.ok((await conta(p.financeiro, "instrutor_pagamento")) >= 2);
await recusa(p.admin.from("integracao_chaves").select("*"), "permission denied");
await recusa(p.admin.rpc("ler_chave", { p_integracao: crypto.randomUUID() }), "permission denied");
ok("contato, Pix e documentos só para quem precisa; chaves não saem nem para o administrador");

// WhatsApp: só a conta técnica passa
for (const perfil of Object.keys(p)) {
  await recusa(
    p[perfil].rpc("servidor_whatsapp", {
      p_acao: "ler_chaves",
      p: { p_canal: crypto.randomUUID() },
    }),
    "Sem permissão",
  );
  await recusa(p[perfil].from("contas_servidor").select("*"), "permission denied");
}
await recusa(fora.rpc("servidor_whatsapp", { p_acao: "ler_chaves", p: {} }), "permission denied");
ok("nenhum perfil usa a porta do WhatsApp");

// Reuniões: cada um vê e muda só as suas. Ninguém apaga, então a prova reaproveita sempre as mesmas duas.
const reuniao = (perfil, mais = {}) => ({
  empresa_id: "via-direta",
  titulo: "Prova do conferir",
  inicio: "2030-01-01T12:00:00Z",
  fim: "2030-01-01T13:00:00Z",
  responsavel: `${perfil}@teste.example`,
  ...mais,
});
const provas = (c) => c.from("reunioes").select("id,responsavel").eq("titulo", "Prova do conferir");
for (const perfil of ["comercial", "suporte"])
  if (!(await certo(provas(p[perfil]))).length)
    await certo(p[perfil].from("reunioes").insert(reuniao(perfil)));
for (const [perfil, total] of Object.entries({
  super: 2,
  admin: 2,
  comercial: 1,
  suporte: 1,
  financeiro: 0,
  instrutor: 0,
  aluno: 0,
}))
  assert.equal((await certo(provas(p[perfil]))).length, total, `reuniões: ${perfil}`);
const criar = (c, r) => c.from("reunioes").insert(r);
await recusa(criar(p.comercial, reuniao("suporte")), "row-level security");
await recusa(criar(p.financeiro, reuniao("financeiro")), "row-level security");
await recusa(
  criar(p.comercial, reuniao("comercial", { empresa_id: "studio-ufo" })),
  "row-level security",
);
await recusa(
  criar(p.comercial, reuniao("comercial", { fim: "2030-01-01T11:00:00Z" })),
  "check constraint",
);
const [doComercial] = await certo(provas(p.comercial));
const [doSuporte] = await certo(provas(p.suporte));
const concluir = (id) =>
  p.comercial
    .from("reunioes")
    .update({ realizada_em: new Date().toISOString() })
    .eq("id", id)
    .select("id");
assert.equal((await certo(concluir(doComercial.id))).length, 1);
assert.deepEqual(await certo(concluir(doSuporte.id)), []);
await recusa(
  p.comercial
    .from("reunioes")
    .update({ responsavel: "suporte@teste.example" })
    .eq("id", doComercial.id),
  "row-level security",
);
await recusa(p.admin.from("reunioes").delete().eq("id", doComercial.id), "permission denied");
await recusa(fora.from("reunioes").select("*"), "permission denied");
ok("reuniões: cada um cuida das suas, o administrador vê todas e ninguém apaga");

// Remarcação
const HORA = 3_600_000;
const futuras = (await certo(p.aluno.rpc("minhas_aulas"))).filter(
  (a) => a.status === "confirmada" && new Date(a.inicio) > new Date(),
);
const longe = futuras.find((a) => new Date(a.inicio) - Date.now() > 48 * HORA);
const perto = futuras.find((a) => new Date(a.inicio) - Date.now() < 24 * HORA);
assert.ok(longe && perto, "rode 04-dados-ficticios.sql de novo em um banco limpo");
const mais = (a, h) => new Date(new Date(a.inicio).getTime() + h * HORA).toISOString();
const pedir = (c, a, h, motivo = "Teste") =>
  c.rpc("pedir_remarcacao", { p_aula: a.id, p_inicio: mais(a, h), p_motivo: motivo });
await recusa(pedir(p.aluno, perto, 96), "O prazo para remarcar é de 24 horas");
await recusa(pedir(p.aluno, longe, 2, " "), "Informe o motivo");
await recusa(pedir(p.aluno, longe, 16), "Fora dos horários do instrutor");
await recusa(pedir(p.instrutor, longe, 2), "Sem permissão");
await recusa(pedir(p.aluno, longe, 47), "Horário ocupado");
const pedido = await certo(pedir(p.aluno, longe, 2));
await recusa(pedir(p.aluno, longe, 3), "Já existe um pedido");
const responder = (c, id, aceita, r) =>
  c.rpc("responder_remarcacao", { p_pedido: id, p_aceita: aceita, p_resposta: r });
await recusa(responder(p.aluno, pedido, true), "Sem permissão");
await recusa(responder(p.comercial, pedido, true), "Sem permissão");
await recusa(responder(p.instrutor, pedido, false), "Informe o motivo");
await certo(responder(p.instrutor, pedido, true));
const ler = async (id) =>
  (await certo(p.suporte.from("aulas").select("inicio,status").eq("id", id)))[0];
let agora = await ler(longe.id);
assert.equal(new Date(agora.inicio).toISOString(), mais(longe, 2));
assert.equal(agora.status, "confirmada");
await certo(responder(p.suporte, await certo(pedir(p.aluno, longe, 0)), true));
agora = await ler(longe.id);
assert.equal(new Date(agora.inicio).toISOString(), mais(longe, 0));
assert.equal(agora.status, "agendada");
await certo(p.instrutor.rpc("responder_aula", { p_aula: longe.id, p_aceita: true }));
ok("aluno pede, instrutor ou central responde, prazo e agenda são respeitados");

// Regra configurável
const mudar = (c, r) =>
  c.from("regras_aula").update(r).eq("empresa_id", "via-direta").select("empresa_id");
for (const c of ["aluno", "instrutor", "comercial", "suporte"])
  assert.deepEqual(await certo(mudar(p[c], { prazo_remarcar_horas: 0 })), [], c);
await recusa(mudar(p.admin, { prazo_remarcar_horas: 999 }), "check constraint");
try {
  assert.equal((await certo(mudar(p.admin, { prazo_remarcar_horas: 120 }))).length, 1);
  await recusa(pedir(p.aluno, longe, 2), "O prazo para remarcar é de 120 horas");
} finally {
  await certo(mudar(p.admin, { prazo_remarcar_horas: 24 }));
}
ok("só o administrador muda o prazo, e o prazo novo vale na hora");

// Repasse
const rep = await certo(
  p.financeiro.from("repasses").select("id,status,valor,instrutor:instrutores(nome)"),
);
const renata = rep.find((r) => r.instrutor.nome.startsWith("Renata"));
await recusa(p.financeiro.rpc("avancar_repasse", { p_repasse: renata.id }), "sem a validação");
await recusa(p.comercial.rpc("avancar_repasse", { p_repasse: renata.id }), "Sem permissão");
ok("repasse sem as duas validações não é aprovado nem direto no banco");
console.log("Tudo certo.");
