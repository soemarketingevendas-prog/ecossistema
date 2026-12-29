import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "vitest";
import { type ChavesCanal, ErroWhatsapp } from "../contrato.ts";
import { type ClienteBanco, criarArmazemBanco } from "../armazem-banco.ts";
import { type Armazem, conectarCanal, enviarMensagem, receberAviso } from "../servico.ts";
import { conferirAssinatura } from "../uazapi/assinatura.ts";
import { criarConectorUazapi } from "../uazapi/conector.ts";
import { traduzirAviso, traduzirConexao } from "../uazapi/traducao.ts";

// Todos os dados são fictícios. O segredo abaixo é o exemplo público da documentação do fornecedor.
const SEGREDO = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
const CHAVES: ChavesCanal = { token: "tk-teste", idExterno: "r1", segredoAviso: SEGREDO };
const AGORA = Date.parse("2026-12-24T15:00:00.000Z");

function assinar(corpo: string, id = "evt_1", momento = String(AGORA / 1000)): Headers {
  const chave = Buffer.from(SEGREDO.slice(6), "base64");
  const assinatura = createHmac("sha256", chave)
    .update(`${id}.${momento}.${corpo}`)
    .digest("base64");
  return new Headers({
    "webhook-id": id,
    "webhook-timestamp": momento,
    "webhook-signature": `v1,${assinatura}`,
  });
}

function aviso(type: string, data: unknown, criado = "2026-12-24T14:59:50.000Z") {
  return {
    id: "evt_1",
    type,
    created_at: criado,
    inbox: { id: "r1", channel: "whatsapp_web" },
    data,
  };
}

const recebida = (extra = {}, conversa = {}) =>
  aviso("message.received", {
    message: {
      id: "WA1",
      chat_id: "5562900000001@s.whatsapp.net",
      direction: "in",
      type: "text",
      text: "Oi",
      sent_at: "2026-12-24T14:59:49.000Z",
      author: { id: "x", phone: "5562900000001", name: "Aluna Teste" },
      ...extra,
    },
    chat: { id: "5562900000001@s.whatsapp.net", type: "direct", name: "Aluna Teste", ...conversa },
  });

interface Chamada {
  metodo: string;
  caminho: string;
  headers: Record<string, string>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  corpo: any;
}
function servidor(respostas: Record<string, (c: Chamada) => [number, unknown]>) {
  const chamadas: Chamada[] = [];
  const falso = (async (url: string, init: RequestInit) => {
    const c: Chamada = {
      metodo: init.method!,
      caminho: new URL(url).pathname,
      headers: init.headers as Record<string, string>,
      corpo: init.body ? JSON.parse(init.body as string) : undefined,
    };
    chamadas.push(c);
    const achada = respostas[`${c.metodo} ${c.caminho}`];
    if (!achada) throw new Error(`Rota não prevista: ${c.metodo} ${c.caminho}`);
    const [status, corpo] = achada(c);
    return new Response(corpo === undefined ? null : JSON.stringify(corpo), { status });
  }) as typeof fetch;
  return {
    chamadas,
    conector: criarConectorUazapi({
      url: "https://teste.orkesio.dev/",
      adminToken: "adm-teste",
      fetch: falso,
    }),
  };
}

function memoria(inicial: Partial<Armazem> = {}) {
  const diario: string[] = [];
  let chaves: ChavesCanal | null = CHAVES;
  const armazem: Armazem = {
    lerChaves: async () => chaves,
    filaAutomatica: async () => [],
    guardarChaves: async (_, c) => {
      chaves = c;
      diario.push(`chaves:${c.segredoAviso ? "com" : "sem"} segredo`);
    },
    guardarConexao: async (_, e) => {
      diario.push(`conexao:${e.situacao}`);
    },
    receberMensagem: async (_, m) => {
      diario.push(`mensagem:${m.idExterno}`);
      return { id: "m1", nova: true };
    },
    guardarArquivo: async () => {
      diario.push("arquivo");
    },
    linkParaVer: async () => "",
    liberarSubida: async () => "",
    mudarSituacao: async (_, m) => {
      diario.push(`situacao:${m.situacao}`);
      return 1;
    },
    reservarEnvio: async (id) => ({
      canalId: "c1",
      mensagem: { id, destino: "+55 62 90000-0001", tipo: "texto", texto: "Olá" },
    }),
    concluirEnvio: async (_, r) => {
      diario.push(`concluir:${r.situacao}:${r.liberar ?? false}`);
    },
    ...inicial,
  };
  return {
    armazem,
    diario,
    esquecer: () => {
      chaves = null;
    },
  };
}

const pedido = (corpo: string, headers = assinar(corpo)) =>
  new Request("https://x.test/aviso", { method: "POST", headers, body: corpo });

