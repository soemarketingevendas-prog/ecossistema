// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 59 e o 60 (limites de consumo). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-59.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const plano = await um(
  "insert into public.planos(nome,mensalidade,setup,max_mensagens,max_tokens_ia) values ('Ensaio 58',0,0,5,1000) returning id",
);
await db.query(
  "insert into public.licencas(empresa_id,plano_id,mensalidade,setup,primeiro_vencimento) values ('t-a',$1,0,0,current_date)",
  [plano],
);
const canal = await um(
  "insert into public.canais(empresa_id,tipo,nome,situacao) values ('t-a','whatsapp_qr','Zap A','ligado') returning id",
);
let fone = 0;
const conversa = async (nome) => {
  fone += 1;
  const c = await um(
    "insert into public.contatos(empresa_id,nome,telefone,origem,responsavel) values ('t-a',$1,$2,'Indicação','ven.a@t.example') returning id",
    [nome, `(62) 97777-00${String(fone).padStart(2, "0")}`],
  );
  return um(
    "insert into public.conversas(empresa_id,canal_id,contato_id) values ('t-a',$1,$2) returning id",
    [canal, c],
  );
};
const chega = (v, t) =>
  db.query(
    "insert into public.mensagens(conversa_id,direcao,texto,situacao) values ($1,'entrada',$2,'recebida')",
    [v, t],
  );
const sai = async (v, situacao = "enviada") => {
  const id = await um(
    "insert into public.mensagens(conversa_id,direcao,texto,situacao,autor) values ($1,'saida','Oi','na_fila','ven.a@t.example') returning id",
    [v],
  );
  await db.query("update public.mensagens set situacao=$2 where id=$1", [id, situacao]);
  return id;
};
const usado = (r, e = "t-a") => um("select public.usado_no_mes($1,$2)::int", [e, r]);
const limite = (r, e = "t-a") => um("select public.limite_de($1,$2)::int", [e, r]);
const avisos = (email, trecho) =>
  um("select count(*)::int from public.tarefas where responsavel=$1 and titulo like '%'||$2||'%'", [
    email,
    trecho,
  ]);
const ultima = (v) =>
  um(
    "select id from public.mensagens where conversa_id=$1 and direcao='entrada' order by criado_em desc, id desc limit 1",
    [v],
  );
const contexto = async (v) => um("select public.agente_contexto($1)", [await ultima(v)]);
const estado = async (v) =>
  (await linhas("select ia,ia_motivo from public.conversas where id=$1", [v]))[0];
const servico = (acao, p) =>
  como("servico@t.example", () =>
    um("select public.servidor_agente($1,$2)", [acao, JSON.stringify(p)]),
  );
const v0 = await conversa("Ana");

