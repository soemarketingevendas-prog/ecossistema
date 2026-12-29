// Entra como cada perfil no banco de TESTE e prova as regras. Deixa a aula e o prazo como encontrou; ficam os pedidos e duas reuniões de teste.
// Uso: node banco/conferir.mjs (lê .env.local). Usa os logins que o 58 apaga: rode em um banco de teste com os arquivos até o 57.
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
const contas = [
  "super",
  "admin",
  "comercial",
  "suporte",
  "financeiro",
  "instrutor",
  "aluno",
  "gestor_comercial",
  "trafego",
  "estrategista",
  "consultor",
  "vencido",
  "comercial2",
  "gestor_crm",
  "socio",
  "supervisor",
  "cs",
  "social_media",
  "treinador",
  "parceiro",
  "dois_cargos",
  "financeiro.cliente",
  "designer",
  "prevendas",
  "projetos",
  "ve_financeiro",
  "mexe_financeiro",
  "tecnologia",
];
// Sete por vez: rápido, sem esbarrar no limite de entradas do Supabase.
for (let i = 0; i < contas.length; i += 7)
  await Promise.all(
    contas.slice(i, i + 7).map(async (perfil) => {
      p[perfil] = novo();
      const { error } = await p[perfil].auth.signInWithPassword({
        email: `${perfil}@teste.example`,
        // O super é o login do site de teste e tem senha própria.
        password: (perfil === "super" && env.VITE_TESTE_SENHA_SUPER) || env.VITE_TESTE_SENHA,
      });
      assert.equal(error, null, `${perfil} não entrou: ${error?.message}`);
    }),
  );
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
/** Só para leituras e recusas que não dependem umas das outras. */
const cada = async (lista, f) => {
  for (let i = 0; i < lista.length; i += 8) await Promise.all(lista.slice(i, i + 8).map(f));
};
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
await cada(Object.keys(p), async (perfil) => {
  await recusa(
    p[perfil].rpc("servidor_whatsapp", {
      p_acao: "ler_chaves",
      p: { p_canal: crypto.randomUUID() },
    }),
    "Sem permissão",
  );
  await recusa(p[perfil].from("contas_servidor").select("*"), "permission denied");
});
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
  // Desde o 17 o financeiro não é mais direção, e o implantador vê tudo no grupo
  financeiro: 0,
  gestor_crm: 2,
  socio: 2,
  supervisor: 0,
  cs: 0,
  instrutor: 0,
  aluno: 0,
}))
  assert.equal((await certo(provas(p[perfil]))).length, total, `reuniões: ${perfil}`);
const criar = (c, r) => c.from("reunioes").insert(r);
await recusa(criar(p.comercial, reuniao("suporte")), "row-level security");
await recusa(criar(p.instrutor, reuniao("instrutor")), "row-level security");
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
// As aulas do 04 vencem em poucas horas. Sem elas, o resto da prova continua e o fim avisa.
const temAulas = Boolean(longe);
const mais = (a, h) => new Date(new Date(a.inicio).getTime() + h * HORA).toISOString();
const pedir = (c, a, h, motivo = "Teste") =>
  c.rpc("pedir_remarcacao", { p_aula: a.id, p_inicio: mais(a, h), p_motivo: motivo });
if (temAulas) {
  if (perto) await recusa(pedir(p.aluno, perto, 96), "O prazo para remarcar é de 24 horas");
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
}

// Regra configurável
const mudar = (c, r) =>
  c.from("regras_aula").update(r).eq("empresa_id", "via-direta").select("empresa_id");
for (const c of ["aluno", "instrutor", "comercial", "suporte"])
  assert.deepEqual(await certo(mudar(p[c], { prazo_remarcar_horas: 0 })), [], c);
