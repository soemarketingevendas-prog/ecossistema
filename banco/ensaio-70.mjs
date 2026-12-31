// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 70 (agenda com participantes). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-70.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const FORA = "cliente@fora.example";
const id = await como(V, () =>
  um(
    "insert into public.reunioes(empresa_id,titulo,inicio,fim,responsavel,cancelada_em,cancelada_por) values ('t-a','Diagnóstico',now()+interval '1 day',now()+interval '25 hours',$1,now(),'x') returning id",
    [V],
  ),
);
const ve = (email) =>
  como(email, async () =>
    Number(await um("select count(*) from public.reunioes where id=$1", [id])),
  );
const define = (email, lista) =>
  como(email, () => db.query("select public.definir_participantes($1,$2)", [id, lista]));
const partes = () =>
  linhas(
    "select email, de_fora, visto_em from public.reuniao_participantes where reuniao_id=$1 order by email",
    [id],
  );
const reuniao = () =>
  linhas("select cancelada_em, cancelada_por, titulo from public.reunioes where id=$1", [id]).then(
    (l) => l[0],
  );

await prova("reunião nova não nasce cancelada e o colega não vê", async () => {
  assert.equal((await reuniao()).cancelada_em, null);
  assert.equal((await reuniao()).cancelada_por, null);
  assert.equal(await ve(V2), 0);
});

await prova(
  "colega incluído vê e marca como visto; convidado de fora fica só na lista",
  async () => {
    await define(V, [V2, " Cliente@Fora.example ", V, V2]);
    const p = await partes();
    assert.deepEqual(
      p.map((x) => [x.email, x.de_fora]),
      [
        [FORA, true],
        [V2, false],
      ],
    );
    assert.equal(await ve(V2), 1);
    assert.equal(
      await como(
        V2,
        async () =>
          (await linhas("select email from public.reuniao_participantes where reuniao_id=$1", [id]))
            .length,
      ),
      2,
    );
    await como(V2, () => db.query("select public.ver_reuniao($1)", [id]));
    assert.ok((await partes()).find((x) => x.email === V2).visto_em);
    assert.equal((await partes()).find((x) => x.email === FORA).visto_em, null);
  },
);

await prova("participante não edita nem cancela nem mexe na lista", async () => {
  const mudou = await como(
    V2,
    async () =>
      (
        await db.query(
          "update public.reunioes set titulo='Outro', cancelada_em=now() where id=$1 returning id",
          [id],
        )
      ).rows.length,
  );
  assert.equal(mudou, 0);
  assert.equal((await reuniao()).titulo, "Diagnóstico");
  await recusa(define(V2, [V2, "gc.a@t.example"]), "Sem permissão");
  await como(V2, () =>
    recusa(
      db.query(
        "insert into public.reuniao_participantes(reuniao_id,empresa_id,email) values ($1,'t-a','gc.a@t.example')",
        [id],
      ),
      "permission denied",
    ),
  );
});

await prova("trocar a lista mantém o visto de quem ficou e recusa e-mail torto", async () => {
  await define("gc.a@t.example", [V2, "dir.a@t.example"]);
  const p = await partes();
  assert.deepEqual(
    p.map((x) => x.email),
    ["dir.a@t.example", V2],
  );
  assert.ok(p.find((x) => x.email === V2).visto_em);
  await recusa(define(V, ["sem-arroba"]), "Confira os e-mails");
  await recusa(define("dir.b@t.example", [V2]), "Sem permissão");
});

await prova(
  "gente de outra empresa entra só como convidado de fora e não passa a ver",
  async () => {
    await define(V, [V2, "dir.b@t.example"]);
    assert.equal((await partes()).find((x) => x.email === "dir.b@t.example").de_fora, true);
    assert.equal(await ve("dir.b@t.example"), 0);
    assert.equal(
      await como("dir.b@t.example", async () =>
        Number(await um("select count(*) from public.reuniao_participantes")),
      ),
      0,
    );
  },
);

await prova("cancelar anota quem e quando; desfazer limpa; ninguém escolhe o nome", async () => {
  await como(V, () =>
    db.query(
      "update public.reunioes set cancelada_em='2000-01-01', cancelada_por='outro@t.example' where id=$1",
      [id],
    ),
  );
  let r = await reuniao();
  assert.equal(r.cancelada_por, V);
  assert.ok(new Date(r.cancelada_em).getFullYear() > 2000);
  await como(V, () =>
    db.query("update public.reunioes set titulo='Diagnóstico 2', cancelada_por='z' where id=$1", [
      id,
    ]),
  );
  assert.equal((await reuniao()).cancelada_por, V);
  await como(V, () => db.query("update public.reunioes set cancelada_em=null where id=$1", [id]));
  r = await reuniao();
  assert.equal(r.cancelada_em, null);
  assert.equal(r.cancelada_por, null);
});

await prova("sair da reunião tira a visão; perder o acesso também", async () => {
  await db.exec("update public.acessos set ativo=false where email='ven2.a@t.example'");
  assert.equal(await ve(V2), 0);
  await db.exec("update public.acessos set ativo=true where email='ven2.a@t.example'");
  assert.equal(await ve(V2), 1);
  await como(V2, () => db.query("select public.sair_da_reuniao($1)", [id]));
  assert.equal(await ve(V2), 0);
});

console.log(`\n${n} provas passaram.`);
