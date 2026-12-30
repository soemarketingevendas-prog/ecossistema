// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 67 (fluxos de atendimento). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-67.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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

await pessoa("imp@t.example");
await db.exec("insert into public.acessos(email,perfil) values ('imp@t.example','gestor_crm')");
await pessoa("ger@t.example", "gestor_comercial", "soe");
await pessoa("ven@t.example", "comercial", "soe");
await pessoa("servico@t.example");
await db.exec(
  "insert into public.contas_servidor(usuario_id,uso) select id,'whatsapp' from auth.users where email='servico@t.example'",
);
// Só as regras deste ensaio: as fictícias ligadas mudariam o resultado.
await db.exec(
  "update public.automacoes set ativa=false; delete from public.agentes_ia where empresa_id='soe'",
);
const canal = await um(
  "insert into public.canais(empresa_id,tipo,nome,situacao,usa_mensagens) values ('soe','whatsapp_qr','Zap do ensaio','ligado',true) returning id",
);
await db.query("update public.canais set situacao='desligado' where empresa_id='soe' and id<>$1", [
  canal,
]);
const etiqueta = await um(
  "insert into public.etiquetas(empresa_id,nome) values ('soe','Do fluxo') returning id",
);
const [primeira, segunda] = await linhas(
  "select e.id,e.funil_id from public.funil_etapas e where e.funil_id=(select id from public.funis where empresa_id='soe' and ativo order by ordem,nome limit 1) and e.tipo='aberta' and not e.automatica and not e.exige_data order by e.ordem limit 2",
);
const PASSOS = [
  { id: "a", tipo: "mensagem", texto: "Oi, {nome}!", vai: "b" },
  {
    id: "b",
    tipo: "pergunta",
    texto: "Como posso ajudar?",
    opcoes: [
      { texto: "Conhecer os planos", vai: "c" },
      { texto: "Já sou cliente", vai: "e" },
      { texto: "Falar com alguém" },
    ],
  },
  { id: "c", tipo: "ia", vai: "d" },
  { id: "d", tipo: "etapa", etapa: segunda.id },
  { id: "e", tipo: "etiqueta", etiqueta, vai: "f" },
  { id: "f", tipo: "pessoa" },
];
const salva = (quem, passos, nome = "Ensaio", empresa = "soe") =>
  como(quem, () =>
    um("insert into public.fluxos(empresa_id,nome,passos) values ($1,$2,$3) returning id", [
      empresa,
      nome,
      JSON.stringify(passos),
    ]),
  );
let fone = 0;
const contato = async (nome = "Ana Souza") => {
  fone += 1;
  return um(
    "insert into public.contatos(empresa_id,nome,telefone,responsavel) values ('soe',$1,$2,'ven@t.example') returning id",
    [nome, `(62) 97777-10${String(fone).padStart(2, "0")}`],
  );
};
const conversa = async (nome) =>
  um(
    "insert into public.conversas(empresa_id,canal_id,contato_id) values ('soe',$1,$2) returning id",
    [canal, await contato(nome)],
  );
const chega = (v, texto, tipo = "texto") =>
  um(
    "insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao,criado_em) values ($1,'entrada',$3,$2,'recebida',clock_timestamp()) returning id",
    [v, texto, tipo],
  );
const envia = (v) =>
  db.query(
    "update public.mensagens set situacao='enviada' where conversa_id=$1 and situacao='na_fila'",
    [v],
  );
const ditas = async (v) =>
  (
    await linhas(
      "select texto from public.mensagens where conversa_id=$1 and direcao='saida' order by criado_em,id",
      [v],
    )
  ).map((x) => x.texto);
const estado = async (v) =>
  (
    await linhas(
      "select c.ia,c.ia_motivo,c.atendente,(select passo from public.fluxo_conversas s where s.conversa_id=c.id) passo from public.conversas c where id=$1",
      [v],
    )
  )[0];
const servico = (acao, p) =>
  como("servico@t.example", () =>
    um("select public.servidor_agente($1,$2)", [acao, JSON.stringify(p)]),
  );
