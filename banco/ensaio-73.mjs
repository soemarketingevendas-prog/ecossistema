// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 73 (contratos e ganhos). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-73.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const pasta = process.argv[2];
if (!pasta) throw new Error("Informe a pasta dist do pglite");
const de = (f) => import(pathToFileURL(resolve(pasta, f)).href);
const { PGlite } = await de("index.js");
const { btree_gist } = await de("contrib/btree_gist.js");
const db = await PGlite.create({ extensions: { btree_gist } });

// O mínimo do Supabase que os arquivos usam.
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema extensions; create schema auth; create schema vault; create schema storage;
  grant usage on schema public, auth, extensions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create table auth.users (instance_id uuid, id uuid primary key, aud text, role text, email text unique, encrypted_password text, email_confirmed_at timestamptz,
    raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz, confirmation_token text, recovery_token text, email_change_token_new text, email_change text, last_sign_in_at timestamptz);
  create table auth.identities (id uuid primary key, user_id uuid, provider_id text, provider text, identity_data jsonb, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
  create table vault.secrets (id uuid primary key default gen_random_uuid(), secret text, name text);
  create view vault.decrypted_secrets as select id, name, secret decrypted_secret from vault.secrets;
  create function vault.create_secret(s text, n text default null, d text default null) returns uuid language sql as $$ insert into vault.secrets(secret,name) values (s,n) returning id $$;
  create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret=s where id=i $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  create publication supabase_realtime;`);

for (const f of readdirSync("banco")
  .filter((f) => /^\d\d-.*\.sql$/.test(f) && !/^(49|52|58)-/.test(f))
  .sort()) {
  try {
    await db.exec(readFileSync(`banco/${f}`, "utf8").replaceAll("\r\n", "\n"));
  } catch (e) {
    throw new Error(`${f}: ${e.message}`);
  }
}

const linhas = async (q, v) => (await db.query(q, v)).rows;
const um = async (q, v) => Object.values((await linhas(q, v))[0] ?? {})[0];
/** Roda como a pessoa, com as regras de acesso valendo. */
async function como(email, fazer, papel = "authenticated") {
  const id = email && (await um("select id from auth.users where email=$1", [email]));
  if (email) assert.ok(id, `${email} não existe`);
  await db.exec(
    `select set_config('request.jwt.claims','${id ? JSON.stringify({ sub: id }) : ""}',false); set role ${papel}`,
  );
  try {
    return await fazer();
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claims','',false)");
  }
}
const recusa = (p, trecho) =>
  assert.rejects(
    p,
    (e) => e.message.includes(trecho) || assert.fail(`esperava "${trecho}": ${e.message}`),
  );
let n = 0;
const prova = async (nome, fazer) => {
  await fazer();
  n += 1;
  console.log(`ok  ${nome}`);
};

const pessoa = async (email, acessos) => {
  await db.query(
    "insert into auth.users(id,email,email_confirmed_at) values (gen_random_uuid(),$1,now())",
    [email],
  );
  for (const [perfil, empresa] of acessos)
    await db.query("insert into public.acessos(email,perfil,empresa_id) values ($1,$2,$3)", [
      email,
      perfil,
      empresa,
    ]);
};
const E = "soe";
const [DIR, FIN, VEN, DES, IMP, GES] = ["dir", "fin", "ven", "des", "imp", "ges"].map(
  (x) => `${x}@t.example`,
);
await pessoa(DIR, [["super", null]]);
await pessoa(FIN, [["financeiro", E]]);
await pessoa(VEN, [["comercial", E]]);
await pessoa(DES, [["social_media", E]]);
await pessoa(GES, [["gestor_comercial", E]]);
await pessoa(IMP, [["gestor_crm", null]]);

const dia = (q) => um(`select (${q})::date::text`);
const hoje = await dia("public.hoje_sp()");
const mes = await dia("date_trunc('month',public.hoje_sp())");
const limite = await dia("date_trunc('month',public.hoje_sp())+interval '1 month 9 days'");
const passado = await dia("date_trunc('month',public.hoje_sp())-interval '1 month'");
const inicio = await dia("date_trunc('month',public.hoje_sp())-interval '3 months'");

const novo = async (tabela, dados, quem = FIN) => {
  const c = Object.keys(dados);
  return como(quem, () =>
    um(
      `insert into public.${tabela}(${c}) values (${c.map((_, i) => `$${i + 1}`)}) returning id`,
      Object.values(dados),
    ),
  );
};
const forma = (email, tipo, valor, mais = {}, quem = FIN) =>
  novo(
    "formas_de_ganho",
    { empresa_id: E, email, tipo, valor, repete: "uma_vez", desde: inicio, ...mais },
    quem,
  );
const cliente = (nome) =>
  um("insert into public.contatos(empresa_id,nome) values ($1,$2) returning id", [E, nome]);
const acao = (quem, q, v) => como(quem, () => um(`select ${q}`, v));
const ganhos = (c, email) =>
  linhas(
    "select id, valor::float, situacao, competencia::text, pagar_ate::text, adiantado from public.ganhos where contrato_id=$1 and email=$2 order by vence_em, valor",
    [c, email],
  );
const parcela = (c, tipo) =>
  um(
    "select id from public.contrato_parcelas where contrato_id=$1 and tipo=$2 order by vence_em limit 1",
    [c, tipo],
  );
const pagar = (p, data = hoje) => acao(FIN, "public.mudar_parcela($1,'pagar',$2,'pix')", [p, data]);

await forma(VEN, "percentual", 10, { base: "proprias" });
await forma(GES, "percentual", 2, { base: "empresa", repete: "todo_mes" });
await forma(DES, "por_cliente", 100, { repete: "todo_mes", atraso: "decide" });
const ana = await cliente("Ana");
const c1 = await novo("contratos", {
  empresa_id: E,
  contato_id: ana,
  servico: "Gestão",
  valor_fechamento: 1000,
  fechamento_vence_em: passado,
  mensalidade: 500,
  primeira_mensalidade: mes,
  abre_em: passado,
});
await novo("contrato_pessoas", { contrato_id: c1, empresa_id: E, email: VEN, papel: "vendeu" });
await novo("contrato_pessoas", {
  contrato_id: c1,
  empresa_id: E,
  email: DES,
  papel: "atende",
  valor: 150,
});
await acao(FIN, "public.gerar_mes($1)", [mes]);

await prova(
  "antes de o cliente pagar, é só previsão; comissão só no primeiro pagamento",
  async () => {
    const v = await ganhos(c1, VEN);
    assert.deepEqual(
      v.map((g) => [g.valor, g.situacao]),
      [[100, "previsto"]],
    );
    assert.deepEqual(
      (await ganhos(c1, GES)).map((g) => g.valor),
      [20, 10],
    );
    assert.deepEqual(
      (await ganhos(c1, DES)).map((g) => g.valor),
      [150],
      "vale o combinado deste cliente",
    );
  },
);
await prova(
  "vendeu num mês e recebeu no outro: entra no mês do pagamento, até o dia 10 do seguinte",
  async () => {
    await pagar(await parcela(c1, "fechamento"));
    const [g] = await ganhos(c1, VEN);
    assert.deepEqual([g.situacao, g.competencia, g.pagar_ate], ["liberado", mes, limite]);
    assert.equal((await ganhos(c1, DES))[0].situacao, "previsto", "a mensalidade não foi paga");
  },
);
await prova("mudar a forma não mexe no que já foi liberado", async () => {
  await como(FIN, () =>
    db.query("update public.formas_de_ganho set valor=20 where email=$1", [VEN]),
  );
  assert.equal((await ganhos(c1, VEN))[0].valor, 100);
});
await prova("desfazer o pagamento volta a previsão; depois do repasse, é recusado", async () => {
  const p = await parcela(c1, "fechamento");
  await acao(FIN, "public.mudar_parcela($1,'reabrir')", [p]);
  assert.deepEqual(
    (await ganhos(c1, VEN)).map((g) => [g.valor, g.situacao, g.competencia]),
    [[200, "previsto", null]],
  );
  await pagar(p);
  const [g] = await ganhos(c1, VEN);
  await acao(FIN, "public.pagar_ganhos($1,$2)", [[g.id], hoje]);
  await recusa(acao(FIN, "public.mudar_parcela($1,'reabrir')", [p]), "já foi repassado");
  await acao(FIN, "public.pagar_ganhos($1)", [[g.id]]);
  await acao(FIN, "public.mudar_parcela($1,'reabrir')", [p]);
  await pagar(p);
});
await prova("cliente atrasado: só a direção decide, com observação", async () => {
  const [g] = await ganhos(c1, DES);
  for (const e of [FIN, IMP, DES])
    await recusa(acao(e, "public.decidir_ganho($1,'liberar','x')", [g.id]), "Só a direção");
  await recusa(acao(DIR, "public.decidir_ganho($1,'liberar',' ')", [g.id]), "observação");
  await acao(DIR, "public.decidir_ganho($1,'liberar','Cliente paga semana que vem')", [g.id]);
  assert.deepEqual(
    (await ganhos(c1, DES)).map((x) => [x.situacao, x.adiantado]),
    [["liberado", true]],
  );
  await acao(DIR, "public.decidir_ganho($1,'segurar','Esperar')", [g.id]);
  await pagar(await parcela(c1, "mensalidade"));
  assert.equal(
    (await ganhos(c1, DES))[0].situacao,
    "segurado",
    "pagar não solta o que foi segurado",
  );
  await acao(DIR, "public.decidir_ganho($1,'liberar','Ok')", [g.id]);
  assert.equal((await ganhos(c1, DES))[0].adiantado, false);
});
await prova("fixo: todo mês ou uma vez, sem repetir ao gerar de novo", async () => {
  await forma(VEN, "fixo", 1500, { repete: "todo_mes" });
  await forma(DES, "fixo", 300, { desde: mes });
  const seguinte = await dia("date_trunc('month',public.hoje_sp())+interval '1 month'");
  for (const m of [mes, mes, seguinte]) await acao(FIN, "public.gerar_mes($1)", [m]);
  const fixos = (e) =>
    linhas(
      "select situacao from public.ganhos where email=$1 and fixo_de is not null order by fixo_de",
      [e],
    ).then((l) => l.map((x) => x.situacao));
  assert.deepEqual(await fixos(VEN), ["liberado", "previsto"]);
  assert.deepEqual(await fixos(DES), ["liberado"]);
});
await prova("paga mesmo com atraso: libera no vencimento", async () => {
  const c = await novo("contratos", {
    empresa_id: E,
    contato_id: ana,
    servico: "Implantação",
    valor_fechamento: 800,
    fechamento_vence_em: hoje,
  });
  await forma(IMP, "por_implantacao", 150, { atraso: "paga" });
  await novo("contrato_pessoas", { contrato_id: c, empresa_id: E, email: IMP, papel: "implanta" });
  await acao(FIN, "public.gerar_mes($1)", [mes]);
  assert.deepEqual(
    (await ganhos(c, IMP)).map((g) => [g.valor, g.situacao, g.adiantado]),
    [[150, "liberado", true]],
  );
});
await prova("mês fechado não recebe mais nada", async () => {
  await acao(FIN, "public.gerar_mes($1)", [passado]);
  await acao(FIN, "public.fechar_mes($1,$2)", [E, passado]);
  await recusa(acao(FIN, "public.fechar_mes($1,$2)", [E, mes]), "data de corte");
  await recusa(acao(FIN, "public.fechar_mes($1,$2,false)", [E, passado]), "Sem permissão");
  const c = await novo("contratos", {
    empresa_id: E,
    contato_id: ana,
    servico: "Outro",
    valor_fechamento: 100,
    fechamento_vence_em: passado,
  });
  await novo("contrato_pessoas", { contrato_id: c, empresa_id: E, email: VEN, papel: "vendeu" });
  await pagar(await parcela(c, "fechamento"), passado);
  assert.equal((await ganhos(c, VEN))[0].competencia, mes);
});
await prova(
  "encerrar o contrato cancela as mensalidades depois do corte e a previsão delas",
  async () => {
    const antes = (await ganhos(c1, DES)).length;
    await como(FIN, () =>
      db.query("update public.contratos set corta_em=$2 where id=$1", [c1, hoje]),
    );
    assert.equal(
      await um(
        "select count(*)::int from public.contrato_parcelas where contrato_id=$1 and vence_em>$2 and cancelada_em is null",
        [c1, hoje],
      ),
      0,
    );
    assert.ok((await ganhos(c1, DES)).length < antes);
  },
);
await prova("CRM de cliente: usa a cobrança que já existe, sem lançar duas vezes", async () => {
  await db.exec(
    "insert into public.empresas(id,marca_id,nome,tipo) values ('t-a','soe-sales','Cliente A','cliente')",
  );
  await pessoa("fs@t.example", [["financeiro", "soe-sales"]]);
  const F = "fs@t.example";
  await forma(IMP, "por_cliente", 50, { empresa_id: "soe-sales", repete: "todo_mes" }, F);
  const c = await novo("contratos", { empresa_id: "soe-sales", crm_id: "t-a", servico: "CRM" }, F);
  await novo(
    "contrato_pessoas",
    { contrato_id: c, empresa_id: "soe-sales", email: IMP, papel: "atende" },
    F,
  );
  const b = await um(
    "insert into public.cobrancas(empresa_id,tipo,descricao,competencia,valor,vence_em) values ('t-a','mensalidade','Mensalidade',$1,497,$2) returning id",
    [mes, hoje],
  );
  assert.equal((await ganhos(c, IMP))[0].situacao, "previsto");
  await acao(F, "public.mudar_cobranca($1,'pagar',$2,'pix')", [b, hoje]);
  assert.deepEqual(
    (await ganhos(c, IMP)).map((g) => [g.valor, g.situacao]),
    [[50, "liberado"]],
  );
  assert.equal(
    await um("select count(*)::int from public.contrato_parcelas where contrato_id=$1", [c]),
    0,
  );
  await recusa(
    novo("contratos", { empresa_id: E, crm_id: "t-a", servico: "CRM" }),
    "não é de um cliente",
  );
});
await prova("cada um lê só o próprio ganho, e nada de contrato, forma ou histórico", async () => {
  for (const e of [VEN, DES, GES, IMP])
    await como(e, async () => {
      assert.ok((await um("select count(*)::int from public.ganhos")) > 0, e);
      assert.equal(await um("select count(*)::int from public.ganhos where email<>$1", [e]), 0, e);
      for (const t of [
        "formas_de_ganho",
        "contratos",
        "contrato_pessoas",
        "contrato_parcelas",
        "fechamentos",
        "auditoria where tabela in ('ganhos','contratos','formas_de_ganho','contrato_parcelas')",
      ])
        assert.equal(await um(`select count(*)::int from public.${t}`), 0, `${e} ${t}`);
      await recusa(um("select public.gerar_mes($1)", [mes]), "Sem permissão");
      await recusa(db.query("update public.ganhos set valor=9999"), "permission denied");
    });
  assert.ok((await acao(DIR, "count(*)::int from public.ganhos")) > 5);
  await recusa(
    como(null, () => db.query("select * from public.ganhos"), "anon"),
    "permission denied",
  );
});
await prova("o financeiro não define o próprio ganho nem mexe em outra empresa", async () => {
  await recusa(forma(FIN, "fixo", 5000, { repete: "todo_mes" }), "row-level security");
  await forma(FIN, "fixo", 2000, { repete: "todo_mes" }, DIR);
  await recusa(forma(FIN, "fixo", 1, { empresa_id: "viagemads" }), "não é da equipe");
  await recusa(
    novo("contrato_pessoas", { contrato_id: c1, empresa_id: E, email: FIN, papel: "vendeu" }),
    "row-level security",
  );
  const outro = await forma(VEN, "fixo", 1, {}, DIR).then(() =>
    como("fs@t.example", () =>
      um("select count(*)::int from public.ganhos where empresa_id=$1", [E]),
    ),
  );
  assert.equal(outro, 0);
});
await prova("juntar contatos repetidos leva o contrato", async () => {
  const fica = await cliente("Ana Maria");
  await acao(DIR, "public.juntar_contatos($1,$2)", [fica, ana]);
  assert.equal(await um("select contato_id from public.contratos where id=$1", [c1]), fica);
});
console.log(`TUDO CERTO: ${n} provas`);
