// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 72 (acesso por função). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-72.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const FIN = "fin@t.example";
await pessoa(FIN, [
  ["financeiro", "soe-sales"],
  ["financeiro", "via-direta"],
]);
await pessoa("dois@t.example", [
  ["financeiro", "soe-sales"],
  ["comercial", "soe-sales"],
]);
await pessoa("dir@t.example", [["admin", "soe-sales"]]);
await pessoa("tra@t.example", [["trafego", "soe-sales"]]);
await db.exec(
  "insert into public.empresas(id,marca_id,nome,tipo) values ('t-a','soe-sales','Cliente A','cliente'); update public.empresa_modulos set ativo=true where empresa_id='t-a' and modulo_id in ('crm','conversas')",
);
await pessoa("fin.a@t.example", [["financeiro", "t-a"]]);

const contato = (empresa, nome) =>
  um("insert into public.contatos(empresa_id,nome) values ($1,$2) returning id", [empresa, nome]);
const lead = await contato("soe-sales", "Lead");
const comprou = await contato("soe-sales", "Comprou");
const funil = (
  await linhas(
    "select e.id, e.funil_id, e.tipo from public.funil_etapas e join public.funis f on f.id=e.funil_id where f.empresa_id='soe-sales' and f.modelo='venda' and not e.automatica and not e.exige_data order by e.ordem",
  )
).reduce((m, e) => ({ [e.tipo]: e, ...m }), {});
const negocio = (c, e) =>
  um(
    "insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo) values ('soe-sales',$1,$2,$3,'Prova') returning id",
    [c, e.funil_id, e.id],
  );
await negocio(lead, funil.aberta);
await negocio(comprou, funil.ganho);
const conversa = async (empresa, c) => {
  const canal = await um(
    "insert into public.canais(empresa_id,nome,tipo) values ($1,'Prova','whatsapp_qr') returning id",
    [empresa],
  );
  return um(
    "insert into public.conversas(empresa_id,canal_id,contato_id) values ($1,$2,$3) returning id",
    [empresa, canal, c],
  );
};
const c1 = await conversa("soe-sales", lead);
const c2 = await conversa("t-a", await contato("t-a", "Da cliente"));
const conta = (email, q, v) => como(email, () => um(`select count(*)::int from ${q}`, v));
const nomes = async (email) =>
  (
    await como(email, () =>
      linhas(
        "select nome from public.contatos where empresa_id='soe-sales' and nome in ('Lead','Comprou') order by nome",
      ),
    )
  ).map((x) => x.nome);

await prova("financeiro não lê conversa; no CRM de cliente continua lendo", async () => {
  assert.equal(await conta(FIN, "public.conversas"), 0);
  assert.equal(await conta("fin.a@t.example", "public.conversas where id=$1", [c2]), 1);
});
await prova("financeiro vê o cliente e a venda fechada, não o lead", async () => {
  assert.deepEqual(await nomes(FIN), ["Comprou"]);
  assert.equal(
    await conta(FIN, "public.negocios where empresa_id='soe-sales' and situacao<>'ganho'"),
    0,
  );
  assert.equal(await conta(FIN, "public.negocios where contato_id=$1", [comprou]), 1);
});
await prova("na Via Direta, o financeiro vê o nome de quem tem pacote", async () =>
  assert.equal(
    await conta(
      FIN,
      "public.pacotes p where not exists(select 1 from public.contatos c where c.id=p.contato_id)",
    ),
    0,
  ),
);
await prova("quem também vende e a direção continuam vendo tudo", async () => {
  for (const e of ["dois@t.example", "dir@t.example"]) {
    assert.deepEqual(await nomes(e), ["Comprou", "Lead"], e);
    assert.equal(await conta(e, "public.conversas where id=$1", [c1]), 1, e);
  }
});
await prova("design: é da equipe, mas não abre tráfego nem captação", async () => {
  const cargo = await um(
    `insert into public.cargos(nome,nivel,area,departamentos) values ('Prova design','equipe','design','{"design":"mexer"}') returning id`,
  );
  await pessoa("des@t.example", []);
  await db.query(
    "insert into public.acessos(email,perfil,empresa_id,cargo_id) values ('des@t.example','personalizado','soe-sales',$1)",
    [cargo],
  );
  assert.equal(await um("select public.e_da_equipe_da('soe-sales','des@t.example')"), true);
  const trafego = (e) =>
    como(e, () => db.query("select public.trafego_da('soe-sales',current_date-30,current_date)"));
  await recusa(trafego("des@t.example"), "Sem permissão");
  await recusa(
    como("des@t.example", () => db.query("select public.captacao_da('soe-sales')")),
    "Sem permissão",
  );
  await como("des@t.example", () =>
    db.query("select * from public.clientes_da_empresa('soe-sales')"),
  );
  await trafego("tra@t.example");
});
await prova("design cria e conclui a própria atividade", async () => {
  await como("des@t.example", async () => {
    const t = await um(
      "insert into public.tarefas(empresa_id,titulo,responsavel) values ('soe-sales','Arte','des@t.example') returning id",
    );
    assert.equal(
      (await db.query("update public.tarefas set situacao='feita' where id=$1 returning id", [t]))
        .rows.length,
      1,
    );
  });
});
console.log(`TUDO CERTO: ${n} provas`);
