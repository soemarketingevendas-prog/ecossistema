// Monta um banco descartável na memória, roda os arquivos de banco/ e prova o 63 (avisos da implantação). Não usa rede nem o Supabase.
// Uso: o mesmo do ensaio-56: `node banco/ensaio-63.mjs <pasta>/node_modules/@electric-sql/pglite/dist`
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
const marca = (email, n, situacao = "feita", empresa = "t-a") =>
  como(email, () => db.query("select public.marcar_etapa($1,$2,$3,null)", [empresa, n, situacao]));
const salva = (email, p, empresa = "t-a") =>
  como(email, () =>
    db.query("select public.salvar_implantacao($1,$2)", [empresa, JSON.stringify(p)]),
  );
const tarefas = (trecho, empresa = "Cliente A") =>
  linhas(
    "select responsavel, titulo, round(extract(epoch from vence_em-criado_em)/86400)::int dias from public.tarefas where titulo like $1 and empresa_id=$2 and feita_em is null order by responsavel",
    [`%${trecho}%${empresa}`, gestora],
  );
const quem = async (trecho, empresa) => (await tarefas(trecho, empresa)).map((t) => t.responsavel);
const passada = () => db.exec("select public.implantacoes_conferir()");
const historico = async (email = "ges@t.example") =>
  (await ficha(email)).historico.map((h) => h.texto);
const GESTORES = [...(await um("select public.implantacao_gestores()"))].sort();
assert.ok(
  GESTORES.includes("crm@t.example") &&
    GESTORES.includes("ges@t.example") &&
    !GESTORES.includes("cs@t.example"),
);