const nota = (v) =>
  um("select texto from public.mensagens where conversa_id=$1 and direcao='interna'", [v]);

let fluxo;
await prova("quem mexe: implantador sim; gestor comercial, vendedor e anônimo não", async () => {
  fluxo = await salva("imp@t.example", PASSOS);
  for (const quem of ["ger@t.example", "ven@t.example"]) {
    await recusa(salva(quem, PASSOS, "Outro"), "row-level security");
    assert.equal(await como(quem, () => um("select count(*)::int from public.fluxos")), 0);
  }
  await recusa(
    como(null, () => um("select count(*) from public.fluxos"), "anon"),
    "permission denied",
  );
  await recusa(
    como("imp@t.example", () => um("select count(*) from public.fluxo_conversas")),
    "permission denied",
  );
  await recusa(
    como("imp@t.example", () => um("select public.fluxo_andar(gen_random_uuid(),'a')")),
    "permission denied",
  );
});
await prova("desenho errado não salva", async () => {
  const troca = (id, muda) => PASSOS.map((p) => (p.id === id ? { ...p, ...muda } : p));
  const casos = [
    [[], "1 a 30 passos"],
    [{}, "Confira os passos"],
    [[...PASSOS, PASSOS[0]], "Confira os passos"],
    [[{ id: "a", tipo: "outro" }], "Passo desconhecido"],
    [[{ id: "a" }], "Passo desconhecido"],
    [["a"], "Confira os passos"],
    [troca("a", { texto: " " }), "Escreva o texto"],
    [troca("a", { vai: "z" }), "não existe"],
    [troca("b", { opcoes: [{ texto: "Só uma" }] }), "2 a 9"],
    [troca("b", { opcoes: null }), "2 a 9"],
    [troca("b", { opcoes: [{ texto: "Sim" }, { texto: "sim " }] }), "repetidas"],
    [troca("b", { opcoes: [{ texto: "Sim" }, { texto: "Não", vai: "z" }] }), "não existe"],
    [troca("e", { etiqueta: null }), "etiqueta"],
    [troca("d", { etapa: "nada" }), "etapa aberta"],
    [troca("a", { vai: "a" }), "dá voltas"],
    [troca("d", { vai: "c" }), "Depois da IA"],
    [troca("c", { vai: "a" }), "Depois da IA"],
  ];
  for (const [passos, erro] of casos) await recusa(salva("imp@t.example", passos, "Errado"), erro);
  const deFora = await um(
    "insert into public.etiquetas(empresa_id,nome) values ('soe-sales','De fora') returning id",
  );
  await recusa(
    salva("imp@t.example", troca("e", { etiqueta: deFora }), "Errado"),
    "Escolha a etiqueta",
  );
  // Voltar a uma pergunta (menu) pode.
  await salva("imp@t.example", troca("e", { vai: "b" }), "Com volta");
});

