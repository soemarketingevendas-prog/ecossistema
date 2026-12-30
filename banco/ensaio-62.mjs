// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 62 (formulário de implantação). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-62.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const ficha = async (email, empresa = "t-a") =>
  (await como(email, () => um("select public.implantacoes_painel()"))).implantacoes.find(
    (i) => i.empresa === empresa,
  );
const gera = (email, empresa = "t-a") =>
  como(email, () => um("select public.gerar_link_implantacao($1)", [empresa]));
const abre = (codigo) =>
  como(null, () => um("select public.formulario_implantacao($1)", [codigo]), "anon");
const envia = (codigo, p) =>
  como(
    null,
    () =>
      db.query("select public.enviar_formulario_implantacao($1,$2)", [codigo, JSON.stringify(p)]),
    "anon",
  );
const BOAS = {
  razao: "  Cliente A   Ltda ",
  cnpj: "11.222.333/0001-81",
  cidade: "Goiânia",
  uf: "go",
  admin_nome: "Ana Dona",
  admin_whatsapp: "(62) 99999-0001",
  admin_email: " Ana@Cliente.example ",
  equipe: [{ nome: "Beto", email: "Beto@cliente.example", funcao: "Vendedor" }],
  whatsapp_crm: "62 3333-0001",
  horario: "Segunda a sexta, 8h às 18h",
  caminho: "",
  contatos_antigos: true,
  anuncia: ["meta", "google", "meta"],
  aceite: true,
};
await db.exec(
  "select public.salvar_implantacao('t-a','{}'::jsonb) where false; update public.implantacoes set responsavel='crm@t.example', responsavel_cs='cs@t.example' where empresa_id='t-a'",
);

