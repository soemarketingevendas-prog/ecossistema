// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 56, o 57 e o 58. Não usa rede nem o Supabase.
// Uso: numa pasta fora do projeto, `npm i @electric-sql/pglite`; depois, na raiz, `node banco/ensaio-56.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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

const arquivos = readdirSync("banco")
  .filter((f) => /^\d\d-.*\.sql$/.test(f) && !/^(49|52|58)-/.test(f)) // os agendadores só rodam no Supabase; o 58 apaga os logins e roda no fim
  .sort();
const foto = `select 'f '||p.oid::regprocedure||md5(p.prosrc)||coalesce(p.proacl::text,'') x from pg_proc p where p.pronamespace='public'::regnamespace
  union all select 'p '||tablename||policyname||cmd||coalesce(qual,'')||coalesce(with_check,'') from pg_policies where schemaname='public'
  union all select 'c '||table_name||column_name||data_type||is_nullable from information_schema.columns where table_schema='public'
  union all select 'g '||tgrelid::regclass||pg_get_triggerdef(oid) from pg_trigger where not tgisinternal`;
const tirar = async () => (await db.query(foto)).rows.map((r) => r.x);
let antes = [];
let depois;
for (const f of arquivos) {
  if (f.startsWith("56-")) antes = await tirar();
  try {
    await db.exec(readFileSync(`banco/${f}`, "utf8").replaceAll("\r\n", "\n"));
  } catch (e) {
    throw new Error(`${f}: ${e.message}`);
  }
  if (f.startsWith("56-")) depois = new Set(await tirar());
}
assert.deepEqual(
  antes.filter((x) => !depois.has(x)),
  [],
  "o 56 mudou algo que já existia",
);
console.log(
  `ok  ${arquivos.length} arquivos; o 56 não mudou nem tirou nada (${antes.length} itens conferidos)`,
);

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

// Duas empresas clientes, cada uma com a direção e o vendedor dela.
const pessoa = (email, perfil, empresa) =>
  db.exec(`insert into auth.users(id,email,email_confirmed_at) values (gen_random_uuid(),'${email}',now());
    insert into public.acessos(email,perfil,empresa_id) values ('${email}','${perfil}','${empresa}')`);
await db.exec(`insert into public.empresas(id,marca_id,nome,tipo) values ('t-a','soe-sales','Cliente A','cliente'),('t-b','soe-sales','Cliente B','cliente');
  update public.empresa_modulos set ativo=true where empresa_id in ('t-a','t-b') and modulo_id in ('crm','conversas')`);
await pessoa("dir.a@t.example", "admin", "t-a");
await pessoa("ven.a@t.example", "comercial", "t-a");
await pessoa("dir.b@t.example", "admin", "t-b");
const contato = (empresa, nome, fone, dono = null) =>
  um(
    "insert into public.contatos(empresa_id,nome,telefone,origem,responsavel) values ($1,$2,$3,'Indicação',$4) returning id",
    [empresa, nome, fone, dono],
  );
const a1 = await contato("t-a", "Ana", "(62) 98888-0001", "ven.a@t.example");
const b1 = await contato("t-b", "Ana", "(62) 98888-0001");
const canal = await um(
  "insert into public.canais(empresa_id,tipo,nome,situacao) values ('t-a','whatsapp_qr','Zap A','ligado') returning id",
);
const conversa = async (c) =>
  um(
    "insert into public.conversas(empresa_id,canal_id,contato_id) values ('t-a',$1,$2) returning id",
    [canal, c],
  );
const chega = (v, t) =>
  db.query(
    "insert into public.mensagens(conversa_id,direcao,texto,situacao) values ($1,'entrada',$2,'recebida')",
    [v, t],
  );
const dela = "select canal,destino from public.descadastros";

