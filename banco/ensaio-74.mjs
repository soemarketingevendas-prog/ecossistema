// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 72 (Google Agenda). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-74.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const gestora = await um("select public.empresa_gestora()");
await db.exec(`insert into public.empresas(id,marca_id,nome,tipo) values ('t-a','soe-sales','Cliente A','cliente'),('t-b','soe-sales','Cliente B','cliente');
  update public.empresa_modulos set ativo=true where empresa_id in ('t-a','t-b') and modulo_id in ('crm','conversas')`);
await pessoa("dir.a@t.example", "admin", "t-a");
await pessoa("ven.a@t.example", "comercial", "t-a");
await pessoa("dir.b@t.example", "admin", "t-b");
await pessoa("ges@t.example", "admin", gestora);
await pessoa("servico@t.example");
await pessoa("crm@t.example");
await db.exec("insert into public.acessos(email,perfil) values ('crm@t.example','gestor_crm')");
await db.exec(
  "insert into public.contas_servidor(usuario_id,uso) select id,'whatsapp' from auth.users where email='servico@t.example'",
);
await pessoa("cs@t.example", "cs", gestora);
await pessoa("ven2.a@t.example", "comercial", "t-a");
await pessoa("gc.a@t.example", "gestor_comercial", "t-a");
const V = "ven.a@t.example";
const V2 = "ven2.a@t.example";
const B = "dir.b@t.example";
const P = "a".repeat(64);
const TOKEN = "1//token-de-teste-bem-comprido";
const id = await como(V, () =>
  um(
    "insert into public.reunioes(empresa_id,titulo,inicio,fim,responsavel) values ('t-a','Diagnóstico',now()+interval '1 day',now()+interval '25 hours',$1) returning id",
    [V],
  ),
);
const chave = (quem, ...args) =>
  como(quem, () =>
    um("select public.google_chave($1,$2,$3)", [args[0], args[1] ?? null, args[2] ?? null]),
  );

await prova("ligar guarda a conta, e ninguém lê a tabela pelo navegador", async () => {
  await recusa(
    como(V, () => db.query("select public.google_ligar($1,$2,$3)", ["curto", "v@gmail.com", P])),
    "Não foi possível ligar",
  );
  await como(V, () => db.query("select public.google_ligar($1,$2,$3)", [TOKEN, "V@Gmail.com", P]));
  assert.equal(await como(V, () => um("select public.minha_conta_google()")), "v@gmail.com");
  assert.equal(await como(V2, () => um("select public.minha_conta_google()")), null);
  await recusa(
    como(V, () => db.query("select * from public.google_contas")),
    "permission denied",
  );
  await recusa(
    como(null, () => db.query("select public.minha_conta_google()"), "anon"),
    "permission denied",
  );
});

await prova("a chave só sai com a prova do serviço", async () => {
  assert.equal(await chave(V, P), TOKEN);
  assert.equal(await chave(V, "b".repeat(64)), null);
});

await prova(
  "colega da mesma empresa alcança a chave do responsável; de outra empresa, não",
  async () => {
    assert.equal(await chave(V2, P, V, "t-a"), TOKEN);
    assert.equal(await chave(B, P, V, "t-a"), null);
    assert.equal(await chave(B, P, V, "t-b"), null);
    assert.equal(await chave(V2, P, V), null);
  },
);

await prova("a reunião só vem para quem a vê", async () => {
  await como(V, () =>
    db.query("select public.definir_participantes($1,$2)", [id, ["cliente@fora.example"]]),
  );
  const r = await como(V, () => um("select public.google_reuniao($1)", [id]));
  assert.equal(r.titulo, "Diagnóstico");
  assert.deepEqual(r.convidados, ["cliente@fora.example"]);
  assert.equal(r.cancelada, false);
  assert.equal(await como(V2, () => um("select public.google_reuniao($1)", [id])), null);
  assert.equal(await como(B, () => um("select public.google_reuniao($1)", [id])), null);
});

await prova(
  "o evento só é anotado com a prova; o Meet entra se o local estiver vazio",
  async () => {
    const grava = (quem, evento, link, p) =>
      como(quem, () =>
        db.query("select public.google_evento_gravar($1,$2,$3,$4)", [id, evento, link, p]),
      );
    const r = () =>
      linhas("select google_evento, local from public.reunioes where id=$1", [id]).then(
        (l) => l[0],
      );
    await grava(V, "ev1", "https://meet.google.com/abc-defg-hij", "b".repeat(64));
    assert.equal((await r()).google_evento, null);
    await grava(V, "ev1", "https://exemplo.com/x", P);
    assert.deepEqual(await r(), { google_evento: "ev1", local: null });
    await grava(V, "ev1", "https://meet.google.com/abc-defg-hij", P);
    assert.equal((await r()).local, "https://meet.google.com/abc-defg-hij");
    await grava(V, null, "https://meet.google.com/zzz-zzzz-zzz", P);
    assert.deepEqual(await r(), {
      google_evento: null,
      local: "https://meet.google.com/abc-defg-hij",
    });
  },
);

await prova("desligar apaga a conta e a chave do cofre", async () => {
  await como(V, () => db.query("select public.google_desligar()"));
  assert.equal(await chave(V, P), null);
  assert.equal(
    Number(await um("select count(*) from vault.secrets where name like 'google_%'")),
    0,
  );
  assert.equal(Number(await um("select count(*) from public.google_contas")), 0);
});

console.log(`\nensaio-74: ${n} provas passaram.`);