test("assinatura: aceita o exemplo oficial do fornecedor", async () => {
  await conferirAssinatura(
    SEGREDO,
    new Headers({
      "webhook-id": "evt_01JAB3K9ZQ7V0M4T8R2X6WYD5H",
      "webhook-timestamp": "1792238400",
      "webhook-signature": "v1,aHWsNwVwwLqvXujAn6MqCw9T6S/RwVEs/qXHaOlqJSg=",
    }),
    '{"id":"evt_01JAB3K9ZQ7V0M4T8R2X6WYD5H","type":"message.received"}',
    1792238400_000,
  );
});

test("aviso falso, velho, sem assinatura ou de canal sem segredo é recusado e nada é gravado", async () => {
  const { conector } = servidor({});
  const corpo = JSON.stringify(recebida());
  const velho = assinar(corpo, "evt_1", String(AGORA / 1000 - 301));
  for (const [texto, cabecalhos] of [
    [corpo + " ", assinar(corpo)],
    [corpo, velho],
    [corpo, new Headers()],
  ] as const) {
    const { armazem, diario } = memoria();
    assert.equal(
      (await receberAviso({ conector, armazem }, "c1", pedido(texto, cabecalhos), AGORA)).status,
      401,
    );
    assert.deepEqual(diario, []);
  }
  const { armazem } = memoria({ lerChaves: async () => ({ token: "t", idExterno: "r1" }) });
  assert.equal((await receberAviso({ conector, armazem }, "c1", pedido(corpo), AGORA)).status, 401);
});

test("mensagem de texto recebida é gravada", async () => {
  const { conector } = servidor({});
  const { armazem, diario } = memoria();
  assert.equal(
    (await receberAviso({ conector, armazem }, "c1", pedido(JSON.stringify(recebida())), AGORA))
      .status,
    204,
  );
  assert.deepEqual(diario, ["mensagem:WA1"]);
});

test("tradução: grupo, canal, reação e aviso desconhecido são ignorados", () => {
  assert.equal(traduzirAviso(recebida({}, { id: "1@g.us", type: "group" })).tipo, "ignorado");
  assert.equal(
    traduzirAviso(recebida({}, { id: "1@newsletter", type: undefined })).tipo,
    "ignorado",
  );
  assert.equal(traduzirAviso(recebida({ category: "reaction" })).tipo, "ignorado");
  assert.equal(traduzirAviso(aviso("algo.novo", {})).tipo, "ignorado");
});

test("tradução: mensagem escrita no celular não usa o nosso número como telefone do contato", () => {
  const e = traduzirAviso(
    aviso("message.sent", {
      message: {
        id: "WA2",
        chat_id: "9@lid",
        direction: "out",
        type: "text",
        text: "Oi",
        sent_at: "2026-12-24T14:59:49.000Z",
        author: { phone: "5562911111111", name: "Loja" },
      },
      chat: { id: "9@lid", type: "direct" },
    }),
  );
  assert.ok(
    e.tipo === "mensagem" &&
      e.direcao === "saida" &&
      e.telefone === undefined &&
      e.nome === undefined,
  );
});

test("tradução: anúncio, voz e recibos", () => {
  const e = traduzirAviso(
    recebida({ type: "voice", text: undefined, referral: { source_id: "ad1", ctwa_clid: "clk" } }),
  );
  assert.ok(e.tipo === "mensagem" && e.conteudo === "audio" && e.temArquivo);
  assert.deepEqual(e.anuncio, { id: "ad1", clique: "clk" });
  const s = traduzirAviso(
    aviso("message.status", {
      status: "played",
      at: "",
      messages: [{ id: "A" }, { id: "B" }],
      chat: {},
    }),
  );
  assert.ok(s.tipo === "situacao" && s.situacao === "lida");
  assert.deepEqual(s.idsExternos, ["A", "B"]);
});

test("tradução: estados da conexão", () => {
  assert.deepEqual(
    traduzirConexao({ status: "connecting", reason: "qr", qr_code: "data:image/png;base64,AA" }),
    { situacao: "conectando", qrCode: "data:image/png;base64,AA" },
  );
  assert.equal(
    traduzirConexao({ status: "connecting", qr_code: "javascript:alert(1)" }).qrCode,
    undefined,
  );
  assert.equal(
    traduzirConexao({ status: "disconnected", last_disconnect_reason: "QR Code timeout" }).motivo,
    "O tempo do QR Code acabou. Gere outro.",
  );
  assert.equal(traduzirConexao({ status: "disconnected", reason: "banned" }).situacao, "erro");
  assert.equal(traduzirConexao({ status: "hibernated" }).situacao, "erro");
});