await prova("cota: só quem administra os CRMs define", async () => {
  await como("super@teste.example", () =>
    db.query("select public.salvar_cota('t-a','tokens_ia',100)"),
  );
  await recusa(
    como("dir.a@t.example", () => db.query("select public.salvar_cota('t-a','tokens_ia',999999)")),
    "Sem permissão",
  );
});
await prova("cota: soma até o limite, recusa o que passa e não soma o recusado", async () => {
  const gasta = (q, e = "t-a") =>
    como(null, () => um("select public.consumir_cota($1,'tokens_ia',$2)", [e, q]), "service_role");
  assert.equal(await gasta(101), false);
  assert.equal(await gasta(60), true);
  assert.equal(await gasta(41), false);
  assert.equal(await gasta(40), true);
  assert.equal(await gasta(1), false);
  assert.equal(await gasta(5000, "t-b"), true, "sem cota é sem limite");
  await recusa(gasta(0), "Quantidade inválida");
  await recusa(gasta(-5), "Quantidade inválida");
});
await prova(
  "cota: a direção vê a própria e não vê a do vizinho; ninguém gasta pela tela",
  async () => {
    const minhas = await como("dir.a@t.example", () =>
      linhas("select * from public.cotas_da('t-a')"),
    );
    assert.deepEqual(
      minhas.map((r) => [r.recurso, r.limite, r.usado].map(String)),
      [
        ["mensagens", "null", "0"],
        ["disparos", "null", "0"],
        ["tokens_ia", "100", "100"],
      ],
    );
    await recusa(
      como("dir.a@t.example", () => db.query("select * from public.cotas_da('t-b')")),
      "Sem permissão",
    );
    await recusa(
      como("ven.a@t.example", () => db.query("select * from public.cotas_da('t-a')")),
      "Sem permissão",
    );
    await recusa(
      como("dir.a@t.example", () => db.query("select public.consumir_cota('t-a','tokens_ia',1)")),
      "permission denied",
    );
    await recusa(
      como("dir.a@t.example", () => db.query("select * from public.cotas")),
      "permission denied",
    );
    await recusa(
      como(null, () => db.query("select public.cotas_da('t-a')"), "anon"),
      "permission denied",
    );
  },
);
await prova("cota: limite vazio tira a cota", async () => {
  await como("super@teste.example", () =>
    db.query("select public.salvar_cota('t-a','tokens_ia',null)"),
  );
  assert.equal(
    await como(null, () => um("select public.consumir_cota('t-a','tokens_ia',7)"), "service_role"),
    true,
  );
});

await prova("descadastro: só o pedido inteiro conta", async () => {
  const v = await conversa(a1);
  for (const t of [
    "Vou sair agora, te ligo depois",
    "Quero parar de perder venda",
    "Sairam as fotos?",
  ])
    await chega(v, t);
  assert.equal(await um("select count(*)::int from public.descadastros"), 0);
  await chega(v, " Sair. ");
  await chega(v, "PARAR");
  assert.deepEqual(await linhas(dela), [{ canal: "whatsapp", destino: "5562988880001" }]);
  assert.equal(
    await um("select count(*)::int from public.mensagens where conversa_id=$1", [v]),
    5,
    "a mensagem recebida fica",
  );
});
await prova("descadastro: vale só na empresa em que foi pedido", async () => {
  assert.equal(await um("select public.descadastrado($1,'whatsapp')", [a1]), true);
  assert.equal(await um("select public.descadastrado($1,'whatsapp')", [b1]), false);
  assert.equal((await como("ven.a@t.example", () => linhas(dela))).length, 1);
  assert.equal((await como("dir.b@t.example", () => linhas(dela))).length, 0);
  await recusa(
    como("dir.b@t.example", () => db.query("select public.descadastrar($1,'whatsapp','x')", [a1])),
    "Sem permissão",
  );
  await recusa(
    como("ven.a@t.example", () => db.query("delete from public.descadastros")),
    "permission denied",
  );
});
await prova(
  "descadastro: sobrevive a apagar e cadastrar o contato de novo; só a gestão desfaz",
  async () => {
    await db.query("delete from public.conversas where contato_id=$1", [a1]);
    await db.query("delete from public.contatos where id=$1", [a1]);
    const novo = await contato("t-a", "Ana de novo", "+55 62 8888-0001", "ven.a@t.example");
    assert.equal(await um("select public.descadastrado($1,'whatsapp')", [novo]), true);
    const id = await um("select id from public.descadastros");
    await recusa(
      como("ven.a@t.example", () => db.query("select public.desfazer_descadastro($1)", [id])),
      "Sem permissão",
    );
    await recusa(
      como("dir.b@t.example", () => db.query("select public.desfazer_descadastro($1)", [id])),
      "Sem permissão",
    );
    await como("dir.a@t.example", () => db.query("select public.desfazer_descadastro($1)", [id]));
    assert.equal(await um("select public.descadastrado($1,'whatsapp')", [novo]), false);
  },
);