await prova(
  "limite: vem do plano; a cota da empresa vale no lugar; sem plano é sem limite",
  async () => {
    assert.equal(await limite("mensagens"), 5);
    assert.equal(await limite("tokens_ia"), 1000);
    assert.equal(await limite("mensagens", "t-b"), null);
    await como("super@teste.example", () =>
      db.query("select public.salvar_cota('t-a','mensagens',3)"),
    );
    assert.equal(await limite("mensagens"), 3);
    await como("super@teste.example", () =>
      db.query("select public.salvar_cota('t-a','mensagens',null)"),
    );
    assert.equal(await limite("mensagens"), 5);
  },
);
await prova("plano: quem vê valores grava os dois limites; vazio é sem limite", async () => {
  const salva = (m, t) =>
    como("super@teste.example", () =>
      db.query("select public.salvar_plano($1)", [
        JSON.stringify({
          id: plano,
          nome: "Ensaio 58",
          mensalidade: 0,
          setup: 0,
          max_usuarios: null,
          max_canais: null,
          max_mensagens: m,
          max_tokens_ia: t,
          modulos: ["crm"],
          ativo: true,
        }),
      ]),
    );
  await salva(null, null);
  assert.equal(await limite("mensagens"), null);
  await salva(5, 1000);
  assert.equal(await limite("mensagens"), 5);
  await recusa(
    como("dir.a@t.example", () =>
      db.query("select public.salvar_plano($1)", [
        JSON.stringify({ id: plano, nome: "X", modulos: [] }),
      ]),
    ),
    "Sem permissão",
  );
});
await prova("contagem: uma vez por mensagem que sai pelo sistema", async () => {
  const id = await sai(v0);
  assert.equal(await usado("mensagens"), 1);
  await db.query("update public.mensagens set situacao='entregue' where id=$1", [id]);
  await db.query("update public.mensagens set situacao='lida' where id=$1", [id]);
  assert.equal(await usado("mensagens"), 1, "entregue e lida não contam de novo");
  await chega(v0, "Oi");
  await db.query(
    "insert into public.mensagens(conversa_id,direcao,texto,situacao) values ($1,'saida','Do aparelho','enviada')",
    [v0],
  );
  await sai(v0, "falhou");
  assert.equal(
    await usado("mensagens"),
    1,
    "recebida, enviada pelo aparelho e a que falhou não contam",
  );
  assert.equal(await usado("mensagens", "t-b"), 0);
});
await prova(
  "IA: a porta soma o uso do provedor; ao acabar, a IA sai e a conversa vai para uma pessoa",
  async () => {
    await db.exec(
      "insert into public.agentes_ia(empresa_id,nome,saber,ligado) values ('t-a','Lia','Vendemos o produto A.',true)",
    );
    const v1 = await conversa("Bia");
    await chega(v1, "Quanto custa?");
    assert.ok((await servico("contexto", { p_mensagem: await ultima(v1) }))?.historico);
    assert.ok(
      (
        await servico("responder", {
          p_conversa: v1,
          p_ate: await ultima(v1),
          p_texto: "Custa 10.",
          p_tokens: 800,
        })
      )?.enviar,
    );
    assert.equal(await usado("tokens_ia"), 800);
    assert.equal(await avisos("dir.a@t.example", "80% do limite de uso de IA"), 1);
    assert.equal(await avisos("ges@t.example", "80% do limite de uso de IA"), 1);
    // Resposta que chegou tarde não vira mensagem, mas o uso conta.
    assert.equal(
      await servico("responder", {
        p_conversa: v1,
        p_ate: await ultima(v0),
        p_texto: "x",
        p_tokens: 300,
      }),
      null,
    );
    assert.equal(await usado("tokens_ia"), 1100);
    assert.equal(await avisos("dir.a@t.example", "chegou ao limite de uso de IA"), 1);
    await servico("responder", {
      p_conversa: v1,
      p_ate: await ultima(v1),
      p_texto: "x",
      p_tokens: "abc",
    });
    assert.equal(await usado("tokens_ia"), 1100, "uso que não é número é ignorado");
    // Quem já falava com a IA recebe a despedida; quem ainda não falava não recebe nada.
    await chega(v1, "E o prazo?");
    assert.ok((await contexto(v1))?.enviar);
    assert.deepEqual(await estado(v1), { ia: "passou", ia_motivo: "Limite do plano" });
    const v2 = await conversa("Caio");
    await chega(v2, "Olá");
    assert.equal(await contexto(v2), null);
    assert.deepEqual(await estado(v2), { ia: "passou", ia_motivo: "Limite do plano" });
    assert.equal(
      await um("select count(*)::int from public.mensagens where conversa_id=$1 and ia", [v2]),
      0,
    );
    // Limite maior: a IA volta para conversa nova.
    await como("super@teste.example", () =>
      db.query("select public.salvar_cota('t-a','tokens_ia',50000)"),
    );
    const v3 = await conversa("Davi");
    await chega(v3, "Olá");
    assert.ok((await contexto(v3))?.historico);
  },
);
await prova(
  "avisos: aos 80% e ao acabar, uma vez cada; pessoa continua enviando além do limite",
  async () => {
    await sai(v0);
    await sai(v0);
    assert.equal(await avisos("dir.a@t.example", "80% do limite de mensagens"), 0);
    await sai(v0);
    assert.equal(await avisos("dir.a@t.example", "80% do limite de mensagens"), 1);
    assert.equal(await avisos("ges@t.example", "80% do limite de mensagens"), 1);
    assert.equal(
      await avisos("crm@t.example", "80% do limite de mensagens"),
      1,
      "o cargo geral de gestor dos CRMs também recebe",
    );
    await sai(v0);
    await sai(v0);
    await sai(v0);
    assert.equal(await usado("mensagens"), 7);
    assert.equal(await avisos("dir.a@t.example", "80% do limite de mensagens"), 1);
    assert.equal(await avisos("dir.a@t.example", "chegou ao limite de mensagens"), 1);
    assert.equal(await avisos("ges@t.example", "chegou ao limite de mensagens"), 1);
    assert.equal(await avisos("ven.a@t.example", "limite"), 0);
    assert.equal(await avisos("dir.b@t.example", "limite"), 0);
    assert.equal(
      await avisos("super@teste.example", "limite"),
      0,
      "com alguém para avisar, a administração geral não recebe",
    );
  },
);
await prova(
  "automação: sem limite a boas-vindas não sai e o motivo fica anotado; a IA também para",
  async () => {
    await db.exec(`insert into public.captacao_lgpd(empresa_id,texto,politica,ofertas) values ('t-a','Autorizo o contato sobre este pedido.','https://example.com/p','Quero receber ofertas.');
    insert into public.automacoes(empresa_id,nome,texto,ativa) values ('t-a','Olá','Olá, {nome}!',true);
    insert into public.funis(id,empresa_id,nome) values ('00000000-0000-4000-8000-0000000000f1','t-a','Vendas A');
    insert into public.funil_etapas(funil_id,nome,ordem,tipo) values ('00000000-0000-4000-8000-0000000000f1','Novo',1,'aberta'),('00000000-0000-4000-8000-0000000000f1','Ganho',2,'ganho'),('00000000-0000-4000-8000-0000000000f1','Perdido',3,'perdido');
    insert into public.campanhas(empresa_id,codigo,nome,oferta,funil_id,agradecimento,ativa) values ('t-a','campanhaa','Campanha A','Oferta A','00000000-0000-4000-8000-0000000000f1','Obrigado',true)`);
    const versao = await um(
      "select public.versao_lgpd(l) from public.captacao_lgpd l where empresa_id='t-a'",
    );
    const envia = (nome, telefone) =>
      como(
        null,
        () =>
          db.query("select public.enviar_formulario('campanhaa',$1)", [
            JSON.stringify({ nome, telefone, aceite: true, versao, origem: {} }),
          ]),
        "anon",
      );
    const execucao = async (nome) =>
      (
        await linhas("select mensagem_id,motivo from public.automacao_execucoes where contato=$1", [
          nome,
        ])
      )[0];
    await envia("Eva", "(62) 96666-0001");
    assert.deepEqual(await execucao("Eva"), {
      mensagem_id: null,
      motivo: "O limite de mensagens do plano acabou neste mês",
    });
    assert.equal(
      await um("select count(*)::int from public.contatos where nome='Eva'"),
      1,
      "o lead entra do mesmo jeito",
    );
    assert.equal(
      await um(
        "select count(*)::int from public.mensagens m join public.conversas c on c.id=m.conversa_id join public.contatos k on k.id=c.contato_id where k.nome='Eva'",
      ),
      0,
    );
    const v4 = await conversa("Fabi");
    await chega(v4, "Olá");
    assert.equal(await contexto(v4), null);
    assert.deepEqual(await estado(v4), { ia: "passou", ia_motivo: "Limite do plano" });
    // Mês novo: tudo volta sozinho.
    await db.exec(
      "update public.consumos set mes=(mes - interval '1 month')::date where empresa_id='t-a'",
    );
    assert.equal(await usado("mensagens"), 0);
    await envia("Gabi", "(62) 96666-0002");
    assert.ok((await execucao("Gabi")).mensagem_id);
  },
);
await prova(
  "quem vê: gestão dos CRMs vê todos, a direção só o próprio, ninguém soma pela tela",
  async () => {
    const painel = await como("ges@t.example", () => um("select public.consumo_dos_crms()"));
    assert.deepEqual(painel["t-a"].mensagens, { usado: 0, limite: 5, cota: null });
    assert.deepEqual(painel["t-a"].tokens_ia, { usado: 0, limite: 50000, cota: 50000 });
    assert.deepEqual(painel["t-b"].mensagens, { usado: 0, limite: null, cota: null });
    await recusa(
      como("dir.a@t.example", () => db.query("select public.consumo_dos_crms()")),
      "Sem permissão",
    );
    await recusa(
      como(null, () => db.query("select public.consumo_dos_crms()"), "anon"),
      "permission denied",
    );
    const minhas = await como("dir.a@t.example", () =>
      linhas("select * from public.cotas_da('t-a')"),
    );
    assert.deepEqual(
      minhas.map((r) => [r.recurso, r.limite, r.usado].map(String)),
      [
        ["mensagens", "5", "0"],
        ["disparos", "null", "0"],
        ["tokens_ia", "50000", "0"],
      ],
    );
    await recusa(
      como("dir.b@t.example", () => db.query("select * from public.cotas_da('t-a')")),
      "Sem permissão",
    );
    for (const f of [
      "somar_consumo('t-a','mensagens',1)",
      "limite_de('t-a','mensagens')",
      "limite_acabou('t-a','mensagens')",
      "usado_no_mes('t-a','mensagens')",
    ])
      await recusa(
        como("dir.a@t.example", () => db.query(`select public.${f}`)),
        "permission denied",
      );
    await recusa(
      como("dir.a@t.example", () => db.query("select public.servidor_agente('responder','{}')")),
      "Sem permissão",
    );
  },
);
await prova(
  "avisos (60): sem direção e sem gestor dos CRMs, vai para a administração geral",
  async () => {
    await db.exec(
      "update public.acessos set ativo=false where perfil in ('admin','gestor_crm'); insert into public.cotas(empresa_id,recurso,limite) values ('t-b','tokens_ia',10); select public.somar_consumo('t-b','tokens_ia',10)",
    );
    assert.equal(await avisos("super@teste.example", "Cliente B chegou ao limite de uso de IA"), 1);
    assert.equal(await avisos("dir.b@t.example", "limite"), 0);
  },
);
console.log(`\n${n} provas passaram`);
