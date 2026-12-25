import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { test } from "vitest";
import { promisify } from "node:util";
import { caminhoDeEnvio, type ClienteBanco, criarArmazemBanco } from "../armazem-banco.ts";
import type { MensagemRecebida } from "../servico.ts";

// Roda só com um banco de TESTE que já tenha o banco versão 3.2 e o complemento da conta técnica:
// BANCO_TESTE=postgres://... bunx vitest run src/integracoes/whatsapp. Nunca apontar para o banco de verdade.
const URL_BANCO = process.env["BANCO_TESTE"];
const executar = promisify(execFile);
const aspas = (v: unknown): string =>
  v === null || v === undefined
    ? "null"
    : Array.isArray(v)
      ? `array[${v.map(aspas).join(",")}]::text[]`
      : typeof v === "boolean"
        ? String(v)
        : `'${String(v).replaceAll("'", "''")}'`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function sql(texto: string, papel = "service_role"): Promise<any[]> {
  const { stdout } = await executar("psql", [
    URL_BANCO!,
    "-X",
    "-q",
    "-A",
    "-t",
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    `set role ${papel}`,
    "-c",
    texto,
  ]);
  const saida = stdout.trim();
  return saida ? JSON.parse(saida) : [];
}
const ler = (consulta: string) => sql(`select coalesce(json_agg(x),'[]') from (${consulta}) x`);

/** Final do id da conta técnica nos usuários de teste. */
const SERVIDOR = 9;
const enviados: string[] = [];
const banco: ClienteBanco = {
  async rpc(funcao, { p_acao, p }) {
    try {
      const consulta = `select coalesce(public.${funcao}(${aspas(p_acao)}, ${aspas(JSON.stringify(p))}::jsonb), 'null'::jsonb)`;
      return { data: await comoPessoa(SERVIDOR, consulta), error: null };
    } catch (e) {
      return { data: null, error: { message: String((e as { stderr?: string }).stderr) } };
    }
  },
  storage: {
    from: () => ({
      upload: async (caminho) => {
        enviados.push(caminho);
        return { data: null, error: null };
      },
      createSignedUrl: async (caminho) => ({
        data: { signedUrl: `https://arq.test/${caminho}` },
        error: null,
      }),
      createSignedUploadUrl: async () => ({ data: { token: "t" }, error: null }),
    }),
  },
};
const armazem = criarArmazemBanco(
  banco,
  "uazapi",
  (async () => new Response("abc")) as unknown as typeof fetch,
);

let contador = 0;
const msg = (extra: Partial<MensagemRecebida> = {}): MensagemRecebida => ({
  tipo: "mensagem",
  direcao: "entrada",
  idExterno: `W${++contador}`,
  conversaExterna: "556290000001@s.whatsapp.net",
  telefone: "556290000001",
  nome: "Aluna Teste",
  conteudo: "texto",
  texto: "Oi, d'água",
  temArquivo: false,
  enviadaEm: new Date().toISOString(),
  ...extra,
});

const passo = (_nome: string, conferir: () => Promise<void>) => conferir();

