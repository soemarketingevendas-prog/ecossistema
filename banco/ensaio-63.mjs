// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 63 (módulos sensíveis e o mesmo CRM em todas as empresas). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-63.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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

await pessoa("dir@t.example");
await db.exec("insert into public.acessos(email,perfil) values ('dir@t.example','super')");
await pessoa("imp@t.example");
await db.exec("insert into public.acessos(email,perfil) values ('imp@t.example','gestor_crm')");
await pessoa("adm@t.example", "admin", "soe");
await pessoa("ger@t.example", "gestor_comercial", "soe");
await pessoa("gerv@t.example", "gestor_comercial", "via-direta");
await db.exec(`insert into public.empresas(id,marca_id,nome,tipo) values ('t-a','soe-sales','Cliente A','cliente');
  update public.empresa_modulos set ativo=true where empresa_id='t-a' and modulo_id in ('crm','conversas')`);
await pessoa("dir.a@t.example", "admin", "t-a");
await pessoa("ger.a@t.example", "gestor_comercial", "t-a");

const regra = (email, empresa) =>
  como(email, () =>
    db.query("insert into public.automacoes(empresa_id,nome,texto) values ($1,$2,'Oi')", [
      empresa,
      `Regra ${email}`,
    ]),
  );
const ve = (email, empresa) =>
  como(email, () =>
    um("select count(*)::int from public.automacoes where empresa_id=$1", [empresa]),
  );

await prova("automações no grupo: só o Diretor do grupo e o Implantador", async () => {
  for (const e of ["dir@t.example", "imp@t.example"]) await regra(e, "soe");
  for (const e of ["adm@t.example", "ger@t.example"]) {
    await recusa(regra(e, "soe"), "row-level security");
    assert.equal(await ve(e, "soe"), 0, e);
    for (const f of ["historico_das_automacoes", "historico_do_tempo"])
      await recusa(
        como(e, () => db.query(`select * from public.${f}('soe')`)),
        "Sem permissão",
      );
  }
  assert.equal(await ve("imp@t.example", "soe"), 2);
  await como("imp@t.example", () => db.query("select * from public.historico_do_tempo('soe')"));
});

await prova("agente de IA e regras de tempo seguem a mesma trava", async () => {
  const ia = (e) =>
    como(e, () => db.query("insert into public.agentes_ia(empresa_id,nome) values ('soe','Ana')"));
  const tempo = (e) =>
    como(e, () => db.query("insert into public.automacoes_tempo(empresa_id) values ('soe')"));
  await recusa(ia("ger@t.example"), "row-level security");
  await recusa(tempo("ger@t.example"), "row-level security");
  await ia("imp@t.example");
  await tempo("dir@t.example");
});

await prova("funis e conexões do grupo: a direção da empresa não mexe mais, mas lê", async () => {
  const funil = (e) => como(e, () => db.query("select public.criar_funil('soe','venda','Novo')"));
  await recusa(funil("adm@t.example"), "Sem permissão");
  await funil("imp@t.example");
  await recusa(
    como("adm@t.example", () =>
      db.query("insert into public.canais(empresa_id,tipo,nome) values ('soe','whatsapp_qr','X')"),
    ),
    "row-level security",
  );
  await como("adm@t.example", () => db.query("update public.funis set nome='Mudou'"));
  assert.equal(await um("select count(*)::int from public.funis where nome='Mudou'"), 0);
  await como("adm@t.example", () =>
    db.query("insert into public.etiquetas(empresa_id,nome) values ('soe','Da direção')"),
  );
  assert.ok(
    (await como("ger@t.example", () =>
      um("select count(*)::int from public.funis where empresa_id='soe'"),
    )) > 0,
  );
});

await prova(
  "cliente continua igual: a direção dele configura, a gerente cuida das automações",
  async () => {
    await regra("dir.a@t.example", "t-a");
    await regra("ger.a@t.example", "t-a");
    assert.equal(await como("dir.a@t.example", () => um("select public.configura('t-a')")), true);
    assert.equal(await como("ger.a@t.example", () => um("select public.configura('t-a')")), false);
    assert.equal(await como("dir.a@t.example", () => um("select public.configura('soe')")), false);
    await recusa(regra("ger@t.example", "t-a"), "row-level security");
  },
);

await prova("Via Direta tem captação, e o lead ganha ficha de aluno", async () => {
  await como("gerv@t.example", () => db.query("select public.captacao_da('via-direta')"));
  const c = await um(
    "insert into public.contatos(empresa_id,nome,telefone) values ('via-direta','Lead','62900001234') returning id",
  );
  const n = await como("dir@t.example", () => um("select public.abrir_negocio($1)", [c]));
  assert.ok(n);
  assert.equal(
    await um("select licenca_aprendizagem from public.alunos where contato_id=$1", [c]),
    false,
  );
  const s = await um(
    "insert into public.contatos(empresa_id,nome,telefone,origem) values ('soe','Lead','62900001235','Site') returning id",
  );
  await como("dir@t.example", () => um("select public.abrir_negocio($1)", [s]));
  assert.equal(await um("select count(*)::int from public.alunos where contato_id=$1", [s]), 0);
});

await prova("conversas ligadas em todas as empresas do grupo, e na que nascer", async () => {
  const nova = await como("dir@t.example", () =>
    um("select public.criar_empresa_do_grupo('Empresa Nova','#112233')"),
  );
  assert.equal(
    await um(
      "select count(*)::int from public.empresas e where e.tipo='propria' and not public.modulo_ligado(e.id,'conversas')",
    ),
    0,
  );
  assert.ok(nova);
});

console.log(`${n} provas passaram`);
await db.close();
