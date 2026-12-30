// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 69 (quadro de atividades). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-69.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const cria = (email, titulo, extra = {}) =>
  como(email, () =>
    um(
      "insert into public.tarefas(empresa_id,titulo,responsavel,criada_por,situacao) values ('t-a',$1,$2,$3,$4) returning id",
      [titulo, email, extra.criada_por ?? null, extra.situacao ?? "a_fazer"],
    ),
  );
const tarefa = (id) =>
  linhas("select situacao, feita_em, criada_por, titulo from public.tarefas where id=$1", [
    id,
  ]).then((l) => l[0]);
const ve = (email, id) =>
  como(email, async () =>
    Number(await um("select count(*) from public.tarefas where id=$1", [id])),
  );
const muda = (email, id, campos) =>
  como(email, () =>
    db.query(
      `update public.tarefas set ${Object.keys(campos)
        .map((c, i) => `${c}=$${i + 2}`)
        .join(",")} where id=$1 returning id`,
      [id, ...Object.values(campos)],
    ),
  ).then((r) => r.rows.length);
const inclui = (email, id, quem, entra = true) =>
  como(email, () => db.query("select public.participar_da_tarefa($1,$2,$3)", [id, quem, entra]));

const id = await cria(V, "Ligar para o cliente", { criada_por: "outro@t.example" });

await prova("tarefa nova: nasce em A fazer, no nome de quem criou, e o colega não vê", async () => {
  const t = await tarefa(id);
  assert.equal(t.situacao, "a_fazer");
  assert.equal(t.criada_por, V);
  assert.equal(await ve(V2, id), 0);
  const pronta = await cria(V, "Já nasce feita", { situacao: "feita" });
  assert.ok((await tarefa(pronta)).feita_em);
});

await prova("incluído: vê, move e comenta; não muda o título nem apaga", async () => {
  await inclui(V, id, V2);
  await inclui(V, id, V2);
  assert.equal(await ve(V2, id), 1);
  assert.equal(await muda(V2, id, { situacao: "fazendo" }), 1);
  assert.equal((await tarefa(id)).feita_em, null);
  assert.equal(await muda(V2, id, { situacao: "feita" }), 1);
  assert.ok((await tarefa(id)).feita_em);
  assert.equal(await muda(V2, id, { situacao: "a_fazer" }), 1);
  assert.equal((await tarefa(id)).feita_em, null);
  await recusa(muda(V2, id, { titulo: "Outro título" }), "só muda a situação");
  await recusa(muda(V2, id, { responsavel: V2 }), "só muda a situação");
  assert.equal(
    await como(
      V2,
      async () =>
        (await db.query("delete from public.tarefas where id=$1 returning id", [id])).rows.length,
    ),
    0,
  );
  await como(V2, () =>
    db.query(
      "insert into public.tarefa_comentarios(tarefa_id,empresa_id,autor,texto) values ($1,'t-a',$2,'Já liguei')",
      [id, V2],
    ),
  );
  await como(V2, () =>
    recusa(
      db.query(
        "insert into public.tarefa_comentarios(tarefa_id,empresa_id,autor,texto) values ($1,'t-a',$2,'Em nome de outro')",
        [id, V],
      ),
      "row-level security",
    ),
  );
  assert.equal(
    await como(V, async () =>
      Number(await um("select count(*) from public.tarefa_comentarios where tarefa_id=$1", [id])),
    ),
    1,
  );
});

await prova(
  "a lista antiga continua valendo: marcar feita move para Feito, e desmarcar volta",
  async () => {
    assert.equal(await muda(V, id, { feita_em: new Date().toISOString() }), 1);
    assert.equal((await tarefa(id)).situacao, "feita");
    assert.equal(await muda(V, id, { feita_em: null }), 1);
    assert.equal((await tarefa(id)).situacao, "a_fazer");
    assert.equal(
      await muda(V, id, { titulo: "Ligar para o cliente hoje", criada_por: "x@t.example" }),
      1,
    );
    assert.equal((await tarefa(id)).criada_por, V);
  },
);

await prova(
  "só entra quem é da equipe da empresa, e só inclui quem criou, o responsável ou a gestão",
  async () => {
    await recusa(inclui(V, id, "dir.b@t.example"), "não é da equipe");
    await recusa(inclui(V, id, V), "já é a responsável");
    await recusa(inclui(V2, id, "gc.a@t.example"), "Sem permissão");
    await recusa(inclui("dir.b@t.example", id, "dir.b@t.example"), "Sem permissão");
    await inclui("gc.a@t.example", id, "dir.a@t.example");
    await inclui("dir.a@t.example", id, "dir.a@t.example", false);
    assert.deepEqual(
      await como(V, () => um("select public.equipe_da_tarefa('t-a')")),
      ["dir.a@t.example", "gc.a@t.example", V, V2].sort(),
    );
    assert.deepEqual(
      await como("dir.b@t.example", () => um("select public.equipe_da_tarefa('t-a')")),
      [],
    );
  },
);

await prova("quem está de fora não lê participantes nem comentários, e não comenta", async () => {
  const fora = "dir.b@t.example";
  assert.equal(await ve(fora, id), 0);
  assert.equal(
    await como(fora, async () =>
      Number(await um("select count(*) from public.tarefa_participantes")),
    ),
    0,
  );
  assert.equal(
    await como(fora, async () =>
      Number(await um("select count(*) from public.tarefa_comentarios")),
    ),
    0,
  );
  await como(fora, () =>
    recusa(
      db.query(
        "insert into public.tarefa_comentarios(tarefa_id,empresa_id,autor,texto) values ($1,'t-a',$2,'Oi')",
        [id, fora],
      ),
      "row-level security",
    ),
  );
  await como(V2, () =>
    recusa(
      db.query(
        "insert into public.tarefa_participantes(tarefa_id,empresa_id,email) values ($1,'t-a','gc.a@t.example')",
        [id],
      ),
      "permission denied",
    ),
  );
});

await prova(
  "sair da atividade tira a visão; perder o acesso também; tarefa do sistema nasce em A fazer",
  async () => {
    assert.deepEqual(
      (
        await como(V2, () =>
          linhas("select email from public.tarefa_participantes where tarefa_id=$1", [id]),
        )
      ).map((l) => l.email),
      [V2],
    );
    await db.exec("update public.acessos set ativo=false where email='ven2.a@t.example'");
    assert.equal(await ve(V2, id), 0);
    await db.exec("update public.acessos set ativo=true where email='ven2.a@t.example'");
    assert.equal(await ve(V2, id), 1);
    await inclui(V2, id, V2, false);
    assert.equal(await ve(V2, id), 0);
    const doSistema = await um(
      "insert into public.tarefas(empresa_id,titulo,responsavel) values ('t-a','Aviso automático',$1) returning id",
      [V],
    );
    const t = await tarefa(doSistema);
    assert.equal(t.situacao, "a_fazer");
    assert.equal(t.criada_por, null);
  },
);

console.log(`\n${n} provas passaram.`);