let regra;
await prova("automação: texto ou fluxo, nunca os dois; fluxo em uso não se apaga", async () => {
  const cria = (l) =>
    como("imp@t.example", () =>
      um(
        "insert into public.automacoes(empresa_id,tipo,nome,texto,fluxo_id,ativa) values ('soe',$1,$2,$3,$4,false) returning id",
        [l.tipo, l.nome, l.texto ?? null, l.fluxo ?? null],
      ),
    );
  await recusa(
    cria({ tipo: "boas_vindas", nome: "Os dois", texto: "Oi", fluxo }),
    "texto_ou_fluxo",
  );
  await recusa(cria({ tipo: "boas_vindas", nome: "Nenhum" }), "texto_ou_fluxo");
  await recusa(
    cria({ tipo: "primeira_mensagem", nome: "Só texto", texto: "Oi" }),
    "conversa_pede_fluxo",
  );
  regra = await cria({ tipo: "primeira_mensagem", nome: "Chamou", fluxo });
  await recusa(
    como("imp@t.example", () => db.query("delete from public.fluxos where id=$1", [fluxo])),
    "foreign key",
  );
});
await prova(
  "desligada, nada acontece; ligada, o fluxo começa e as mensagens saem na ordem",
  async () => {
    const v0 = await conversa();
    await chega(v0, "Oi");
    assert.deepEqual(await ditas(v0), []);
    await db.query("update public.automacoes set ativa=true where id=$1", [regra]);
    await chega(v0, "Ainda aí?");
    assert.deepEqual(await ditas(v0), [], "conversa que já tinha mensagem não entra no fluxo");
    const v = await conversa();
    const m = await chega(v, "Oi");
    assert.deepEqual(await ditas(v), [
      "Oi, Ana!",
      "Como posso ajudar?\n\n1 - Conhecer os planos\n2 - Já sou cliente\n3 - Falar com alguém",
    ]);
    assert.equal((await estado(v)).passo, "b");
    // O serviço leva as duas, na ordem, e a IA não fala.
    const ids = (
      await linhas(
        "select id from public.mensagens where conversa_id=$1 and direcao='saida' order by criado_em",
        [v],
      )
    ).map((x) => x.id);
    assert.deepEqual(await servico("contexto", { p_mensagem: m }), { enviar: ids });
    await envia(v);
    assert.deepEqual(await servico("contexto", { p_mensagem: m }), { enviar: [] });
  },
);
await prova("etiqueta e pessoa: responde pelo texto, nota com a escolha e tarefa", async () => {
  const v = await conversa();
  await chega(v, "Oi");
  await envia(v);
  await chega(v, " JÁ SOU CLIENTE. ");
  const e = await estado(v);
  assert.equal(e.ia, "passou");
  assert.equal(e.passo, null);
  assert.match(await nota(v), /atendimento automático passou.*Fluxo "Ensaio"[\s\S]*Já sou cliente/);
  assert.equal(
    await um(
      "select count(*)::int from public.contato_etiquetas t join public.conversas c on c.contato_id=t.contato_id where c.id=$1 and t.etiqueta_id=$2",
      [v, etiqueta],
    ),
    1,
  );
  const quantas = (await ditas(v)).length;
  const m = await chega(v, "1");
  assert.equal((await ditas(v)).length, quantas, "depois da passagem o fluxo não volta");
  assert.equal(await servico("contexto", { p_mensagem: m }), null);
});
await prova("não entendeu: pergunta mais uma vez e depois passa para uma pessoa", async () => {
  const v = await conversa();
  await chega(v, "Oi");
  await chega(v, "Tudo bem?");
  assert.equal((await ditas(v)).length, 2, "a pergunta nem saiu: não é resposta errada");
  await envia(v);
  await chega(v, "quero saber");
  assert.match((await ditas(v)).at(-1), /^Não entendi/);
  await envia(v);
  await chega(v, "1", "audio");
  assert.equal((await estado(v)).ia_motivo, "O cliente não escolheu uma opção");
});
await prova("pessoa escreveu ou o cliente pediu para sair: para na hora", async () => {
  const v = await conversa();
  await chega(v, "Oi");
  await envia(v);
  await db.query(
    "insert into public.mensagens(conversa_id,direcao,texto,situacao,autor) values ($1,'saida','Oi, sou eu','na_fila','ven@t.example')",
    [v],
  );
  assert.deepEqual([(await estado(v)).ia, (await estado(v)).passo], ["passou", null]);
  const w = await conversa();
  await chega(w, "Oi");
  await envia(w);
  await chega(w, "SAIR");
  assert.equal((await estado(w)).ia_motivo, "O cliente pediu para não receber mensagens");
  assert.equal((await ditas(w)).length, 2);
});
await prova("IA desligada passa para pessoa; ligada, atende e depois muda a etapa", async () => {
  const v = await conversa();
  await chega(v, "Oi");
  await envia(v);
  await chega(v, "1");
  assert.equal((await estado(v)).ia_motivo, "O agente de IA está desligado");

  await db.exec(
    "insert into public.agentes_ia(empresa_id,nome,saber,ligado) values ('soe','Bia','Empresa do ensaio, só para testes.',true)",
  );
  const abre = async () => {
    const x = await conversa();
    const n = await um(
      "insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,responsavel) select 'soe',contato_id,$2,$3,'Ensaio','ven@t.example' from public.conversas where id=$1 returning id",
      [x, primeira.funil_id, primeira.id],
    );
    const m0 = await chega(x, "Oi");
    assert.equal((await servico("contexto", { p_mensagem: m0 })).enviar.length, 2);
    await envia(x);
    const m = await chega(x, "1");
    assert.equal((await estado(x)).passo, "c");
    const c = await servico("contexto", { p_mensagem: m });
    assert.equal(c.agente, "Bia");
    return { x, n, m };
  };
  const etapaDe = (n) => um("select etapa_id from public.negocios where id=$1", [n]);
  const bom = await abre();
  await servico("responder", {
    p_conversa: bom.x,
    p_ate: bom.m,
    p_texto: "Pronto!",
    p_passar: "terminou",
  });
  assert.equal(await etapaDe(bom.n), segunda.id);
  assert.equal((await estado(bom.x)).passo, null);
  const pediu = await abre();
  await servico("responder", {
    p_conversa: pediu.x,
    p_ate: pediu.m,
    p_texto: "Já chamo.",
    p_passar: "pediu_pessoa",
  });
  assert.equal(await etapaDe(pediu.n), primeira.id, "a IA não terminou: a etapa não muda");
  assert.equal((await estado(pediu.x)).passo, null);
});
await prova("parado há 30 minutos passa para uma pessoa", async () => {
  const v = await conversa();
  await chega(v, "Oi");
  await envia(v);
  await db.query(
    "update public.mensagens set criado_em=criado_em-interval '40 minutes' where conversa_id=$1",
    [v],
  );
  await db.query("update public.conversas set ia_em=ia_em-interval '40 minutes' where id=$1", [v]);
  await servico("pendentes", {});
  assert.equal((await estado(v)).ia_motivo, "O cliente parou de responder");
});
await prova("lead da campanha começa o fluxo, que vale mais que a regra de texto", async () => {
  const campanha = await um(
    "insert into public.campanhas(empresa_id,nome,oferta,agradecimento) values ('soe','Do ensaio','Oferta','Obrigado') returning id",
  );
  await db.query(
    "insert into public.automacoes(empresa_id,nome,texto,ativa,criado_em) values ('soe','Texto velho','Olá',true,now()-interval '1 day')",
  );
  await db.query(
    "insert into public.automacoes(empresa_id,nome,fluxo_id,ativa) values ('soe','Com fluxo',$1,true)",
    [fluxo],
  );
  const lead = async () => {
    const k = await contato("Beto Lima");
    await db.query(
      "insert into public.captacao_envios(empresa_id,campanha_id,campanha,contato_id,gerou_card,nome,telefone,telefone_chave,canal,aceite,politica,responsavel) values ('soe',$1,'Do ensaio',$2,false,'Beto Lima','x','x','Site','Aceitou','x','ven@t.example')",
      [campanha, k],
    );
    return linhas("select id,ia,atendente from public.conversas where contato_id=$1", [k]);
  };
  const [v] = await lead();
  assert.deepEqual([v.ia, v.atendente], ["atendendo", "ven@t.example"]);
  assert.equal((await ditas(v.id))[0], "Oi, Beto!");
  // Limite do plano: a primeira mensagem não sai e a conversa vazia some, como na regra de texto.
  await como("super@teste.example", () =>
    db.query("select public.salvar_cota('soe','mensagens',0)"),
  ).catch(async () => {
    throw new Error("o ensaio precisa zerar a cota da empresa");
  });
  assert.deepEqual(await lead(), []);
  assert.equal(
    await um(
      "select motivo from public.automacao_execucoes where empresa_id='soe' order by criado_em desc, (motivo is null) limit 1",
    ),
    "O limite de mensagens do plano acabou neste mês",
  );
});
console.log(`${n} provas passaram`);
