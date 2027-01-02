// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 71 (limite por etapa). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-71.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const V = "ven@t.example";
const DIR = "dir@t.example";
const CRM = "crm@t.example";
await pessoa(V, [
  ["comercial", "soe-sales"],
  ["comercial", "viagemads"],
]);
await pessoa("colega@t.example", [["comercial", "soe-sales"]]);
await pessoa(DIR, [["admin", "soe-sales"]]);
await pessoa("dir2@t.example", [["admin", "viagemads"]]);
await pessoa(CRM, [["gestor_crm", null]]);

const etapas = (empresa) =>
  linhas(
    "select e.id, e.funil_id from public.funil_etapas e join public.funis f on f.id=e.funil_id where f.empresa_id=$1 and e.tipo='aberta' and not e.automatica and not e.exige_data order by f.ordem, f.nome, e.ordem",
    [empresa],
  );
const [e1, e2, e3] = await etapas("soe-sales");
assert.ok(e3 && e1.funil_id === e3.funil_id, "o funil de prova precisa de três etapas abertas");
const [v1, v2] = await etapas("viagemads");
const card = async (empresa, e, dono = V) => {
  const c = await um(
    "insert into public.contatos(empresa_id,nome,responsavel) values ($1,'Prova',$2) returning id",
    [empresa, dono],
  );
  return um(
    "insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,responsavel) values ($1,$2,$3,$4,'Prova',$5) returning id",
    [empresa, c, e.funil_id, e.id, dono],
  );
};
const c1 = await card("soe-sales", e1);
const c2 = await card("soe-sales", e2);
const c3 = await card("soe-sales", e3);
await card("viagemads", v1);
await card("viagemads", v2);
const colega = await card("soe-sales", e3, "colega@t.example");

const ve = (email, empresa = "soe-sales") =>
  como(email, () =>
    linhas("select id from public.negocios where empresa_id=$1 and titulo='Prova' order by id", [
      empresa,
    ]),
  ).then((l) => l.map((x) => x.id));
const igual = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());
const acesso = (email, empresa) =>
  um("select id from public.acessos where email=$1 and empresa_id=$2", [email, empresa]);
const daV = await acesso(V, "soe-sales");
const limita = (quem, lista, id = daV, empresa = "soe-sales") =>
  como(quem, () =>
    db.query(
      "insert into public.acesso_etapas(id,empresa_id,etapas) values ($1,$2,$3) on conflict (id) do update set etapas=excluded.etapas",
      [id, empresa, lista],
    ),
  );
const move = (email, id, etapa) =>
  como(email, () =>
    db.query("update public.negocios set etapa_id=$2 where id=$1 returning id", [id, etapa.id]),
  ).then((r) => r.rows.length);
const RLS = "row-level security";

await prova("sem limite, tudo continua igual", async () => igual(await ve(V), [c1, c2, c3]));

await prova("vendedor não cria limite para si nem para o colega", async () => {
  await recusa(limita(V, [e1.id]), RLS);
  await recusa(limita(V, [e1.id], await acesso("colega@t.example", "soe-sales")), RLS);
});
await prova("diretor de outra empresa não cria limite aqui", () =>
  recusa(limita("dir2@t.example", [e1.id]), RLS),
);
await prova("etapa de outra empresa, lista vazia e empresa trocada são recusadas", async () => {
  await recusa(limita(DIR, [v1.id]), RLS);
  await recusa(limita(DIR, []), "check constraint");
  await recusa(limita(DIR, [v1.id], daV, "viagemads"), RLS);
});

await prova("o diretor limita, e a pessoa só vê as etapas marcadas", async () => {
  await limita(DIR, [e1.id, e2.id]);
  igual(await ve(V), [c1, c2]);
});
await prova("o contato do cartão escondido continua visível", async () =>
  assert.equal(
    await como(V, () =>
      um(
        "select count(*)::int from public.contatos where nome='Prova' and empresa_id='soe-sales' and responsavel=$1",
        [V],
      ),
    ),
    3,
  ),
);
await prova("o histórico do cartão escondido também some", async () => {
  await db.query(
    "insert into public.negocio_historico(negocio_id,tipo,texto,autor) values ($1,'nota','x',$2)",
    [c3, V],
  );
  assert.equal(
    await como(V, () =>
      um("select count(*)::int from public.negocio_historico where negocio_id=$1", [c3]),
    ),
    0,
  );
});
await prova(
  "o limite de uma empresa não vale na outra, nem para o colega e o diretor",
  async () => {
    assert.equal((await ve(V, "viagemads")).length, 2);
    igual(await ve("colega@t.example"), [colega]);
    igual(await ve(DIR), [c1, c2, c3, colega]);
  },
);
await prova("move entre as marcadas; para fora, é recusado; o escondido não se mexe", async () => {
  assert.equal(await move(V, c1, e2), 1);
  assert.equal(await move(V, c1, e1), 1);
  await recusa(move(V, c1, e3), RLS);
  assert.equal(await move(V, c3, e1), 0);
});
await prova("não cria cartão em etapa fora do limite", async () => {
  const contato = await um(
    "insert into public.contatos(empresa_id,nome,responsavel) values ('soe-sales','Prova 2',$1) returning id",
    [V],
  );
  const cria = (e) =>
    como(V, () =>
      db.query(
        "insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,responsavel) values ('soe-sales',$1,$2,$3,'Outro',$4)",
        [contato, e.funil_id, e.id, V],
      ),
    );
  await recusa(cria(e3), RLS);
  await cria(e1);
});
await prova("a pessoa não lê, não muda e não apaga o próprio limite", async () => {
  await como(V, async () => {
    assert.equal(await um("select count(*)::int from public.acesso_etapas"), 0);
    assert.equal((await db.query("delete from public.acesso_etapas returning id")).rows.length, 0);
  });
  igual(await ve(V), [c1, c2]);
});
await prova("apagar as etapas marcadas não solta o limite", async () => {
  const some = "33333333-3333-4333-8333-333333333333";
  await db.query("update public.acesso_etapas set etapas=$1 where id=$2", [[some], daV]);
  igual(await ve(V), []);
});
await prova("o implantador também limita, e a mudança fica registrada", async () => {
  await limita(CRM, [e3.id]);
  igual(await ve(V), [c3]);
  assert.equal(
    await um(
      "select autor from public.auditoria where tabela='acesso_etapas' order by id desc limit 1",
    ),
    CRM,
  );
});
await prova("tirar o limite devolve tudo", async () => {
  await como(DIR, () => db.query("delete from public.acesso_etapas where id=$1", [daV]));
  igual(await ve(V), [c1, c2, c3]);
});
await prova("visitante sem login não lê a tabela", () =>
  recusa(
    como(null, () => db.query("select * from public.acesso_etapas"), "anon"),
    "permission denied",
  ),
);
console.log(`TUDO CERTO: ${n} provas`);