await recusa(mudar(p.admin, { prazo_remarcar_horas: 999 }), "check constraint");
try {
  assert.equal((await certo(mudar(p.admin, { prazo_remarcar_horas: 120 }))).length, 1);
  if (temAulas) await recusa(pedir(p.aluno, longe, 2), "O prazo para remarcar é de 120 horas");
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

// Cargos novos
const empresasDe = async (c) => (await certo(c.rpc("minhas_empresas"))).length;
for (const t of ["contatos", "negocios", "aulas", "pacotes"]) {
  const todos = await conta(p.admin, t);
  assert.ok(todos > 0, t);
  assert.equal(await conta(p.gestor_comercial, t), todos, `gestor comercial em ${t}`);
  for (const c of ["trafego", "estrategista", "consultor", "vencido", "comercial2"])
    assert.equal(await conta(p[c], t), 0, `${c} em ${t}`);
}
for (const t of [
  "repasses",
  "pacote_repasse",
  "instrutor_pagamento",
  "instrutor_contato",
  "instrutor_documentos",
  "integracoes",
  "auditoria",
])
  assert.equal(await conta(p.gestor_comercial, t), 0, t);
for (const c of ["gestor_comercial", "trafego", "estrategista", "consultor"])
  assert.equal(await empresasDe(p[c]), 1, c);
assert.equal(await empresasDe(p.vencido), 0);
ok("gestor comercial vê o time todo sem o financeiro; os outros cargos do 07 ainda não leem nada");

const acesso = (perfil) => ({ email: "ninguem@teste.example", perfil, empresa_id: "via-direta" });
for (const c of ["gestor_comercial", "comercial", "trafego", "consultor"])
  await recusa(p[c].from("acessos").insert(acesso("comercial")), "row-level security");
await recusa(p.admin.from("acessos").insert(acesso("consultor")), "consultor_tem_prazo");
// O gestor comercial lê quem vende, e só isso
const vistos = await certo(p.gestor_comercial.from("acessos").select("id,perfil"));
assert.deepEqual([...new Set(vistos.map((a) => a.perfil))].sort(), [
  "comercial",
  "gestor_comercial",
]);
assert.deepEqual(
  await certo(
    p.gestor_comercial.from("acessos").update({ ativo: false }).eq("id", vistos[0].id).select("id"),
  ),
  [],
);
await recusa(
  p.admin.from("acessos").insert({ ...acesso("comercial"), empresa_id: "soe-sales" }),
  "row-level security",
);
const renovar = { vale_ate: new Date(Date.now() + 365 * 24 * HORA).toISOString() };
for (const c of ["consultor", "vencido"])
  assert.deepEqual(
    await certo(
      p[c].from("acessos").update(renovar).eq("email", `${c}@teste.example`).select("id"),
    ),
    [],
  );
ok("só o diretor libera acesso, e ninguém estica o próprio prazo");

const [lead] = await certo(
  p.admin
    .from("negocios")
    .select("id,responsavel")
    .eq("responsavel", "comercial@teste.example")
    .limit(1),
);
const passar = (c, para) =>
  certo(c.from("negocios").update({ responsavel: para }).eq("id", lead.id).select("id"));
assert.deepEqual(await passar(p.comercial2, "comercial2@teste.example"), []);
try {
  assert.equal((await passar(p.gestor_comercial, "comercial2@teste.example")).length, 1);
} finally {
  await passar(p.admin, lead.responsavel);
}
const [venda] = await certo(p.admin.from("pacotes").select("id").limit(1));
await recusa(
  p.gestor_comercial.rpc("confirmar_pagamento", { p_pacote: venda.id, p_cobranca: "X" }),
  "Sem permissão",
);
ok("gestor comercial passa o lead adiante e não confirma pagamento");

// Totais sem dados de cliente
const diaSP = (n) =>
  new Date(
    `${new Date(Date.now() - 3 * HORA + n * 24 * HORA).toISOString().slice(0, 10)}T00:00:00-03:00`,
  ).toISOString();
const de = diaSP(-89);
const ate = diaSP(1);
const totais = (c, extra = {}) =>
  c.rpc("totais_da_empresa", { p_empresa: "via-direta", p_de: de, p_ate: ate, ...extra });
const grupos = (linhas) => [...new Set(linhas.map((l) => l.grupo))].sort();
const doEstrategista = await certo(totais(p.estrategista));
assert.deepEqual(grupos(await certo(totais(p.trafego))), ["leads", "origem"]);
assert.ok(grupos(doEstrategista).includes("vendas"));
const total = (grupo) => doEstrategista.find((l) => l.grupo === grupo);
const noPeriodo = (tabela, coluna) =>
  certo(
    p.admin.from(tabela).select("*").eq("empresa_id", "via-direta").gte(coluna, de).lt(coluna, ate),
  );
const pagos = (await noPeriodo("pacotes", "pago_em")).filter((v) => v.status === "pago");
assert.equal(total("leads").total, (await noPeriodo("negocios", "criado_em")).length);
assert.equal(total("vendas").total, pagos.length);
assert.equal(
  Number(total("vendas").valor),
  pagos.reduce((t, v) => t + v.preco_total, 0),
);
await cada(
  Object.keys(p).filter(
    (c) =>
      ![
        "super",
        "gestor_crm",
        "trafego",
        "estrategista",
        "social_media",
        "parceiro",
        "designer",
      ].includes(c),
  ),
  (c) => recusa(totais(p[c]), "Sem permissão"),
);
await recusa(totais(p.estrategista, { p_empresa: "soe-sales" }), "Sem permissão");
await recusa(totais(p.estrategista, { p_de: ate, p_ate: de }), "Informe o período");
await recusa(totais(p.estrategista, { p_de: diaSP(0) }), "Use dias inteiros");
await recusa(
  totais(p.estrategista, { p_de: new Date(Date.now() - 20 * 24 * HORA).toISOString() }),
  "Use dias inteiros",
);
await recusa(totais(fora), "permission denied");
ok("tráfego e estrategista recebem só totais, iguais aos do diretor, e só da empresa deles");

// Implantador
const clientes = await certo(p.gestor_crm.from("empresas").select("nome").eq("tipo", "cliente"));
for (const nome of ["Auto Escola Exemplo", "CFC Modelo"])
  assert.ok(
    clientes.some((c) => c.nome === nome),
    nome,
  );
assert.ok((await conta(p.gestor_crm, "canais")) > 0);
assert.ok((await conta(p.gestor_crm, "acessos_suporte")) > 0);
for (const t of ["contatos", "negocios", "pacotes", "repasses", "instrutor_pagamento"])
  assert.equal(await conta(p.gestor_crm, t), await conta(p.super, t), `implantador em ${t}`);
const idsCliente = (
  await certo(p.gestor_crm.from("empresas").select("id").eq("tipo", "cliente"))
).map((e) => e.id);
for (const t of ["contatos", "negocios", "conversas"])
  assert.deepEqual(
    await certo(p.gestor_crm.from(t).select("id").in("empresa_id", idsCliente)),
    [],
    `implantador em ${t} de cliente`,
  );
// As mesmas consultas da página inicial: provam que o banco entende as ligações entre as tabelas
const implantacao = await certo(
  p.gestor_crm
    .from("empresas")
    .select(
      "id,nome,empresa_modulos(ativo),funis(ativo),acessos(perfil,ativo),setores(ativo,setor_membros(setor_id)),canais(tipo,situacao),acessos_suporte(motivo,pedido_em,liberado_em)",
    )
    .eq("tipo", "cliente"),
);
const cliente = (nome) => implantacao.find((c) => c.nome === nome);
assert.equal(cliente("Auto Escola Exemplo").canais[0].situacao, "ligado");
assert.ok(cliente("Auto Escola Exemplo").setores.some((s) => s.setor_membros.length === 1));
assert.equal(cliente("CFC Modelo").canais.length, 0);
assert.equal(cliente("CFC Modelo").acessos_suporte.length, 1);
await certo(
  p.super
    .from("conversas")
    .select("situacao,entrada:mensagens(criado_em),saida:mensagens(criado_em)")
    .or(`situacao.neq.encerrada,criado_em.gte."${de}"`)
    .eq("entrada.direcao", "entrada")
    .eq("saida.direcao", "saida")
    .order("criado_em", { referencedTable: "entrada" })
    .limit(1, { referencedTable: "entrada" })
    .limit(20, { referencedTable: "saida" }),
);
await certo(
  p.admin
    .from("negocios")
    .select("id,funil:funis(modelo),negocio_historico(criado_em)")
    .or(`situacao.eq.aberto,criado_em.gte."${de}"`)
    .order("criado_em", { referencedTable: "negocio_historico", ascending: false })
    .limit(1, { referencedTable: "negocio_historico" }),
);
ok("implantador vê tudo no grupo e, no cliente, só a configuração");

// Direção: o sócio lê o que o diretor lê, só na empresa dele. O financeiro não é mais direção
const V = "via-direta";
for (const c of ["socio"])
  for (const t of ["contatos", "pacotes", "repasses", "acessos"])
    assert.equal(await conta(p[c], t), await conta(p.admin, t), `${c} em ${t}`);
const cargo = (perfil, extra = {}) => ({
  email: "ninguem@teste.example",
  perfil,
  empresa_id: V,
  ...extra,
});
const fecha = "row-level security";
assert.equal(await conta(p.financeiro, "acessos"), 1);
await cada(
  ["financeiro", "supervisor", "mexe_financeiro", "projetos"].flatMap((c) =>
    ["comercial", "financeiro", "cs"].map((x) => [c, x]),
  ),
  ([c, x]) => recusa(p[c].from("acessos").insert(cargo(x)), fecha),
);
for (const c of ["socio", "admin"]) {
  for (const x of ["admin", "socio"]) await recusa(p[c].from("acessos").insert(cargo(x)), fecha);
  await recusa(p[c].from("acessos").insert(cargo("gestor_crm", { empresa_id: null })), fecha);
  await recusa(p[c].from("acessos").insert(cargo("cs", { empresa_id: "soe" })), fecha);
  await recusa(
    p[c].from("acessos").insert(cargo("treinador", { email: `${c}@teste.example` })),
    fecha,
  );
}
await recusa(p["financeiro.cliente"].from("acessos").insert(cargo("comercial")), fecha);
assert.equal(await conta(p["financeiro.cliente"], "acessos"), 1);
await recusa(p.admin.from("acessos").insert(cargo("supervisor")), "setores_do_cargo");
await cada(["admin", "socio", "financeiro"], (x) =>
  recusa(p.gestor_crm.from("acessos").insert(cargo(x)), fecha),
);
ok("financeiro não libera acesso; implantador não libera direção nem financeiro");

await cada(
  ["cs", "social_media", "treinador", "supervisor", "parceiro"].flatMap((c) =>
    ["contatos", "negocios", "pacotes", "repasses", "aulas"].map((t) => [c, t]),
  ),
  async ([c, t]) => assert.equal(await conta(p[c], t), 0, `${c} em ${t}`),
);
const daCs = await certo(p.cs.rpc("clientes_da_empresa", { p_empresa: V }));
const pagantes = new Set(
  (await certo(p.admin.from("pacotes").select("contato_id,status")))
    .filter((k) => k.status === "pago")
    .map((k) => k.contato_id),
);
assert.deepEqual(new Set(daCs.map((x) => x.id)), pagantes);
assert.ok(daCs.every((x) => !("valor" in x) && !("observacao" in x)));
for (const c of ["treinador", "social_media", "parceiro", "comercial"])
  await recusa(p[c].rpc("clientes_da_empresa", { p_empresa: V }), "Sem permissão");
const donos = async (c) =>
  [...new Set((await certo(p[c].from("tarefas").select("responsavel"))).map((t) => t.responsavel))]
    .map((e) => e.split("@")[0])
    .sort();
assert.deepEqual(await donos("supervisor"), ["cs", "treinador"]);
for (const c of ["cs", "treinador", "social_media"]) assert.deepEqual(await donos(c), [c]);
const [umLead] = (await certo(p.admin.from("contatos").select("id"))).filter(
  (c) => !pagantes.has(c.id),
);
const tarefa = (responsavel, contato_id = null) => ({
  empresa_id: V,
  titulo: "Não devia entrar",
  responsavel: `${responsavel}@teste.example`,
  contato_id,
});
await recusa(p.cs.from("tarefas").insert(tarefa("cs", umLead.id)), fecha);
await recusa(p.treinador.from("tarefas").insert(tarefa("treinador", daCs[0].id)), fecha);
for (const x of ["admin", "dois_cargos", "social_media"])
  await recusa(p.supervisor.from("tarefas").insert(tarefa(x)), fecha);
ok("CS só vê quem comprou, sem valores; supervisor não passa do setor");

const doParceiro = await certo(totais(p.parceiro));
assert.ok(!grupos(doParceiro).includes("origem"));
assert.equal(doParceiro.find((l) => l.grupo === "vendas").valor, null);
assert.deepEqual(grupos(await certo(totais(p.social_media))), ["leads", "origem"]);
ok("consultor recebe só totais do que foi escolhido, sem faturamento");
// Departamentos liberados e cargos criados
const financas = ["repasses", "instrutor_pagamento", "pacotes"];
for (const c of ["ve_financeiro", "mexe_financeiro", "projetos"])
  for (const t of financas)
    assert.equal(await conta(p[c], t), await conta(p.admin, t), `${c} em ${t}`);
for (const t of financas) assert.equal(await conta(p.treinador, t), 0, `treinador em ${t}`);
const [pix] = await certo(p.admin.from("instrutor_pagamento").select("*").limit(1));
const mesmoPix = (c) =>
  p[c]
    .from("instrutor_pagamento")
    .update({ chave_pix: pix.chave_pix })
    .eq("instrutor_id", pix.instrutor_id)
    .select("instrutor_id");
for (const c of ["ve_financeiro", "projetos"]) {
  assert.deepEqual(await certo(mesmoPix(c)), [], `${c} não muda Pix`);
  await recusa(p[c].rpc("avancar_repasse", { p_repasse: renata.id }), "Sem permissão");
  await recusa(
    p[c].rpc("confirmar_pagamento", { p_pacote: venda.id, p_cobranca: "X" }),
    "Sem permissão",
  );
}
assert.equal((await certo(mesmoPix("mexe_financeiro"))).length, 1);
await recusa(p.mexe_financeiro.rpc("avancar_repasse", { p_repasse: renata.id }), "sem a validação");
ok("financeiro liberado só para ver lê tudo e não grava nada; para mexer, grava");

assert.equal(await conta(p.designer, "negocios"), await conta(p.admin, "negocios"));
assert.deepEqual(
  await certo(
    p.designer
      .from("negocios")
      .update({ responsavel: "designer@teste.example" })
      .eq("id", lead.id)
      .select("id"),
  ),
  [],
);
await recusa(
  p.designer.rpc("salvar_contato", { p_empresa: V, p_nome: "Não devia entrar" }),
  "Sem permissão",
);
for (const t of financas.slice(0, 2)) assert.equal(await conta(p.designer, t), 0, t);
const daPre = await certo(p.prevendas.from("negocios").select("responsavel"));
assert.ok(
  daPre.every((n) => n.responsavel === null || n.responsavel === "prevendas@teste.example"),
);
assert.deepEqual(await donos("projetos"), ["cs"]);
await recusa(p.projetos.from("tarefas").insert(tarefa("social_media")), fecha);
ok("cargo criado: abre só os departamentos dele, com só ver, carteira própria e a equipe da área");

assert.equal(await conta(p.tecnologia, "contatos"), 0);
const nota = `Prova ${crypto.randomUUID().slice(0, 8)}`;
const [etiqueta] = await certo(
  p.tecnologia
    .from("etiquetas")
    .insert({ empresa_id: V, nome: nota, grupo: "Prova", cor: "#111111" })
    .select("id"),
);
await certo(p.tecnologia.from("etiquetas").delete().eq("id", etiqueta.id));
await recusa(
  p.tecnologia
    .from("etiquetas")
    .insert({ empresa_id: "soe", nome: nota, grupo: "Prova", cor: "#111111" }),
  fecha,
);
ok("tecnologia configura a própria empresa e não abre contatos");

const cargoNovo = {
  nome: nota,
  nivel: "equipe",
  area: "marketing",
  departamentos: { marketing: "ver" },
};
for (const c of ["admin", "socio", "gestor_crm", "financeiro", "projetos"])
  await recusa(p[c].from("cargos").insert(cargoNovo), fecha);
await recusa(p.super.from("cargos").insert({ ...cargoNovo, area: "financeiro" }), "area_liberada");
await recusa(
  p.super.from("cargos").insert({ ...cargoNovo, departamentos: { marketing: "tudo" } }),
  "check constraint",
);
assert.deepEqual(
  await certo(
    p.designer
      .from("acessos")
      .update({ departamentos: { financeiro: "mexer" } })
      .eq("email", "designer@teste.example")
      .select("id"),
  ),
  [],
);
await recusa(p.admin.from("acessos").insert(cargo("personalizado")), "cargo_do_perfil");
await recusa(
  p.admin.from("acessos").insert(cargo("instrutor", { departamentos: { financeiro: "ver" } })),
  "check constraint",
);
assert.equal(await conta(p.designer, "cargos"), 0);
ok("só o diretor do grupo cria cargo, e ninguém aumenta o próprio acesso");
// Registros
const avisar = (c, extra = {}) =>
  p[c].rpc("registrar_erro", {
    p_empresa: V,
    p_departamento: "comercial",
    p_tela: "/funil?lead=ana@exemplo.com",
    p_tipo: "gravacao",
    p_mensagem: `${nota}: ana@exemplo.com, (11) 98888-7777, 123.456.789-00: "Ana Souza"`,
    ...extra,
  });
await certo(avisar("comercial"));
await certo(avisar("comercial", { p_empresa: "soe" }));
const lidos = (c) => certo(p[c].from("erros").select("*").like("mensagem", `${nota}%`));
const [doErro] = (await lidos("admin")).filter((e) => e.empresa_id === V);
assert.equal(doErro.autor, "comercial@teste.example");
assert.equal(doErro.tela, "/funil");
assert.doesNotMatch(doErro.mensagem, /ana@|98888|456|Souza/);
assert.equal((await lidos("admin")).length, 1);
// O segundo erro disse ser de uma empresa que não é da pessoa: fica sem empresa.
for (const c of ["super", "gestor_crm"]) assert.equal((await lidos(c)).length, 2, c);
assert.equal((await lidos("tecnologia")).length, 1);
await cada(
  ["comercial", "financeiro", "gestor_comercial", "designer", "instrutor", "aluno"],
  async (c) => {
    assert.equal(await conta(p[c], "erros"), 0, c);
    assert.equal(await conta(p[c], "auditoria"), 0, c);
  },
);
await recusa(
  p.admin.from("erros").insert({ autor: "x", tela: "x", tipo: "tela", mensagem: "x" }),
  "permission denied",
);
await recusa(
  fora.rpc("registrar_erro", {
    p_empresa: V,
    p_departamento: null,
    p_tela: "/",
    p_tipo: "tela",
    p_mensagem: "x",
  }),
  "permission denied",
);
const doImplantador = await certo(
  p.gestor_crm.from("auditoria").select("empresa_id").in("empresa_id", idsCliente).limit(5),
);
assert.deepEqual(doImplantador, []);
assert.ok(
  (await certo(p.gestor_crm.from("auditoria").select("id").eq("empresa_id", V).limit(5))).length >
    0,
);
ok(
  "registros: direção e implantador leem; erro guardado sem e-mail, telefone, CPF nem valor digitado",
);

// Cota de consumo, descadastro e origem (56). Sai como entrou: a cota e o descadastro de prova são tirados no fim.
const lista54 = ["cotas", "consumos"];
await cada([fora, p.gestor_crm, p.admin], async (c) => {
  for (const t of lista54) await recusa(c.from(t).select("*"), "permission denied");
  await recusa(
    c.rpc("consumir_cota", { p_empresa: V, p_recurso: "disparos", p_quantidade: 1 }),
    "permission denied",
  );
});
for (const t of ["descadastros", "negocio_origens"])
  await recusa(fora.from(t).select("*"), "permission denied");
const antes54 = (await certo(p.admin.rpc("cotas_da", { p_empresa: V })))[1].limite;
const cota = (c, p_limite, p_empresa = V) =>
  c.rpc("salvar_cota", { p_empresa, p_recurso: "disparos", p_limite });
const doVizinho = (
  await certo(p.comercial.from("contatos").select("id").eq("empresa_id", "soe-sales").limit(1))
)[0].id;
const daCasa = (
  await certo(
    p.comercial
      .from("contatos")
      .select("id")
      .eq("empresa_id", V)
      .not("telefone", "is", null)
      .limit(1),
  )
)[0].id;
const sair = (c, p_contato) =>
  c.rpc("descadastrar", { p_contato, p_canal: "sms", p_motivo: "Prova do conferir" });
const pedidos54 = (c) =>
  certo(c.from("descadastros").select("id").eq("contato_id", daCasa).eq("canal", "sms"));
try {
  await certo(cota(p.gestor_crm, 7));
  assert.equal((await certo(p.admin.rpc("cotas_da", { p_empresa: V })))[1].limite, 7);
  for (const c of ["admin", "gestor_comercial", "comercial"])
    await recusa(cota(p[c], 9), "Sem permissão");
  await recusa(p.admin.rpc("cotas_da", { p_empresa: "soe-sales" }), "Sem permissão");
  await recusa(p.comercial.rpc("cotas_da", { p_empresa: V }), "Sem permissão");
  await recusa(sair(p.gestor_comercial, doVizinho), "Sem permissão");
  await certo(sair(p.gestor_comercial, daCasa));
  const [{ id }] = await pedidos54(p.gestor_comercial);
  assert.equal((await pedidos54(p.aluno)).length, 0);
  await recusa(p.gestor_comercial.from("descadastros").delete().eq("id", id), "permission denied");
  await recusa(p.comercial.rpc("desfazer_descadastro", { p_id: id }), "Sem permissão");
} finally {
  await certo(cota(p.gestor_crm, antes54));
  for (const { id } of await pedidos54(p.gestor_comercial))
    await certo(p.gestor_comercial.rpc("desfazer_descadastro", { p_id: id }));
}
assert.equal((await pedidos54(p.gestor_comercial)).length, 0);
// A origem mostra exatamente as oportunidades que a pessoa já vê no funil.
const ids = async (c, t, campo) =>
  (await certo(c.from(t).select(campo))).map((x) => x[campo]).sort();
for (const c of ["admin", "comercial", "gestor_comercial", "gestor_crm", "aluno"])
  assert.deepEqual(
    await ids(p[c], "negocio_origens", "negocio_id"),
    await ids(p[c], "negocios", "id"),
    c,
  );
assert.ok((await conta(p.admin, "negocio_origens")) > 0);
ok("cota, descadastro e origem: só quem pode muda, e uma empresa não vê a outra");

console.log(
  temAulas && perto
    ? "Tudo certo."
    : `Certo, menos ${temAulas ? "o prazo de 24 horas para remarcar" : "a remarcação"}, que não foi provado: as aulas do 04 venceram. Rode o 04 em um banco limpo.`,
);