test.skipIf(!URL_BANCO)("caminho completo no banco", { timeout: 120_000 }, async () => {
  await sql(
    "truncate public.canais, public.contatos, public.conversas, public.mensagens, public.integracoes, public.integracao_chaves cascade",
    "postgres",
  );
  await sql(
    "update public.empresa_modulos set ativo=true where empresa_id='via-direta' and modulo_id='conversas'",
    "postgres",
  );
  await sql(
    `insert into auth.users values ('00000000-0000-0000-0000-000000000009','servidor@eco.test',now()) on conflict do nothing`,
    "postgres",
  );
  await sql(
    `insert into public.contas_servidor(usuario_id,uso) values ('00000000-0000-0000-0000-000000000009','whatsapp') on conflict (usuario_id) do update set ativa=true`,
    "postgres",
  );
  const [{ id: canal }] = await sql(
    "with c as (insert into public.canais(empresa_id,tipo,nome) values ('via-direta','whatsapp_qr','Comercial') returning id) select json_agg(c) from c",
  );
  const conversas = () => ler("select * from public.conversas order by criado_em");
  const mensagem = async (id: string) =>
    (await ler(`select * from public.mensagens where id='${id}'`))[0];
  const naFila = async (extra = "") =>
    (
      await sql(
        `with m as (insert into public.mensagens(conversa_id,direcao,texto${extra && ",tipo,arquivo"}) select id,'saida','Olá'${extra} from public.conversas where situacao<>'encerrada' order by criado_em desc limit 1 returning id) select json_agg(m) from m`,
      )
    )[0].id as string;

  await passo("chaves: guarda, troca e lê", async () => {
    assert.equal(await armazem.lerChaves(canal), null);
    await armazem.guardarChaves(canal, { token: "a", idExterno: "r1" });
    await armazem.guardarChaves(canal, { token: "b", idExterno: "r1", segredoAviso: "s" });
    assert.deepEqual(await armazem.lerChaves(canal), {
      token: "b",
      idExterno: "r1",
      segredoAviso: "s",
    });
    assert.equal((await ler("select * from public.integracoes")).length, 1);
  });

  await passo("conexão aparece no canal", async () => {
    await armazem.guardarConexao(canal, { situacao: "ligado", numero: "5562911111111" });
    const [c] = await ler("select * from public.canais");
    assert.deepEqual([c.situacao, c.numero], ["ligado", "5562911111111"]);
  });

  await passo(
    "mensagem usa o contato que já existe, com ou sem o nono dígito, e não repete",
    async () => {
      await sql(
        "insert into public.contatos(empresa_id,nome,telefone) values ('via-direta','Já cadastrada','(62) 99000-0001')",
      );
      const m = msg();
      const primeira = await armazem.receberMensagem(canal, m);
      const repetida = await armazem.receberMensagem(canal, m);
      assert.deepEqual(
        [primeira.nova, repetida.nova, primeira.id === repetida.id],
        [true, false, true],
      );
      assert.equal((await ler("select * from public.contatos")).length, 1);
      assert.equal((await conversas())[0].nao_lidas, 1);
    },
  );

  await passo("oito avisos ao mesmo tempo criam um contato e uma conversa", async () => {
    const novo = { conversaExterna: "7@lid", telefone: "5562988887777", nome: "Outro" };
    await Promise.all(Array.from({ length: 8 }, () => armazem.receberMensagem(canal, msg(novo))));
    assert.equal((await ler("select * from public.contatos")).length, 2);
    const lista = await ler("select * from public.conversas where id_externo='7@lid'");
    assert.deepEqual([lista.length, lista[0].nao_lidas], [1, 8]);
  });

  await passo(
    "contato sem telefone é reconhecido pela conversa; aviso repetido após encerrar não reabre",
    async () => {
      const oculto = { conversaExterna: "8@lid", telefone: undefined, nome: undefined };
      const antiga = msg(oculto);
      await armazem.receberMensagem(canal, antiga);
      await sql("update public.conversas set situacao='encerrada' where id_externo='8@lid'");
      assert.equal((await armazem.receberMensagem(canal, antiga)).nova, false);
      assert.equal(
        (await ler("select * from public.conversas where id_externo='8@lid'")).length,
        1,
      );
      await armazem.receberMensagem(canal, msg(oculto));
      const lista = await ler("select * from public.conversas where id_externo='8@lid'");
      assert.deepEqual([lista.length, new Set(lista.map((c) => c.contato_id)).size], [2, 1]);
    },
  );

  await passo("envio: só uma reserva vence e a situação só anda para a frente", async () => {
    const id = await naFila();
    const reservas = await Promise.all(Array.from({ length: 6 }, () => armazem.reservarEnvio(id)));
    const boas = reservas.filter(Boolean);
    assert.equal(boas.length, 1);
    assert.equal(boas[0]!.mensagem.destino, "8@lid");
    await armazem.concluirEnvio(id, { idExterno: "S1", situacao: "na_fila" });
    assert.equal(await armazem.mudarSituacao(canal, { idsExternos: ["S1"], situacao: "lida" }), 1);
    await armazem.mudarSituacao(canal, { idsExternos: ["S1"], situacao: "entregue" });
    await armazem.mudarSituacao(canal, { idsExternos: ["S1"], situacao: "falhou", erro: "x" });
    assert.equal((await mensagem(id)).situacao, "lida");
    assert.equal(
      await armazem.mudarSituacao(canal, { idsExternos: ["nada"], situacao: "lida" }),
      0,
    );
  });

  await passo("envio sem resposta é resolvido pelo aviso, sem duplicar", async () => {
    const id = await naFila();
    await armazem.reservarEnvio(id);
    await armazem.concluirEnvio(id, { situacao: "na_fila", erro: "Aguardando" });
    assert.equal(await armazem.reservarEnvio(id), null);
    const r = await armazem.receberMensagem(
      canal,
      msg({ direcao: "saida", conversaExterna: "8@lid", rastreio: id }),
    );
    assert.deepEqual([r.id, r.nova], [id, false]);
    const m = await mensagem(id);
    assert.deepEqual([m.situacao, m.erro], ["enviada", null]);
  });

  await passo("envio que não saiu pode ser tentado de novo; falha fica explicada", async () => {
    const id = await naFila();
    await armazem.reservarEnvio(id);
    await armazem.concluirEnvio(id, { situacao: "na_fila", erro: "Desconectado", liberar: true });
    assert.ok(await armazem.reservarEnvio(id));
    await armazem.concluirEnvio(id, { situacao: "falhou", erro: "Bloqueado" });
    const m = await mensagem(id);
    assert.deepEqual([m.situacao, m.erro], ["falhou", "Bloqueado"]);
  });

  await passo("arquivo recebido é copiado e arquivo enviado ganha link temporário", async () => {
    const { id } = await armazem.receberMensagem(
      canal,
      msg({ conteudo: "imagem", texto: undefined, temArquivo: true }),
    );
    await armazem.guardarArquivo(canal, id, { url: "https://x.test/1", mime: "image/png" });
    const m = await mensagem(id);
    assert.deepEqual(
      [m.texto, m.arquivo, m.arquivo_tipo, enviados[0]],
      ["[imagem]", `${canal}/recebido/${id}`, "image/png", `${canal}/recebido/${id}`],
    );
    const saida = await naFila(",'imagem','pasta/foto'");
    assert.equal(
      (await armazem.reservarEnvio(saida))!.mensagem.arquivoUrl,
      "https://arq.test/pasta/foto",
    );
  });

  await passo("segurança: a tela não chama as funções do servidor nem lê a chave", async () => {
    for (const papel of ["authenticated", "anon"]) {
      for (const chamada of [
        `whatsapp_ler_chaves('${canal}')`,
        `whatsapp_conexao('${canal}','ligado')`,
        `whatsapp_reservar('${canal}')`,
        `whatsapp_situacao('${canal}',array['a'],'lida')`,
        `whatsapp_concluir('${canal}','lida')`,
        `whatsapp_guardar_chaves('${canal}','a','b','c')`,
        `whatsapp_receber('${canal}','a','b','entrada','texto','x','1','n',now())`,
      ]) {
        await assert.rejects(
          sql(`select json_agg(x) from public.${chamada} x`, papel),
          /permission denied/,
          `${papel} ${chamada}`,
        );
      }
    }
  });

  await passo(
    "segurança: quem é de outra empresa não vê; atendente não falsifica campos do servidor",
    async () => {
      await sql(
        `insert into auth.users values ('00000000-0000-0000-0000-000000000001','a@via.test',now()),('00000000-0000-0000-0000-000000000002','b@soe.test',now()) on conflict do nothing`,
        "postgres",
      );
      await sql(
        `delete from public.acessos where email in ('a@via.test','b@soe.test')`,
        "postgres",
      );
      await sql(
        `insert into public.acessos(email,perfil,empresa_id) values ('a@via.test','admin','via-direta'),('b@soe.test','admin','soe')`,
        "postgres",
      );
      const total = "select json_agg(x) from (select count(*)::int n from public.mensagens) x";
      assert.equal((await comoPessoa(1, total))[0].n > 0, true);
      assert.equal((await comoPessoa(2, total))[0].n, 0);
      const [c] = await ler("select id from public.conversas where situacao<>'encerrada' limit 1");
      const [m] = await comoPessoa(
        1,
        `with m as (insert into public.mensagens(conversa_id,direcao,texto,autor,reservada_em,erro) values ('${c.id}','saida','Olá','a@via.test',now(),'x') returning reservada_em,erro,canal_id) select json_agg(m) from m`,
      );
      assert.deepEqual([m.reservada_em, m.erro, m.canal_id], [null, null, canal]);
      const comArquivo = (caminho: string) =>
        comoPessoa(
          1,
          `with m as (insert into public.mensagens(conversa_id,direcao,tipo,autor,arquivo) values ('${c.id}','saida','imagem','a@via.test','${caminho}') returning arquivo) select json_agg(m) from m`,
        );
      const certo = caminhoDeEnvio(canal, c.id);
      assert.equal((await comArquivo(certo))[0].arquivo, certo);
      await assert.rejects(
        comArquivo(`outro-canal/envio/${c.id}/foto`),
        /Arquivo de outra conversa/,
      );
    },
  );

  await passo("mensagem recebida guarda o horário em que foi enviada", async () => {
    const enviadaEm = "2026-01-02T03:04:05.000Z";
    const { id } = await armazem.receberMensagem(canal, msg({ enviadaEm }));
    assert.equal(new Date((await mensagem(id)).criado_em).toISOString(), enviadaEm);
  });

  await passo(
    "conta técnica: só passa pela porta, só em canal de QR Code, e pode ser desligada",
    async () => {
      const porta = (acao: string, id: string) =>
        `select coalesce(public.servidor_whatsapp('${acao}','{"p_canal":"${id}"}'), 'null'::jsonb)`;
      for (const pessoa of [1, 2]) {
        await assert.rejects(comoPessoa(pessoa, porta("ler_chaves", canal)), /Sem permissão/);
        await assert.rejects(
          comoPessoa(pessoa, "select json_agg(x) from public.contas_servidor x"),
          /permission denied/,
        );
      }
      await assert.rejects(sql(porta("ler_chaves", canal), "anon"), /permission denied/);
      for (const tabela of [
        "contatos",
        "conversas",
        "mensagens",
        "canais",
        "negocios",
        "acessos",
      ]) {
        const consulta = `select json_agg(x) from (select count(*)::int n from public.${tabela}) x`;
        assert.equal((await comoPessoa(SERVIDOR, consulta))[0].n, 0, tabela);
      }
      await assert.rejects(
        comoPessoa(SERVIDOR, `select to_json(public.whatsapp_ler_chaves('${canal}'))`),
        /permission denied/,
      );
      const [oficial] = await sql(
        "with c as (insert into public.canais(empresa_id,tipo,nome) values ('via-direta','whatsapp_oficial','Oficial') returning id) select json_agg(c) from c",
      );
      await assert.rejects(
        comoPessoa(SERVIDOR, porta("ler_chaves", oficial.id)),
        /Canal não encontrado/,
      );
      await assert.rejects(comoPessoa(SERVIDOR, porta("outra", canal)), /Ação desconhecida/);

      const gravar = (pessoa: number, balde: string) =>
        comoPessoa(
          pessoa,
          `with o as (insert into storage.objects(bucket_id,name) values ('${balde}','x') returning name) select json_agg(o) from o`,
        );
      assert.equal((await gravar(SERVIDOR, "whatsapp"))[0].name, "x");
      await assert.rejects(gravar(SERVIDOR, "documentos"), /row-level security/);
      await assert.rejects(gravar(1, "whatsapp"), /row-level security/);

      await sql("update public.contas_servidor set ativa=false", "postgres");
      await assert.rejects(armazem.lerChaves(canal), /Sem permissão/);
    },
  );
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function comoPessoa(n: number, consulta: string): Promise<any[]> {
  const { stdout } = await executar("psql", [
    URL_BANCO!,
    "-X",
    "-q",
    "-A",
    "-t",
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    "set role authenticated",
    "-c",
    `set request.uid='00000000-0000-0000-0000-00000000000${n}'`,
    "-c",
    consulta,
  ]);
  return JSON.parse(stdout.trim());
}
