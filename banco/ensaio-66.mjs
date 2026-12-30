// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 66 (entrada da equipe no CRM do cliente). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-66.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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

const crm = "crm@t.example";
const contato = await um(
  "insert into public.contatos(empresa_id,nome,telefone) values ('t-a','Fulano','62900001234') returning id",
);
const ve = (email, empresa = "t-a") =>
  como(email, async () => ({
    contatos: Number(
      await um("select count(*) from public.contatos where empresa_id=$1", [empresa]),
    ),
    admin: await um("select public.pode($1,'admin')", [empresa]),
    perfis: (
      await linhas("select perfil from public.minhas_empresas() where empresa_id=$1", [empresa])
    ).map((l) => l.perfil),
    situacao: await um("select public.minha_entrada($1)", [empresa]),
  }));
const entra = (email, motivo, empresa = "t-a") =>
  como(email, () => db.query("select public.entrar_no_cliente($1,$2)", [empresa, motivo]));
const pede = (email, motivo, empresa = "t-a") =>
  como(email, () => db.query("select public.pedir_entrada($1,$2)", [empresa, motivo]));
const responde = (email, id, sim) =>
  como(email, () => db.query("select public.responder_entrada($1,$2)", [id, sim]));
const pedidos = (email, empresa = "t-a") =>
  como(email, () => um("select public.pedidos_de_entrada($1)", [empresa]));
const registro = (email) => como(email, () => um("select public.entradas_registro(30)"));
assert.ok(contato);

await prova(
  "sem entrada: o Implantador não lê o cliente e a tela recebe o cargo dele",
  async () => {
    assert.deepEqual(await ve(crm), {
      contatos: 0,
      admin: false,
      perfis: ["gestor_crm"],
      situacao: null,
    });
  },
);

await prova(
  "entrada livre: pede motivo, vale só naquele cliente e some depois de 24 horas",
  async () => {
    await recusa(entra(crm, "  ok "), "motivo");
    await recusa(entra("dir.a@t.example", "Quero entrar em outro"), "Sem permissão");
    await recusa(entra(crm, "Empresa do grupo", gestora), "Cliente não encontrado");
    await entra(crm, "Ajustar o chatbot");
    assert.deepEqual(await ve(crm), {
      contatos: 1,
      admin: true,
      perfis: ["admin"],
      situacao: "valendo",
    });
    assert.deepEqual(await ve(crm, "t-b"), {
      contatos: 0,
      admin: false,
      perfis: ["gestor_crm"],
      situacao: null,
    });
    await db.exec("update public.entradas_no_cliente set vale_ate=now()-interval '1 minute'");
    assert.deepEqual(await ve(crm), {
      contatos: 0,
      admin: false,
      perfis: ["gestor_crm"],
      situacao: null,
    });
  },
);

await prova(
  "pedido: fica pendente sem valer, não repete, e só a direção do cliente responde",
  async () => {
    await pede(crm, "Conferir a automação", "t-b");
    assert.equal((await ve(crm, "t-b")).situacao, "pendente");
    assert.equal((await ve(crm, "t-b")).admin, false);
    await recusa(pede(crm, "De novo o mesmo", "t-b"), "Já existe um pedido");
    const [p] = await pedidos("dir.b@t.example", "t-b");
    assert.equal(p.motivo, "Conferir a automação");
    assert.equal(p.autor, crm);
    await recusa(responde("dir.a@t.example", p.id, true), "Pedido não encontrado");
    await recusa(responde(crm, p.id, true), "Pedido não encontrado");
    await recusa(responde("ges@t.example", p.id, true), "Pedido não encontrado");
    await responde("dir.b@t.example", p.id, false);
    assert.equal((await ve(crm, "t-b")).situacao, "negada");
    assert.equal((await ve(crm, "t-b")).admin, false);
    await pede(crm, "Conferir a automação outra vez", "t-b");
    const [novo] = await pedidos("dir.b@t.example", "t-b");
    await responde("dir.b@t.example", novo.id, true);
    assert.deepEqual(await ve(crm, "t-b"), {
      contatos: 0,
      admin: true,
      perfis: ["admin"],
      situacao: "valendo",
    });
    await recusa(responde("dir.b@t.example", novo.id, false), "Pedido não encontrado");
  },
);

await prova(
  "quem entrou pelo salto não responde pedidos; o vendedor do cliente não vê a lista",
  async () => {
    await pede(crm, "Terceiro pedido aberto", "t-a");
    await entra(crm, "Manutenção urgente");
    assert.deepEqual(await pedidos(crm), []);
    assert.deepEqual(await pedidos("ven.a@t.example"), []);
    const [p] = await pedidos("dir.a@t.example");
    await recusa(responde(crm, p.id, true), "Pedido não encontrado");
  },
);

await prova(
  "o cliente vê só os pedidos; o registro mostra tudo ao Diretor do grupo e a cada um o seu",
  async () => {
    assert.ok((await pedidos("dir.a@t.example")).every((p) => p.motivo !== "Manutenção urgente"));
    await pessoa("dono@t.example");
    await db.exec("insert into public.acessos(email,perfil) values ('dono@t.example','super')");
    await entra("dono@t.example", "Ver o funil do cliente");
    const doDono = await registro("dono@t.example");
    assert.ok(
      doDono.some((e) => e.autor === crm && e.tipo === "livre" && e.cliente === "Cliente A"),
    );
    assert.ok(
      doDono.some(
        (e) => e.autor === crm && e.tipo === "pedido" && e.respondido_por === "dir.b@t.example",
      ),
    );
    const doCrm = await registro(crm);
    assert.ok(doCrm.length > 0 && doCrm.every((e) => e.autor === crm));
    assert.deepEqual(await registro("dir.a@t.example"), []);
    await como(crm, () =>
      recusa(db.query("select * from public.entradas_no_cliente"), "permission denied"),
    );
    await como("dir.a@t.example", () =>
      recusa(db.query("select public.entrou('t-a')"), "permission denied"),
    );
  },
);

await prova("perdeu o cargo, perdeu a entrada; a equipe do cliente segue como antes", async () => {
  assert.equal((await ve(crm)).admin, true);
  await db.exec("update public.acessos set ativo=false where email='crm@t.example'");
  assert.equal(await como(crm, () => um("select public.pode('t-a','admin')")), false);
  assert.equal(await como("dir.a@t.example", () => um("select public.pode('t-a','admin')")), true);
  assert.equal(await como("ven.a@t.example", () => um("select public.pode('t-a','admin')")), false);
  assert.equal(await como("dir.a@t.example", () => um("select public.pode('t-b','admin')")), false);
});

console.log(`\n${n} provas passaram.`);
