// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 65 (importar contatos). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-65.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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

const pessoa = async (email, perfil, empresa) => {
  await db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values (gen_random_uuid(),'${email}',now())`,
  );
  if (perfil)
    await db.exec(
      `insert into public.acessos(email,perfil,empresa_id) values ('${email}','${perfil}','${empresa}')`,
    );
};

await pessoa("imp@t.example");
await db.exec("insert into public.acessos(email,perfil) values ('imp@t.example','gestor_crm')");
await pessoa("ger@t.example", "gestor_comercial", "soe");
await pessoa("ven@t.example", "comercial", "soe");
await pessoa("ger.via@t.example", "gestor_comercial", "via-direta");

const importar = (quem, linhasDaPlanilha, { empresa = "soe", funil, dono, gravar = false } = {}) =>
  como(quem, () =>
    um("select public.importar_contatos($1,$2,$3,$4,$5)", [
      empresa,
      JSON.stringify(linhasDaPlanilha),
      funil ?? null,
      dono ?? null,
      gravar,
    ]),
  );
const situacoes = (r) => r.map((x) => x.situacao);
const quantos = (empresa = "soe") =>
  um("select count(*)::int from public.contatos where empresa_id=$1", [empresa]);
const funil = await um(
  "select id from public.funis where empresa_id='soe' and ativo order by ordem, nome limit 1",
);
const etapas = await linhas(
  "select id,nome from public.funil_etapas where funil_id=$1 and tipo='aberta' and not automatica and not exige_data order by ordem",
  [funil],
);
assert.ok(etapas.length > 1, "o ensaio precisa de um funil com duas etapas abertas");
await db.exec(
  "insert into public.contatos(empresa_id,nome,telefone,email,cidade,origem) values ('soe','Antiga','(62) 98888-0001','antiga@x.com',null,'Site'),('soe','Só e-mail',null,'so@x.com',null,'Site')",
);

const planilha = [
  {
    nome: " Ana   Nova ",
    telefone: "62 99999-0001",
    email: "ANA@x.com",
    etapa: etapas[1].nome.toUpperCase(),
  },
  { nome: "Outra", telefone: "+55 62 8888-0001", cidade: "Goiânia" },
  { nome: "Pelo e-mail", telefone: "62999990002", email: "so@x.com" },
  { nome: "Família", telefone: "62999990003", email: "antiga@x.com" },
  { nome: "", telefone: "62999990004" },
  { nome: "Sem nada" },
  { nome: "Sem DDD", telefone: "99999-0005" },
  { nome: "Dois números", telefone: "62999990006 / 62999990007" },
  { nome: "E-mail ruim", email: "nao tem" },
  { nome: "Etapa ruim", telefone: "62999990008", etapa: "Não existe" },
];
const esperado = [
  "novo",
  "existe",
  "existe",
  "novo",
  "erro",
  "erro",
  "erro",
  "erro",
  "erro",
  "erro",
];

await prova("conferir não grava nada e diz o motivo de cada erro", async () => {
  const cards = () => um("select count(*)::int from public.negocios where empresa_id='soe'");
  const [antes, cardsAntes] = [await quantos(), await cards()];
  const r = await importar("ger@t.example", planilha, { funil });
  assert.deepEqual(situacoes(r), esperado);
  assert.ok(r.filter((x) => x.situacao === "erro").every((x) => x.motivo));
  assert.equal(await quantos(), antes);
  assert.equal(await cards(), cardsAntes);
});

await prova("gravar faz o mesmo que a conferência, com card, etapa e responsável", async () => {
  const antes = await quantos();
  const r = await importar("ger@t.example", planilha, {
    funil,
    dono: "ven@t.example",
    gravar: true,
  });
  assert.deepEqual(situacoes(r), esperado);
  assert.equal(await quantos(), antes + 2);
  const [ana] = await linhas(
    "select c.nome,c.email,c.origem,c.responsavel,n.etapa_id,n.responsavel dono from public.contatos c join public.negocios n on n.contato_id=c.id where c.nome='Ana Nova'",
  );
  assert.deepEqual(ana, {
    nome: "Ana Nova",
    email: "ana@x.com",
    origem: "Não informada",
    responsavel: "ven@t.example",
    etapa_id: etapas[1].id,
    dono: "ven@t.example",
  });
  const [familia] = await linhas(
    "select c.repetido_de is not null repetido, n.etapa_id from public.contatos c join public.negocios n on n.contato_id=c.id where c.nome='Família'",
  );
  assert.deepEqual(familia, { repetido: true, etapa_id: etapas[0].id });
  // Quem já existia fica como estava.
  assert.equal(await um("select cidade from public.contatos where nome='Antiga'"), null);
});

await prova("a mesma planilha de novo não cria ninguém, nem repetido dentro dela", async () => {
  const antes = await quantos();
  assert.ok(
    !situacoes(await importar("ger@t.example", planilha, { funil, gravar: true })).includes("novo"),
  );
  assert.equal(await quantos(), antes);
  const dupla = { nome: "Dupla", telefone: "62999990009" };
  assert.deepEqual(situacoes(await importar("ger@t.example", [dupla, dupla], { gravar: true })), [
    "novo",
    "existe",
  ]);
});

await prova("só a direção e a gestão comercial da própria empresa", async () => {
  const uma = [{ nome: "X", telefone: "62999990010" }];
  for (const quem of ["ven@t.example", "ger.via@t.example"])
    await recusa(importar(quem, uma, { gravar: true }), "Sem permissão");
  await recusa(
    como(null, () => db.query("select public.importar_contatos('soe','[]')"), "anon"),
    "permission denied",
  );
  assert.deepEqual(situacoes(await importar("imp@t.example", uma)), ["novo"]);
});

await prova("funil e responsável de outra empresa, e lote grande, são recusados", async () => {
  const uma = [{ nome: "X", telefone: "62999990010" }];
  const outro = await um("select id from public.funis where empresa_id='via-direta' limit 1");
  await recusa(importar("ger@t.example", uma, { funil: outro }), "Funil não encontrado");
  await recusa(importar("ger@t.example", uma, { dono: "ger.via@t.example" }), "não atende");
  await recusa(importar("ger@t.example", Array(501).fill(uma[0])), "1 a 500");
});

await prova("na Via Direta, quem entra no funil ganha a ficha de aluno", async () => {
  const f = await um(
    "select id from public.funis where empresa_id='via-direta' and ativo order by ordem, nome limit 1",
  );
  await importar("ger.via@t.example", [{ nome: "Aluna", telefone: "62999990011" }], {
    empresa: "via-direta",
    funil: f,
    gravar: true,
  });
  assert.equal(
    await um(
      "select count(*)::int from public.alunos a join public.contatos c on c.id=a.contato_id where c.nome='Aluna'",
    ),
    1,
  );
});

await prova("500 linhas gravam em poucos segundos", async () => {
  const muitas = Array.from({ length: 500 }, (_, i) => ({
    nome: `N${i}`,
    telefone: `6297${String(i).padStart(7, "0")}`,
  }));
  const t = Date.now();
  assert.ok(
    situacoes(await importar("ger@t.example", muitas, { funil, gravar: true })).every(
      (s) => s === "novo",
    ),
  );
  assert.ok(Date.now() - t < 6000, `demorou ${Date.now() - t} ms`);
});

console.log(`${n} provas passaram`);
await db.close();