// Boas-vindas do 48 com um lead de verdade, pelo formulário.
await db.exec(`insert into public.captacao_lgpd(empresa_id,texto,politica,ofertas) values ('t-a','Autorizo o contato sobre este pedido.','https://example.com/p','Quero receber ofertas.');
  insert into public.automacoes(empresa_id,nome,texto,ativa) values ('t-a','Olá','Olá, {nome}!',true);
  insert into public.funis(id,empresa_id,nome) values ('00000000-0000-4000-8000-0000000000f1','t-a','Vendas A') on conflict do nothing;
  insert into public.funil_etapas(funil_id,nome,ordem,tipo) values ('00000000-0000-4000-8000-0000000000f1','Novo',1,'aberta'),
    ('00000000-0000-4000-8000-0000000000f1','Ganho',2,'ganho'),('00000000-0000-4000-8000-0000000000f1','Perdido',3,'perdido');
  insert into public.campanhas(empresa_id,codigo,nome,oferta,funil_id,agradecimento,ativa) values ('t-a','campanhaa','Campanha A','Oferta A','00000000-0000-4000-8000-0000000000f1','Obrigado',true)`);
const versao = await um(
  "select public.versao_lgpd(l) from public.captacao_lgpd l where empresa_id='t-a'",
);
const envia = (nome, telefone, origem = {}) =>
  como(
    null,
    () =>
      db.query("select public.enviar_formulario('campanhaa',$1)", [
        JSON.stringify({ nome, telefone, aceite: true, versao, origem }),
      ]),
    "anon",
  );
const execucao = async (nome) =>
  (
    await linhas("select mensagem_id,motivo from public.automacao_execucoes where contato=$1", [
      nome,
    ])
  )[0];

await prova(
  "boas-vindas: sai para quem não pediu para parar, e não sai para quem pediu",
  async () => {
    await envia("Bia", "(62) 98888-0002");
    assert.ok((await execucao("Bia"))?.mensagem_id, "a automação que já existia continua saindo");
    const c = await contato("t-a", "Caio", "(62) 98888-0003", "ven.a@t.example");
    await como("ven.a@t.example", () =>
      db.query("select public.descadastrar($1,'whatsapp','Pediu por telefone')", [c]),
    );
    await envia("Caio", "(62) 98888-0003");
    assert.deepEqual(await execucao("Caio"), {
      mensagem_id: null,
      motivo: "O contato pediu para não receber mensagens",
    });
    assert.equal(
      await um("select count(*)::int from public.conversas where contato_id=$1", [c]),
      0,
      "não sobra conversa vazia",
    );
    assert.equal(
      await um("select count(*)::int from public.negocios where contato_id=$1", [c]),
      1,
      "o lead entra do mesmo jeito",
    );
  },
);