test("mensagem nova do cliente chama a IA; repetida, enviada por nós ou com a IA fora do ar, não derruba", async () => {
  const { conector } = servidor({});
  const chamadas: string[] = [];
  const registros: string[] = [];
  const agente = {
    pendentes: async () => [],
    atender: async (id: string) => {
      chamadas.push(id);
      if (chamadas.length === 2) throw new Error("provedor fora");
    },
  };
  const deps = (armazem: Armazem) => ({
    conector,
    armazem,
    agente,
    registrar: (t: string) => registros.push(t),
  });
  const corpo = JSON.stringify(recebida());
  await receberAviso(deps(memoria().armazem), "c1", pedido(corpo), AGORA);
  assert.deepEqual(chamadas, ["m1"]);
  assert.equal(
    (await receberAviso(deps(memoria().armazem), "c1", pedido(corpo), AGORA)).status,
    204,
  );
  assert.deepEqual(registros, ["Agente falhou: mensagem m1"]);
  const repetida = memoria({ receberMensagem: async () => ({ id: "m1", nova: false }) });
  await receberAviso(deps(repetida.armazem), "c1", pedido(corpo), AGORA);
  assert.equal(chamadas.length, 2);
});

test("foto: grava a mensagem mesmo se o arquivo falhar", async () => {
  const { conector } = servidor({
    "POST /messages/media": () => [200, { url: "https://arq.test/1", mime_type: "image/jpeg" }],
  });
  const corpo = JSON.stringify(recebida({ type: "image", text: undefined }));
  const bom = memoria();
  await receberAviso({ conector, armazem: bom.armazem }, "c1", pedido(corpo), AGORA);
  assert.deepEqual(bom.diario, ["mensagem:WA1", "arquivo"]);
  const ruim = memoria({
    guardarArquivo: async () => {
      throw new Error("cheio");
    },
  });
  assert.equal(
    (await receberAviso({ conector, armazem: ruim.armazem }, "c1", pedido(corpo), AGORA)).status,
    204,
  );
  const repetida = memoria({ receberMensagem: async () => ({ id: "m1", nova: false }) });
  await receberAviso({ conector, armazem: repetida.armazem }, "c1", pedido(corpo), AGORA);
  assert.deepEqual(repetida.diario, []);
});

test("recibo adiantado pede nova tentativa; recibo antigo desconhecido, não; banco fora do ar pede", async () => {
  const { conector } = servidor({});
  const { armazem } = memoria({ mudarSituacao: async () => 0 });
  const dados = { status: "delivered", at: "", messages: [{ id: "A" }], chat: {} };
  const novo = JSON.stringify(aviso("message.status", dados));
  const antigo = JSON.stringify(aviso("message.status", dados, "2026-12-24T14:50:00.000Z"));
  assert.equal((await receberAviso({ conector, armazem }, "c1", pedido(novo), AGORA)).status, 503);
  assert.equal(
    (await receberAviso({ conector, armazem }, "c1", pedido(antigo), AGORA)).status,
    204,
  );
  const fora = memoria({
    receberMensagem: async () => {
      throw new Error("banco");
    },
  });
  assert.equal(
    (
      await receberAviso(
        { conector, armazem: fora.armazem },
        "c1",
        pedido(JSON.stringify(recebida())),
        AGORA,
      )
    ).status,
    503,
  );
});

test("conectar: cria, liga os avisos e devolve o QR Code, com as chaves certas em cada pedido", async () => {
  const { conector, chamadas } = servidor({
    "POST /inbox/create": () => [201, { id: "r9", token: "tk9", status: "disconnected" }],
    "POST /webhooks": () => [201, { id: "w1", secret: SEGREDO }],
    "GET /inbox/status": () => [200, { id: "r9", status: "disconnected" }],
    "POST /inbox/connect": () => [
      200,
      { id: "r9", status: "connecting", reason: "qr", qr_code: "data:image/png;base64,AA" },
    ],
  });
  const { armazem, diario, esquecer } = memoria();
  esquecer();
  const estado = await conectarCanal(
    { conector, armazem },
    { id: "c1", nome: "Via Direta" },
    "https://x.test/aviso",
  );
  assert.equal(estado.qrCode, "data:image/png;base64,AA");
  assert.deepEqual(diario, ["chaves:sem segredo", "chaves:com segredo", "conexao:conectando"]);
  assert.deepEqual(chamadas[0]!.headers, {
    admintoken: "adm-teste",
    "content-type": "application/json",
  });
  for (const c of chamadas.slice(1)) {
    assert.equal(c.headers["token"], "tk9");
    assert.equal(c.headers["inboxid"], "r9");
    assert.equal(c.headers["admintoken"], undefined);
  }
  assert.deepEqual(chamadas[1]!.corpo.exclude, ["groups"]);
});