await prova(
  "cliente novo sem responsável: a tarefa sobe para quem administra, uma vez só",
  async () => {
    await passada();
    assert.deepEqual(await quem("Escolher os responsáveis"), GESTORES);
    assert.deepEqual(await quem("Escolher os responsáveis", "Cliente B"), GESTORES);
    assert.equal((await tarefas("Escolher os responsáveis"))[0].dias, 1);
    await passada();
    assert.equal((await tarefas("Escolher os responsáveis")).length, GESTORES.length, "não repete");
    assert.ok(
      (await historico()).some((t) =>
        t.startsWith("Aviso para crm@t.example: Escolher os responsáveis"),
      ),
    );
  },
);
await prova("responsável escolhido: a pessoa é avisada e o histórico guarda", async () => {
  await salva("ges@t.example", { responsavel: "crm@t.example", responsavel_cs: "cs@t.example" });
  assert.deepEqual(await quem("Você cuida da implantação de"), ["crm@t.example"]);
  assert.deepEqual(await quem("Você cuida do acompanhamento de"), ["cs@t.example"]);
  const h = await ficha("ges@t.example");
  assert.ok(
    h.historico.some(
      (x) =>
        x.texto === "Responsável pela implantação: crm@t.example" && x.autor === "ges@t.example",
    ),
  );
  await salva("ges@t.example", { responsavel: "crm@t.example" });
  assert.equal(
    (await tarefas("Você cuida da implantação de")).length,
    1,
    "salvar igual não avisa de novo",
  );
});
await prova(
  "grupo seguinte abre: avisa na hora, também quando o sistema é que confere",
  async () => {
    await marca("crm@t.example", 1);
    await marca("crm@t.example", 2, "nao_se_aplica");
    assert.deepEqual(await quem("Grupo Operação aberto"), []);
    await marca("crm@t.example", 4);
    assert.deepEqual(await quem("Grupo Operação aberto"), ["crm@t.example"]);
    assert.equal((await tarefas("Grupo Operação aberto"))[0].dias, 2);
    for (const n of [5, 6, 7]) await marca("crm@t.example", n, n === 5 ? "nao_se_aplica" : "feita");
    await marca("crm@t.example", 8);
    assert.deepEqual(await quem("Grupo Atendimento aberto"), ["crm@t.example"]);
    for (const n of [10, 11, 12])
      await marca("crm@t.example", n, n === 10 ? "feita" : "nao_se_aplica");
    assert.deepEqual(await quem("Agendar o treinamento"), []);
    // A etapa 9 é do sistema: o WhatsApp conecta e a passada do agendador percebe.
    await db.exec(
      "insert into public.canais(empresa_id,tipo,nome,situacao) values ('t-a','whatsapp_qr','Zap A','ligado')",
    );
    await passada();
    assert.deepEqual(
      await quem("Agendar o treinamento"),
      ["crm@t.example"],
      "no último grupo o aviso é o do treinamento",
    );
    assert.deepEqual(await quem("Grupo Integrações"), []);
    const h = await historico();
    assert.ok(
      h.includes("Etapa 9 conferida pelo sistema") &&
        h.includes("Etapa 4 feita") &&
        h.includes('Etapa 2 marcada "não se aplica"'),
    );
    await marca("crm@t.example", 4, "pendente");
    await marca("crm@t.example", 4);
    assert.equal(
      (await tarefas("Grupo Operação aberto")).length,
      1,
      "reabrir e refazer não avisa de novo",
    );
    assert.ok((await historico()).includes("Etapa 4 reaberta"));
  },
);
await prova(
  "treinamento: agenda na agenda da equipe, remarca, e a reunião realizada marca a etapa 15",
  async () => {
    const agenda = (email, inicio, minutos = 60, com = "cs@t.example", empresa = "t-a") =>
      como(email, () =>
        um("select public.agendar_treinamento($1,$2,$3,$4)", [empresa, inicio, minutos, com]),
      );
    const dia = (d) => new Date(Date.now() + d * 86400000).toISOString();
    await recusa(agenda("dir.a@t.example", dia(2)), "Sem permissão");
    await recusa(agenda("cs@t.example", dia(2), 60, "cs@t.example", "t-b"), "Sem permissão");
    await recusa(agenda("crm@t.example", dia(-1)), "ainda não passaram");
    await recusa(agenda("crm@t.example", dia(2), 5), "duração");
    await recusa(agenda("crm@t.example", dia(2), 60, "ven.a@t.example"), "equipe do grupo");
    const r = await agenda("crm@t.example", dia(2));
    assert.equal(
      await agenda("cs@t.example", dia(3), 90),
      r,
      "agendar de novo remarca a mesma reunião",
    );
    assert.deepEqual(
      await linhas(
        "select empresa_id, titulo, responsavel, round(extract(epoch from fim-inicio)/60)::int minutos from public.reunioes where implantacao_id='t-a'",
      ),
      [
        {
          empresa_id: gestora,
          titulo: "Treinamento: Cliente A",
          responsavel: "cs@t.example",
          minutos: 90,
        },
      ],
    );
    const t = (await ficha("crm@t.example")).treinamento;
    assert.deepEqual([t.responsavel, t.realizada_em], ["cs@t.example", null]);
    // Ninguém liga uma reunião qualquer a uma implantação pela porta dos fundos.
    await recusa(
      como("ges@t.example", () =>
        db.query(
          "insert into public.reunioes(empresa_id,titulo,inicio,fim,responsavel,implantacao_id) values ($1,'Falsa',now(),now()+interval '1 hour','ges@t.example','t-b')",
          [gestora],
        ),
      ),
      "Sem permissão",
    );
    await recusa(
      como("ges@t.example", () =>
        db.query("update public.reunioes set implantacao_id='t-b' where id=$1", [r]),
      ),
      "Sem permissão",
    );
    assert.equal((await ficha("crm@t.example")).etapas[14].situacao, "pendente");
    await como("ges@t.example", () =>
      db.query("update public.reunioes set realizada_em=now() where id=$1", [r]),
    );
    const f = await ficha("crm@t.example");
    assert.deepEqual(
      [f.etapas[14].situacao, f.etapas[14].nota],
      ["feita", "Treinamento realizado"],
    );
    assert.ok(f.treinamento.realizada_em);
    assert.ok(f.historico.some((h) => h.texto.startsWith("Treinamento agendado para ")));
  },
);
await prova("só falta a entrega: o CS é avisado; entregue, os avisos param", async () => {
  await marca("crm@t.example", 13, "nao_se_aplica");
  assert.deepEqual(await quem("Confirmar o uso com o cliente"), []);
  await marca("crm@t.example", 14);
  assert.deepEqual(await quem("Confirmar o uso com o cliente"), ["cs@t.example"]);
  await marca("cs@t.example", 16);
  assert.ok((await historico()).includes("Implantação concluída"));
  const antes = await um("select count(*)::int from public.tarefas");
  await db.exec(
    "update public.implantacoes set avancou_em=now()-interval '30 days' where empresa_id='t-a'",
  );
  await passada();
  assert.equal(
    await um("select count(*)::int from public.tarefas"),
    antes,
    "implantação concluída não gera aviso",
  );
});
await prova(
  "lembretes de 7 dias: sem avanço para o responsável, parada para quem administra, e só voltam depois de 7 dias",
  async () => {
    await salva("ges@t.example", { responsavel: "cs@t.example" }, "t-b");
    await db.exec(
      "update public.implantacoes set avancou_em=now()-interval '8 days' where empresa_id='t-b'",
    );
    await passada();
    assert.deepEqual(await quem("sem avanço há mais de 7 dias", "Cliente B"), ["cs@t.example"]);
    await db.exec(
      "update public.tarefas set feita_em=now() where titulo like 'Implantação sem avanço%'",
    );
    await passada();
    assert.deepEqual(
      await quem("sem avanço há mais de 7 dias", "Cliente B"),
      [],
      "ainda não passaram 7 dias do último lembrete",
    );
    await db.exec(
      "update public.implantacao_avisos set em=now()-interval '8 days' where empresa_id='t-b' and chave='sem-avanco'",
    );
    await passada();
    assert.deepEqual(
      await quem("sem avanço há mais de 7 dias", "Cliente B"),
      ["cs@t.example"],
      "voltou depois de 7 dias",
    );
    await db.exec(
      "update public.implantacao_avisos set em=now()-interval '8 days' where empresa_id='t-b' and chave='sem-avanco'",
    );
    await passada();
    assert.equal(
      (await tarefas("sem avanço há mais de 7 dias", "Cliente B")).length,
      1,
      "não empilha com a tarefa aberta",
    );
    // Parada troca de lembrete: quem acompanha é quem administra.
    await salva("cs@t.example", { parada_motivo: "Cliente viajou" }, "t-b");
    await db.exec(
      "update public.tarefas set feita_em=now() where titulo like 'Implantação sem avanço%'; update public.implantacao_avisos set em=now()-interval '8 days' where empresa_id='t-b'",
    );
    await passada();
    assert.deepEqual(await quem("parada há mais de 7 dias", "Cliente B"), [], "parou agora");
    assert.deepEqual(
      await quem("sem avanço há mais de 7 dias", "Cliente B"),
      [],
      "parada não cobra avanço",
    );
    assert.ok((await ficha("ges@t.example", "t-b")).parada_em);
    await db.exec(
      "update public.implantacoes set parada_em=now()-interval '8 days' where empresa_id='t-b'",
    );
    await passada();
    assert.deepEqual(await quem("parada há mais de 7 dias", "Cliente B"), GESTORES);
    await salva("cs@t.example", { parada_motivo: null }, "t-b");
    const b = await ficha("ges@t.example", "t-b");
    assert.equal(b.parada_em, null);
    assert.deepEqual(
      b.historico.filter((h) => h.tipo === "parada").map((h) => h.texto),
      ["Implantação retomada", "Marcada como parada: Cliente viajou"],
    );
  },
);
await prova(
  "link do formulário perto de vencer avisa o responsável; o envio entra no histórico",
  async () => {
    const link = await como("cs@t.example", () =>
      um("select public.gerar_link_implantacao('t-b')"),
    );
    await passada();
    assert.deepEqual(await quem("link do formulário vence em breve", "Cliente B"), []);
    await db.exec(
      "update public.implantacao_formularios set vence_em=now()+interval '1 day' where empresa_id='t-b'",
    );
    await passada();
    await passada();
    assert.deepEqual(await quem("link do formulário vence em breve", "Cliente B"), [
      "cs@t.example",
    ]);
    await como(
      null,
      () =>
        db.query("select public.enviar_formulario_implantacao($1,$2)", [
          link,
          JSON.stringify({
            razao: "Cliente B Ltda",
            cnpj: "11.222.333/0001-81",
            cidade: "Goiânia",
            uf: "GO",
            admin_nome: "Bia",
            admin_whatsapp: "62999990002",
            admin_email: "bia@b.example",
            whatsapp_crm: "6233330002",
            horario: "Seg a sex",
            contatos_antigos: false,
            anuncia: ["nao"],
            aceite: true,
          }),
        ]),
      "anon",
    );
    const h = (await ficha("cs@t.example", "t-b")).historico;
    assert.ok(
      h.some((x) => x.texto === "Formulário enviado pelo cliente" && x.autor === "cliente"),
    );
    assert.ok(h.some((x) => x.texto === "Link do formulário gerado" && x.autor === "cs@t.example"));
    assert.ok(h.some((x) => x.texto.startsWith("Etapa 1 feita")));
  },
);
await prova("histórico e avisos: só quem cuida lê; a direção do cliente não recebe", async () => {
  const minha = await como("dir.a@t.example", () => um("select public.minha_implantacao('t-a')"));
  assert.deepEqual(Object.keys(minha).sort(), ["concluida_em", "etapas", "formulario"]);
  for (const t of ["implantacao_historico", "implantacao_avisos"])
    await recusa(
      como("ges@t.example", () => db.query(`select * from public.${t}`)),
      "permission denied",
    );
  for (const f of [
    "implantacoes_conferir()",
    "implantacao_confere('t-a')",
    "implantacao_avisa('t-a','x',null,'Golpe',interval '1 day')",
    "implantacao_gestores()",
  ])
    await recusa(
      como("ges@t.example", () => db.query(`select public.${f}`)),
      "permission denied",
    );
  assert.equal(
    await um(
      "select count(*)::int from public.tarefas where responsavel like 'dir.%' or responsavel like 'ven.%'",
    ),
    0,
  );
});
console.log(`\n${n} provas passaram`);