await prova("CNPJ: confere os dígitos, com números e com letras", async () => {
  const vale = (c) => um("select public.cnpj_valido($1)", [c]);
  assert.equal(await vale("11.222.333/0001-81"), true);
  assert.equal(await vale("12.ABC.345/01DE-35"), true, "CNPJ com letras");
  assert.equal(await vale("11.222.333/0001-82"), false);
  assert.equal(await vale("00.000.000/0000-00"), false);
  assert.equal(await vale("123"), false);
  assert.equal(await vale(null), false);
});
let link;
await prova("link: só quem cuida gera; quem abre lê só o nome da empresa", async () => {
  await recusa(gera("dir.a@t.example"), "Sem permissão");
  await recusa(gera("cs@t.example", "t-b"), "Sem permissão");
  await recusa(
    como(null, () => db.query("select public.gerar_link_implantacao('t-a')"), "anon"),
    "permission denied",
  );
  link = await gera("cs@t.example");
  assert.match(link, /^[0-9a-f]{32}$/);
  const f = await abre(link);
  assert.deepEqual(Object.keys(f).sort(), [
    "cor",
    "empresa",
    "gestora",
    "logo",
    "marca",
    "politica",
    "situacao",
    "texto",
  ]);
  assert.deepEqual([f.empresa, f.situacao], ["Cliente A", "aberto"]);
  assert.match(f.texto, /^Autorizo a .+ a usar estes dados/);
  assert.equal(await abre("0".repeat(32)), null);
  assert.equal(await abre(null), null);
  const na = (await ficha("cs@t.example")).formulario;
  assert.equal(na.codigo, link);
  assert.ok(na.vence_em && na.respostas === null);
  await recusa(
    como("ges@t.example", () => db.query("select * from public.implantacao_formularios")),
    "permission denied",
  );
});
await prova("envio: recusa resposta errada, com a etapa 1 ainda pendente", async () => {
  const com = (troca) => envia(link, { ...BOAS, ...troca });
  await recusa(com({ cnpj: "11.222.333/0001-82" }), "Confira o CNPJ");
  await recusa(com({ razao: " " }), "Informe a razão social");
  await recusa(com({ uf: "Goiás" }), "Informe o estado");
  await recusa(com({ admin_email: "ana" }), "Confira o e-mail");
  await recusa(com({ admin_whatsapp: "9999" }), "Confira o WhatsApp");
  await recusa(com({ whatsapp_crm: "" }), "Confira o número de WhatsApp");
  await recusa(com({ horario: "" }), "Informe os dias");
  await recusa(com({ contatos_antigos: "sim" }), "contatos antigos");
  await recusa(com({ anuncia: [] }), "onde a empresa anuncia");
  await recusa(com({ anuncia: ["nao", "meta"] }), "onde a empresa anuncia");
  await recusa(com({ anuncia: ["radio"] }), "onde a empresa anuncia");
  await recusa(com({ equipe: [{ nome: "Beto", email: "x" }] }), "cada pessoa da equipe");
  await recusa(
    com({
      equipe: Array.from({ length: 31 }, (_, k) => ({ nome: "Pessoa", email: `p${k}@c.example` })),
    }),
    "até 30 pessoas",
  );
  await recusa(com({ caminho: "x".repeat(1001) }), "até 1000");
  await recusa(com({ caminho: "x".repeat(30000) }), "Não foi possível enviar");
  await recusa(com({ aceite: false }), "Marque a autorização");
  await recusa(envia("0".repeat(32), BOAS), "Este link não vale mais");
  await recusa(
    como("dir.a@t.example", () => db.query("select public.implantacao_respostas('{}'::jsonb)")),
    "permission denied",
  );
  await com({ extra: "robô" });
  assert.equal((await ficha("cs@t.example")).etapas[0].situacao, "pendente");
});
await prova(
  "envio válido: guarda as respostas, marca a etapa 1 e cria a tarefa de conferir",
  async () => {
    await envia(link, BOAS);
    const f = await ficha("crm@t.example");
    assert.deepEqual(
      [f.etapas[0].situacao, f.etapas[0].por, f.etapas[0].nota],
      ["feita", "formulário do cliente", "Pelo formulário do cliente"],
    );
    const r = f.formulario.respostas;
    assert.deepEqual(
      [
        r.razao,
        r.cnpj,
        r.uf,
        r.admin_email,
        r.admin_whatsapp,
        r.whatsapp_crm,
        r.caminho,
        r.treinamento,
      ],
      [
        "Cliente A Ltda",
        "11222333000181",
        "GO",
        "ana@cliente.example",
        "5562999990001",
        "556233330001",
        null,
        null,
      ],
    );
    assert.deepEqual(r.equipe, [
      { nome: "Beto", email: "beto@cliente.example", funcao: "Vendedor" },
    ]);
    assert.deepEqual([...r.anuncia].sort(), ["google", "meta"]);
    assert.ok(!("aceite" in r) && !("extra" in r));
    assert.deepEqual([f.formulario.codigo, f.formulario.preenchido_por], [null, null]);
    assert.ok(f.formulario.enviado_em);
    assert.match(
      await um("select aceite from public.implantacao_formularios where empresa_id='t-a'"),
      /^Autorizo/,
    );
    assert.equal(
      await um(
        "select count(*)::int from public.tarefas where responsavel='crm@t.example' and titulo='Conferir os dados de Cliente A' and empresa_id=$1 and vence_em>now()",
        [gestora],
      ),
      1,
    );
  },
);
await prova(
  "um envio só: o link mostra recebido; reabrir é gerar outro, e o antigo morre",
  async () => {
    assert.equal((await abre(link)).situacao, "recebido");
    await recusa(envia(link, BOAS), "Este link não vale mais");
    const novo = await gera("crm@t.example");
    assert.notEqual(novo, link);
    assert.equal(await abre(link), null);
    assert.equal((await abre(novo)).situacao, "aberto");
    assert.equal(
      (await ficha("crm@t.example")).formulario.respostas.cidade,
      "Goiânia",
      "as respostas ficam até o novo envio",
    );
    await envia(novo, { ...BOAS, cidade: "Anápolis" });
    assert.equal((await ficha("crm@t.example")).formulario.respostas.cidade, "Anápolis");
    const outro = await gera("crm@t.example");
    await db.exec(
      "update public.implantacao_formularios set vence_em=now()-interval '1 minute' where empresa_id='t-a'",
    );
    assert.equal(await abre(outro), null, "link vencido");
    await recusa(envia(outro, BOAS), "Este link não vale mais");
    assert.equal((await ficha("crm@t.example")).formulario.codigo, null);
  },
);
await prova(
  "equipe preenche pela ficha; sem responsável não nasce tarefa; concluída não gera link",
  async () => {
    const salva = (email, p, empresa = "t-b") =>
      como(email, () =>
        db.query("select public.salvar_respostas_implantacao($1,$2)", [empresa, JSON.stringify(p)]),
      );
    await recusa(salva("cs@t.example", BOAS), "Sem permissão");
    await recusa(salva("dir.b@t.example", BOAS), "Sem permissão");
    await recusa(salva("ges@t.example", { ...BOAS, cnpj: "1" }), "Confira o CNPJ");
    const conferir =
      "select count(*)::int from public.tarefas where titulo like 'Conferir os dados%'";
    const antes = await um(conferir);
    await salva("ges@t.example", { ...BOAS, razao: "Cliente B Ltda", aceite: undefined });
    const b = await ficha("ges@t.example", "t-b");
    assert.deepEqual(
      [b.etapas[0].situacao, b.etapas[0].por, b.formulario.preenchido_por],
      ["feita", "ges@t.example", "ges@t.example"],
    );
    const lb = await gera("ges@t.example", "t-b");
    await envia(lb, BOAS);
    assert.equal(await um(conferir), antes, "t-b não tem responsável");
    await db.exec("update public.implantacoes set concluida_em=now() where empresa_id='t-b'");
    await recusa(gera("ges@t.example", "t-b"), "já foi concluída");
  },
);
await prova("cliente: a direção lê só as respostas da própria empresa, sem código", async () => {
  const minha = await como("dir.a@t.example", () => um("select public.minha_implantacao('t-a')"));
  assert.deepEqual(Object.keys(minha.formulario).sort(), ["enviado_em", "respostas"]);
  assert.equal(minha.formulario.respostas.razao, "Cliente A Ltda");
  await recusa(
    como("dir.b@t.example", () => db.query("select public.minha_implantacao('t-a')")),
    "Sem permissão",
  );
  assert.equal(await ficha("cs@t.example", "t-b"), undefined, "quem não cuida não lê as respostas");
});
await prova("freio: dez envios do mesmo aparelho em dez minutos", async () => {
  await db.exec(
    "insert into public.implantacao_form_limites(quem) select encode(sha256(convert_to('9.9.9.9'||(select valor from public.captacao_segredo),'UTF8')),'hex') from generate_series(1,10)",
  );
  await db.exec("update public.implantacoes set concluida_em=null where empresa_id='t-b'");
  const l = await gera("ges@t.example", "t-b");
  await db.exec(`select set_config('request.headers','{"cf-connecting-ip":"9.9.9.9"}',false)`);
  await recusa(envia(l, BOAS), "muitos envios");
  await db.exec(`select set_config('request.headers','{"cf-connecting-ip":"8.8.8.8"}',false)`);
  await envia(l, BOAS);
  await db.exec("select set_config('request.headers','',false)");
});
console.log(`\n${n} provas passaram`);