test("conectar de novo: não recria o número nem repete o pedido durante a conexão", async () => {
  const { conector, chamadas } = servidor({
    "POST /webhooks": () => [200, { id: "w1", secret: "whsec_…aSw" }],
    "GET /inbox/status": () => [
      200,
      { id: "r1", status: "connecting", qr_code: "data:image/png;base64,BB" },
    ],
  });
  const { armazem, diario } = memoria();
  await conectarCanal(
    { conector, armazem },
    { id: "c1", nome: "Via Direta" },
    "https://x.test/aviso",
  );
  assert.deepEqual(
    chamadas.map((c) => c.caminho),
    ["/webhooks", "/inbox/status"],
  );
  assert.deepEqual(diario, ["conexao:conectando"]);
});

test("aviso já existia e perdemos o segredo: recria", async () => {
  let vez = 0;
  const { conector } = servidor({
    "POST /webhooks": () =>
      vez++ === 0
        ? [200, { id: "w1", secret: "whsec_…aSw" }]
        : [201, { id: "w2", secret: SEGREDO }],
    "DELETE /webhooks/w1": () => [204, undefined],
  });
  assert.equal(
    await conector.ligarAvisos({ token: "t", idExterno: "r1" }, "https://x.test/aviso"),
    SEGREDO,
  );
});

test("enviar: monta o pedido e guarda o resultado", async () => {
  const { conector, chamadas } = servidor({
    "POST /messages": () => [200, { id: "WA9", status: "queued" }],
  });
  const { armazem, diario } = memoria();
  assert.equal(await enviarMensagem({ conector, armazem }, "m7"), "na_fila");
  assert.deepEqual(chamadas[0]!.corpo, {
    to: "5562900000001",
    type: "text",
    track_source: "ecossistema",
    track_id: "m7",
    text: "Olá",
  });
  assert.deepEqual(diario, ["concluir:na_fila:false"]);
});

test("enviar: cada falha tem o destino certo", async () => {
  for (const [status, codigo, esperado] of [
    [403, "account_restricted", "concluir:falhou:false"], // recusada
    [503, "disconnected", "concluir:na_fila:true"], // não saiu: libera
    [429, "rate_limited", "concluir:na_fila:true"],
    [500, "internal_error", "concluir:na_fila:false"], // incerto: não reenviar
  ] as const) {
    const { conector } = servidor({
      "POST /messages": () => [status, { error: codigo, message: "x" }],
    });
    const { armazem, diario } = memoria();
    await enviarMensagem({ conector, armazem }, "m7");
    assert.deepEqual(diario, [esperado], codigo);
  }
  const { conector, chamadas } = servidor({});
  const { armazem } = memoria({ reservarEnvio: async () => null });
  assert.equal(await enviarMensagem({ conector, armazem }, "m7"), "ja_reservada");
  assert.equal(chamadas.length, 0);
});

test("enviar: banco falha antes do envio e a mensagem volta para a fila", async () => {
  const { conector, chamadas } = servidor({});
  const { armazem, diario } = memoria({
    lerChaves: async () => {
      throw new Error("banco fora do ar");
    },
  });
  await assert.rejects(enviarMensagem({ conector, armazem }, "m7"), /banco fora do ar/);
  assert.deepEqual([chamadas.length, diario], [0, ["concluir:na_fila:true"]]);
});

test("enviar: arquivo que não subiu libera a mensagem e explica", async () => {
  const pedidos: Record<string, unknown>[] = [];
  const reservada = { canal_id: "c1", destino: "1", tipo: "imagem", texto: null, arquivo: "a/b" };
  const banco = {
    rpc: async (_: string, p: Record<string, unknown>) => {
      pedidos.push(p);
      return { data: p["p_acao"] === "reservar" ? [reservada] : null, error: null };
    },
    storage: {
      from: () => ({
        createSignedUrl: async () => ({ data: null, error: { message: "Object not found" } }),
      }),
    },
  } as unknown as ClienteBanco;
  const { conector, chamadas } = servidor({});
  const armazem = criarArmazemBanco(banco, "uazapi");
  await assert.rejects(enviarMensagem({ conector, armazem }, "m7"), /arquivo não está disponível/);
  assert.equal(chamadas.length, 0);
  const { p } = pedidos.at(-1) as { p: Record<string, unknown> };
  assert.deepEqual([p["p_mensagem"], p["p_situacao"], p["p_liberar"]], ["m7", "na_fila", true]);
});

test("erro de rede não carrega o token", async () => {
  const falso = (async () => {
    throw new Error("falhou com token tk-teste");
  }) as unknown as typeof fetch;
  const conector = criarConectorUazapi({
    url: "https://teste.orkesio.dev",
    adminToken: "a",
    fetch: falso,
  });
  await assert.rejects(
    conector.consultar(CHAVES),
    (e: unknown) => e instanceof ErroWhatsapp && !`${e.stack}${e.cause}`.includes("tk-teste"),
  );
  assert.throws(() => criarConectorUazapi({ url: "http://x.test", adminToken: "a" }));
});