await prova(
  "origem: UTM por oportunidade, primeiro e último contato, sem vazar para o vizinho",
  async () => {
    await envia("Duda", "(62) 98888-0004", {
      utm_source: "instagram",
      utm_campaign: "verao",
      utm_medium: "cpc",
    });
    await envia("Duda Silva", "(62) 98888-0004", { gclid: "g1" });
    const q =
      "select o.canal,o.utm_source,o.utm_campaign,o.ultimo_canal from public.negocio_origens o join public.negocios g on g.id=o.negocio_id join public.contatos c on c.id=g.contato_id where c.telefone_chave='5562988880004'";
    assert.deepEqual(await como("dir.a@t.example", () => linhas(q)), [
      { canal: "Meta", utm_source: "instagram", utm_campaign: "verao", ultimo_canal: "Google" },
    ]);
    assert.equal((await como("dir.b@t.example", () => linhas(q))).length, 0);
    assert.equal(
      await como("dir.b@t.example", () =>
        um("select count(*)::int from public.negocio_origens where empresa_id='t-a'"),
      ),
      0,
    );
    await recusa(
      como(null, () => db.query("select * from public.negocio_origens"), "anon"),
      "permission denied",
    );
  },
);
await prova("aviso repetido: a mesma mensagem e o mesmo lead entram uma vez só", async () => {
  const v = await conversa(await contato("t-a", "Eva", "(62) 98888-0005"));
  const poe = () =>
    db.query(
      "insert into public.mensagens(conversa_id,direcao,texto,situacao,id_externo) values ($1,'entrada','oi','recebida','W-1')",
      [v],
    );
  await poe();
  await recusa(poe(), "duplicate key");
  await envia("Fred", "(62) 98888-0006");
  await envia("Fred", "(62) 98888-0006");
  assert.equal(await um("select count(*)::int from public.captacao_envios where nome='Fred'"), 1);
});
await prova(
  "agente de IA: responde quem não pediu para sair e se cala com quem pediu",
  async () => {
    await db.exec(
      "insert into public.agentes_ia(empresa_id,nome,saber,ligado) values ('t-a','Lia','Vendemos o produto A de segunda a sexta.',true)",
    );
    const ultima = (v) =>
      um(
        "select id from public.mensagens where conversa_id=$1 and direcao='entrada' order by criado_em desc, id desc limit 1",
        [v],
      );
    const contexto = async (v) => um("select public.agente_contexto($1)", [await ultima(v)]);
    const responde = async (v) =>
      um("select public.agente_responder($1,$2,'Custa 10.')", [v, await ultima(v)]);
    const estado = async (v) =>
      (await linhas("select ia,ia_motivo from public.conversas where id=$1", [v]))[0];
    const daIa = (v) =>
      um("select count(*)::int from public.mensagens where conversa_id=$1 and ia", [v]);
    const passou = { ia: "passou", ia_motivo: "O cliente pediu para não receber mensagens" };

    // Conversa normal, e depois SAIR no meio dela.
    const v1 = await conversa(await contato("t-a", "Gil", "(62) 98888-0007", "ven.a@t.example"));
    await chega(v1, "Quanto custa?");
    assert.ok((await contexto(v1))?.historico);
    assert.ok((await responde(v1))?.enviar);
    await chega(v1, "SAIR");
    assert.equal(await contexto(v1), null);
    assert.deepEqual(await estado(v1), passou);
    assert.equal(await daIa(v1), 1, "nada novo ao cliente");

    // SAIR logo na primeira mensagem.
    const v2 = await conversa(await contato("t-a", "Hugo", "(62) 98888-0008"));
    await chega(v2, "sair");
    assert.equal(await contexto(v2), null);
    assert.deepEqual(await estado(v2), passou);
    assert.equal(await daIa(v2), 0);

    // A equipe registra o pedido enquanto o provedor ainda responde.
    const c3 = await contato("t-a", "Iara", "(62) 98888-0009", "ven.a@t.example");
    const v3 = await conversa(c3);
    await chega(v3, "Oi");
    assert.ok(await contexto(v3));
    await como("ven.a@t.example", () =>
      db.query("select public.descadastrar($1,'whatsapp','Pediu por telefone')", [c3]),
    );
    assert.equal(await responde(v3), null);
    assert.deepEqual(await estado(v3), passou);
    assert.equal(await daIa(v3), 0);
  },
);
await prova("limite do plano (20): usuário e canal além do contratado são recusados", async () => {
  await db.exec(`insert into public.planos(nome,max_usuarios,max_canais) values ('Ensaio',2,1);
    insert into public.licencas(empresa_id,plano_id,mensalidade,setup,primeiro_vencimento) select 't-a',id,0,0,current_date from public.planos where nome='Ensaio'`);
  await recusa(
    db.query(
      "insert into public.acessos(email,perfil,empresa_id) values ('mais@t.example','comercial','t-a')",
    ),
    "O plano permite 2 usuários",
  );
  await recusa(
    db.query(
      "insert into public.canais(empresa_id,tipo,nome) values ('t-a','whatsapp_qr','Outro')",
    ),
    "O plano permite 1 canais",
  );
});
await prova("isolamento: a direção do vizinho não lê nada da empresa A", async () => {
  for (const t of [
    "contatos",
    "negocios",
    "conversas",
    "canais",
    "tarefas",
    "captacao_envios",
    "descadastros",
    "negocio_origens",
    "funis",
    "automacoes",
  ])
    assert.equal(
      await como("dir.b@t.example", () =>
        um(`select count(*)::int from public.${t} where empresa_id='t-a'`),
      ),
      0,
      t,
    );
  assert.equal(
    await como("dir.b@t.example", () =>
      um(
        "select count(*)::int from public.mensagens m where conversa_id in (select id from public.conversas) and texto='oi'",
      ),
    ),
    0,
  );
  assert.ok(
    (await como("dir.a@t.example", () =>
      um("select count(*)::int from public.contatos where empresa_id='t-a'"),
    )) > 0,
  );
});
await prova("equipe no teste (58): cada pessoa no seu lugar e nenhum login antigo", async () => {
  const guarda = () =>
    linhas(`select (select count(*)::int from public.contatos) c, (select count(*)::int from public.negocios) n,
      (select count(*)::int from public.tarefas) t, (select count(*)::int from public.mensagens) m,
      (select string_agg(id||situacao||etapa_id,',' order by id) from public.negocios) e`);
  const antes58 = await guarda();
  await db.exec(readFileSync("banco/58-equipe-no-teste.sql", "utf8").replaceAll("\r\n", "\n"));
  assert.deepEqual(await guarda(), antes58, "nada some e nenhuma venda muda de etapa");

  const grupo = "elevare elevauto soe soe-sales studio-ufo via-direta viagemads";
  const equipe = {
    matias: ["super", null],
    neto: ["gestor_crm", null],
    jennifer: ["gestor_comercial", "soe studio-ufo viagemads"],
    karoline: ["cs", grupo],
    luan: ["financeiro", grupo],
    luiz: ["comercial", "soe-sales viagemads"],
    elisandra: ["comercial", "studio-ufo"],
    caua: ["trafego", "soe studio-ufo"],
    adalberto: ["trafego", "viagemads"],
    vitor: ["trafego", "viagemads"],
    rui: ["personalizado", "soe studio-ufo viagemads"],
    eduardo: ["personalizado", "soe"],
  };
  const logins = await linhas(
    "select split_part(email,'@',1) x from auth.users where email like '%@teste.example' order by 1",
  );
  assert.deepEqual(
    logins.map((l) => l.x),
    [...Object.keys(equipe), "aluno", "instrutor"].sort(),
  );
  for (const [nome, [perfil, empresas]] of Object.entries(equipe)) {
    const vejo = await como(`${nome}@teste.example`, () =>
      linhas("select perfil::text, empresa_id, tipo from public.minhas_empresas()"),
    );
    assert.ok(vejo.length && vejo.every((v) => v.perfil === perfil), nome);
    if (empresas)
      assert.equal(
        vejo
          .map((v) => v.empresa_id)
          .sort()
          .join(" "),
        empresas,
        nome,
      );
  }
  const onde = (nome, t) =>
    como(`${nome}@teste.example`, async () =>
      (await linhas(`select distinct empresa_id e from public.${t} order by 1`)).map((r) => r.e),
    );
  assert.deepEqual(await onde("elisandra", "negocios"), ["studio-ufo"]);
  assert.deepEqual(await onde("luiz", "negocios"), ["soe-sales", "viagemads"]);
  assert.deepEqual(await onde("jennifer", "negocios"), ["soe", "studio-ufo", "viagemads"]);
  for (const nome of ["karoline", "caua", "adalberto", "vitor", "rui", "eduardo"])
    assert.deepEqual(await onde(nome, "negocios"), [], nome);
  for (const nome of ["jennifer", "luiz", "elisandra", "karoline", "caua", "rui"])
    assert.deepEqual(await onde(nome, "repasses"), [], `${nome} no financeiro`);
  assert.ok((await onde("luan", "repasses")).length);
  for (const nome of ["jennifer", "luiz", "luan", "karoline", "rui"])
    await recusa(
      como(`${nome}@teste.example`, () =>
        db.query(
          "insert into public.acessos(email,perfil,empresa_id) values ('x@t.example','comercial','soe')",
        ),
      ),
      "row-level security",
    );
  // Ninguém de fora da equipe continua como dono do que está aberto.
  for (const [t, c] of [
    ["contatos", "responsavel"],
    ["negocios", "responsavel"],
    ["tarefas", "responsavel"],
    ["reunioes", "responsavel"],
    ["conversas", "atendente"],
    ["campanhas", "responsavel"],
    ["campanha_fila", "email"],
    ["partes_da_venda", "sugerido"],
    ["pacotes", "vendido_por"],
    ["setor_membros", "email"],
    ["acessos", "email"],
  ])
    assert.equal(
      await um(
        `select count(*)::int from public.${t} where ${c} like '%@teste.example' and ${c} not in (select email from auth.users)`,
      ),
      0,
      t,
    );
  const niveis = await como("matias@teste.example", () =>
    linhas("select nome from public.ver_como_opcoes()"),
  );
  assert.equal(niveis.filter((x) => x.nome).length, 12);
  assert.equal(
    (await como("neto@teste.example", () => linhas("select * from public.ver_como_opcoes()")))
      .length,
    0,
  );
});
console.log(`\n${n} provas passaram`);
