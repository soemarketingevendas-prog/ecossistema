// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 61 (implantação em 16 etapas). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-61.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const painel = (email) => como(email, () => um("select public.implantacoes_painel()"));
const ficha = async (email, empresa = "t-a") =>
  (await painel(email)).implantacoes.find((i) => i.empresa === empresa);
const etapa = async (n, empresa = "t-a") => (await ficha("ges@t.example", empresa)).etapas[n - 1];
const marca = (email, n, situacao = "feita", nota = null, empresa = "t-a") =>
  como(email, () =>
    db.query("select public.marcar_etapa($1,$2,$3,$4)", [empresa, n, situacao, nota]),
  );
const salva = (email, p, empresa = "t-a") =>
  como(email, () =>
    db.query("select public.salvar_implantacao($1,$2)", [empresa, JSON.stringify(p)]),
  );
const libera = (email, grupo, motivo) =>
  como(email, () => db.query("select public.liberar_grupo('t-a',$1,$2)", [grupo, motivo]));

await prova(
  "ficha: nasce com o cliente; quem administra vê todas, os outros só as que cuidam",
  async () => {
    const p = await painel("ges@t.example");
    assert.ok(
      p.implantacoes.some((i) => i.empresa === "t-a") &&
        p.implantacoes.some((i) => i.empresa === "t-b"),
    );
    assert.ok(
      p.pessoas.includes("cs@t.example") && !p.pessoas.includes("dir.a@t.example"),
      "só a equipe do grupo pode ser responsável",
    );
    assert.equal(p.libera, false);
    assert.equal((await painel("crm@t.example")).libera, true);
    assert.equal((await ficha("ges@t.example")).etapas.length, 16);
    assert.deepEqual(await painel("dir.a@t.example"), {
      implantacoes: [],
      pessoas: [],
      libera: false,
    });
    assert.deepEqual((await painel("cs@t.example")).implantacoes, []);
    assert.equal(
      await um(
        "select count(*)::int from public.empresas e where e.tipo='cliente' and not exists(select 1 from public.implantacoes i where i.empresa_id=e.id)",
      ),
      0,
    );
    await recusa(
      como(null, () => db.query("select public.implantacoes_painel()"), "anon"),
      "permission denied",
    );
    await recusa(
      como("ges@t.example", () => db.query("select * from public.implantacoes")),
      "permission denied",
    );
    await recusa(
      como("ges@t.example", () => db.query("select public.implantacao_resolvidas('t-a')")),
      "permission denied",
    );
  },
);
await prova("etapa sozinha: acompanha o dado de verdade e ninguém marca à mão", async () => {
  assert.deepEqual(
    [(await etapa(3)).situacao, (await etapa(3)).sozinha],
    ["feita", true],
    "a direção do cliente já tem acesso",
  );
  assert.equal((await etapa(9)).situacao, "pendente");
  const canal = await um(
    "insert into public.canais(empresa_id,tipo,nome,situacao) values ('t-a','whatsapp_qr','Zap A','ligado') returning id",
  );
  assert.equal((await etapa(9)).situacao, "feita");
  await db.query("update public.canais set situacao='desligado' where id=$1", [canal]);
  assert.equal((await etapa(9)).situacao, "pendente", "o WhatsApp caiu: a etapa volta");
  await recusa(marca("ges@t.example", 9), "o sistema confere sozinho");
  await recusa(marca("ges@t.example", 17), "Etapa inválida");
  await recusa(marca("ges@t.example", 1, "talvez"), "Etapa inválida");
});
await prova(
  "travas: grupo só abre com o anterior resolvido; liberar é do Diretor do grupo e do Implantador",
  async () => {
    await recusa(marca("ges@t.example", 6), "Termine o grupo anterior");
    await marca("ges@t.example", 1, "feita", "  Recebido por e-mail  ");
    assert.deepEqual(
      [(await etapa(1)).situacao, (await etapa(1)).nota, (await etapa(1)).por],
      ["feita", "Recebido por e-mail", "ges@t.example"],
    );
    await marca("ges@t.example", 2, "nao_se_aplica");
    assert.equal((await etapa(2)).situacao, "nao_se_aplica");
    await marca("ges@t.example", 4);
    await marca("ges@t.example", 6);
    await marca("ges@t.example", 1, "pendente");
    assert.equal((await etapa(1)).situacao, "pendente", "desfazer volta a pendente");
    await marca("ges@t.example", 1);
    await recusa(marca("ges@t.example", 14), "Termine o grupo anterior");
    await recusa(libera("dir.a@t.example", 4, "Cliente com pressa"), "Sem permissão");
    await recusa(libera("ges@t.example", 4, "Cliente com pressa"), "Sem permissão");
    await recusa(libera("crm@t.example", 4, " "), "Escreva o motivo");
    await libera("crm@t.example", 4, "Cliente com pressa");
    assert.deepEqual(
      [(await ficha("ges@t.example")).liberado_ate, (await ficha("ges@t.example")).liberado_motivo],
      [4, "Cliente com pressa"],
    );
    await marca("ges@t.example", 14);
    await recusa(marca("ges@t.example", 16), "só abre com as outras etapas resolvidas");
    await libera("crm@t.example", 1, null);
    assert.equal((await ficha("ges@t.example")).liberado_motivo, null);
  },
);
await prova(
  "responsáveis e parada: só quem administra troca responsável; quem cuida marca e para",
  async () => {
    await recusa(
      salva("ges@t.example", { responsavel: "ven.a@t.example" }),
      "Escolha alguém da equipe do grupo",
    );
    await recusa(marca("cs@t.example", 7), "Sem permissão");
    await salva("ges@t.example", {
      responsavel: "crm@t.example",
      responsavel_cs: " CS@t.example ",
    });
    const minhas = (await painel("cs@t.example")).implantacoes;
    assert.deepEqual(
      minhas.map((i) => [i.empresa, i.responsavel_cs]),
      [["t-a", "cs@t.example"]],
    );
    await marca("cs@t.example", 7);
    await salva("cs@t.example", { parada_motivo: "Cliente não enviou os dados" });
    assert.equal((await ficha("ges@t.example")).parada_motivo, "Cliente não enviou os dados");
    assert.equal(
      (await ficha("ges@t.example")).responsavel,
      "crm@t.example",
      "salvar a parada não mexe no responsável",
    );
    await recusa(salva("cs@t.example", { parada_motivo: "x" }), "Escreva o motivo");
    await recusa(salva("cs@t.example", { responsavel_cs: null }), "Sem permissão");
    await recusa(marca("cs@t.example", 1, "feita", null, "t-b"), "Sem permissão");
    await recusa(salva("dir.a@t.example", { parada_motivo: "Não quero mais" }), "Sem permissão");
    await recusa(marca("dir.a@t.example", 8), "Sem permissão");
  },
);
await prova("cliente: a direção lê a própria ficha, sem observação nem responsável", async () => {
  const minha = await como("dir.a@t.example", () => um("select public.minha_implantacao('t-a')"));
  assert.deepEqual(Object.keys(minha).sort(), ["concluida_em", "etapas", "formulario"]);
  assert.deepEqual(Object.keys(minha.etapas[0]).sort(), ["n", "situacao", "sozinha"]);
  assert.equal(minha.etapas[0].situacao, "feita");
  await recusa(
    como("dir.b@t.example", () => db.query("select public.minha_implantacao('t-a')")),
    "Sem permissão",
  );
  await recusa(
    como("ven.a@t.example", () => db.query("select public.minha_implantacao('t-a')")),
    "Sem permissão",
  );
});
await prova(
  "entrega: só com tudo resolvido; conclui, tira a parada e passa o cliente para o CS",
  async () => {
    // Em ordem: cada grupo só abre com o anterior resolvido.
    for (const n of [5, 8, 9, 10, 11, 12, 13, 15])
      await marca("ges@t.example", n, [8, 10, 15].includes(n) ? "feita" : "nao_se_aplica");
    await recusa(marca("ges@t.example", 16, "nao_se_aplica"), "não pode ser dispensada");
    await marca("cs@t.example", 16);
    const f = await ficha("ges@t.example");
    assert.ok(f.concluida_em);
    assert.equal(f.parada_motivo, null);
    assert.equal(
      await um(
        "select count(*)::int from public.tarefas where responsavel='cs@t.example' and titulo='Acompanhar o cliente: Cliente A' and empresa_id=$1",
        [gestora],
      ),
      1,
    );
    await marca("ges@t.example", 16, "pendente");
    assert.equal((await ficha("ges@t.example")).concluida_em, null);
  },
);
console.log(`\n${n} provas passaram`);
