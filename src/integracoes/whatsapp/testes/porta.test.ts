import assert from "node:assert/strict";
import { test } from "vitest";
import { type ConectorWhatsapp, ErroWhatsapp } from "../contrato.ts";
import { atender, type Porta } from "../porta.ts";
import type { Armazem } from "../servico.ts";

const CANAL = "11111111-1111-4111-8111-111111111111";
const MENSAGEM = "22222222-2222-4222-8222-222222222222";

function montar(
  opcoes: {
    logado?: boolean;
    admin?: boolean;
    minha?: boolean;
    tipo?: string;
    fila?: string[];
    pendentes?: string[];
  } = {},
) {
  const { logado = true, admin = true, minha = true } = opcoes;
  const diario: string[] = [];
  const reservadas = new Set<string>();
  const conector = {
    ligarAvisos: async (_: unknown, url: string) => {
      diario.push(url);
      return "whsec_a";
    },
    conectar: async () => ({ situacao: "conectando", qrCode: "data:image/png;base64,A" }),
    consultar: async () => ({ situacao: "desligado", motivo: "O tempo do QR Code acabou." }),
    desconectar: async () => ({ situacao: "desligado" }),
    enviar: async () => {
      diario.push("enviou");
      return { idExterno: "W1", situacao: "enviada" };
    },
  } as unknown as ConectorWhatsapp;
  const armazem = {
    lerChaves: async () => ({ token: "segredo-tk", idExterno: "r1", segredoAviso: "whsec_a" }),
    guardarConexao: async () => {},
    concluirEnvio: async () => {},
    linkParaVer: async (caminho: string, baixar?: string) => `${caminho}|${baixar ?? "abre"}`,
    liberarSubida: async () => "subida-tk",
    filaAutomatica: async () => opcoes.fila ?? [],
    reservarEnvio: async (id: string) => {
      if (reservadas.has(id)) return null;
      reservadas.add(id);
      if (id === "quebra") throw new Error("banco fora");
      return { canalId: CANAL, mensagem: { id, destino: "55629", tipo: "texto", texto: "Oi" } };
    },
  } as unknown as Armazem;
  const porta: Porta = {
    entrar: async () =>
      logado
        ? {
            canal: async (id) => (admin ? { id, nome: "Comercial" } : null),
            mensagemMinha: async () => minha,
            arquivoDa: async () =>
              minha
                ? { caminho: "c/recebido/m", tipo: opcoes.tipo ?? "imagem", nome: "a.pdf" }
                : null,
            canalDaMinhaConversa: async () => (minha ? CANAL : null),
          }
        : null,
    dependencias: async () => ({
      conector,
      armazem,
      ...(opcoes.pendentes && {
        agente: {
          pendentes: async () => opcoes.pendentes ?? [],
          atender: async (id: string) => {
            if (id === "ia-quebra") throw new Error("provedor fora");
            diario.push(`ia ${id}`);
          },
        },
      }),
    }),
    urlDosAvisos: (id) => `https://banco.test/avisos/${id}`,
    registrar: (texto) => void diario.push(texto),
  };
  return { porta, conector, diario };
}

async function pedir(porta: Porta, corpo: unknown, caminho = "/whatsapp") {
  const r = await atender(
    porta,
    new Request(`https://f.test${caminho}`, { method: "POST", body: JSON.stringify(corpo) }),
  );
  const texto = await r.text();
  return { status: r.status, corpo: texto ? JSON.parse(texto) : null, texto };
}

test("conecta com o endereço de avisos do canal e devolve o QR Code sem o token", async () => {
  const { porta, diario } = montar();
  const r = await pedir(porta, { acao: "conectar", canal: CANAL });
  assert.deepEqual(r.corpo, { situacao: "conectando", qr: "data:image/png;base64,A" });
  assert.deepEqual(diario, [`https://banco.test/avisos/${CANAL}`]);
  assert.ok(!r.texto.includes("segredo-tk"));
});

test("consulta explica por que o QR Code parou", async () => {
  const r = await pedir(montar().porta, { acao: "consultar", canal: CANAL });
  assert.deepEqual(r.corpo, { situacao: "desligado", motivo: "O tempo do QR Code acabou." });
});

test("sem login, sem perfil ou com mensagem de outra pessoa nada chega ao WhatsApp", async () => {
  const casos = [
    [{ logado: false }, { acao: "enviar", mensagem: MENSAGEM }, 401],
    [{ admin: false }, { acao: "conectar", canal: CANAL }, 403],
    [{ admin: false }, { acao: "consultar", canal: CANAL }, 403],
    [{ admin: false }, { acao: "desconectar", canal: CANAL }, 403],
    [{ minha: false }, { acao: "enviar", mensagem: MENSAGEM }, 403],
    [{ minha: false }, { acao: "arquivo", mensagem: MENSAGEM }, 403],
    [{ minha: false }, { acao: "anexar", conversa: MENSAGEM }, 403],
    [{}, { acao: "conectar", canal: "x' or 1=1" }, 403],
    [{}, { acao: "ligar", canal: CANAL }, 501],
    [{}, { acao: "outra" }, 400],
    [{}, null, 400],
  ] as const;
  for (const [quem, corpo, status] of casos) {
    const { porta, diario } = montar(quem);
    assert.equal((await pedir(porta, corpo)).status, status, JSON.stringify(corpo));
    assert.deepEqual(diario, []);
  }
});

test("pedir o envio duas vezes envia uma vez só", async () => {
  const { porta, diario } = montar();
  const pedido = { acao: "enviar", mensagem: MENSAGEM };
  assert.equal((await pedir(porta, pedido)).corpo.situacao, "enviada");
  assert.equal((await pedir(porta, pedido)).corpo.situacao, "ja_reservada");
  assert.deepEqual(diario, ["enviou"]);
});

test("erro do WhatsApp chega explicado; erro inesperado não vaza detalhe", async () => {
  const { porta, conector } = montar();
  conector.conectar = async () => {
    throw new ErroWhatsapp("plan_limit", "O plano chegou ao limite.");
  };
  const conhecido = await pedir(porta, { acao: "conectar", canal: CANAL });
  assert.deepEqual(
    [conhecido.status, conhecido.corpo.mensagem],
    [422, "O plano chegou ao limite."],
  );
  porta.dependencias = async () => {
    throw new Error("senha-secreta");
  };
  const inesperado = await pedir(porta, { acao: "conectar", canal: CANAL });
  assert.equal(inesperado.status, 500);
  assert.ok(!inesperado.texto.includes("senha-secreta"));
});

test("aviso não precisa de login, mas sem assinatura é recusado; banco fora pede nova tentativa", async () => {
  const { porta, conector } = montar({ logado: false });
  const { criarConectorUazapi } = await import("../uazapi/conector.ts");
  conector.lerAviso = criarConectorUazapi({ url: "https://t.test", adminToken: "a" }).lerAviso;
  assert.equal((await pedir(porta, {}, `/whatsapp/avisos/${CANAL}`)).status, 401);
  porta.dependencias = async () => {
    throw new Error("fora");
  };
  assert.equal((await pedir(porta, {}, `/whatsapp/avisos/${CANAL}`)).status, 503);
});

test("foto abre na tela; documento só baixa", async () => {
  const pedido = { acao: "arquivo", mensagem: MENSAGEM };
  assert.equal((await pedir(montar().porta, pedido)).corpo.url, "c/recebido/m|abre");
  const documento = montar({ tipo: "arquivo" }).porta;
  assert.equal((await pedir(documento, pedido)).corpo.url, "c/recebido/m|a.pdf");
});

test("o arquivo sobe só na pasta da própria conversa, escolhida pelo servidor", async () => {
  const r = await pedir(montar().porta, {
    acao: "anexar",
    conversa: MENSAGEM,
    caminho: "outra/pasta",
  });
  assert.match(r.corpo.caminho, new RegExp(`^${CANAL}/envio/${MENSAGEM}/[0-9a-f-]{36}$`));
  assert.equal(r.corpo.token, "subida-tk");
});

test("o navegador consegue perguntar antes de enviar (CORS)", async () => {
  const r = await atender(
    montar().porta,
    new Request("https://f.test/whatsapp", { method: "OPTIONS" }),
  );
  assert.equal(r.status, 204);
  assert.match(r.headers.get("access-control-allow-headers") ?? "", /authorization/);
});

test("a fila das automações envia sem login, uma vez cada, e uma falha não para as outras", async () => {
  const { porta, diario } = montar({ logado: false, fila: ["a", "quebra", "b"] });
  const r = await pedir(porta, {}, "/whatsapp/fila");
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpo, { enviadas: 2 });
  assert.deepEqual(diario, ["enviou", "Envio automático falhou", "enviou"]);
  // O agendador chama de novo no minuto seguinte: nada sai em dobro.
  assert.deepEqual((await pedir(porta, {}, "/whatsapp/fila")).corpo, { enviadas: 0 });
});

test("a passada da fila chama a IA para o que ficou sem resposta, antes de enviar", async () => {
  const { porta, diario } = montar({ logado: false, fila: ["a"], pendentes: ["p1", "p2"] });
  assert.deepEqual((await pedir(porta, {}, "/whatsapp/fila")).corpo, { enviadas: 1 });
  assert.deepEqual(diario, ["ia p1", "ia p2", "enviou"]);
  // A IA fora do ar não segura a fila das outras automações.
  const ruim = montar({ logado: false, fila: ["a"], pendentes: ["ia-quebra", "p2"] });
  assert.deepEqual((await pedir(ruim.porta, {}, "/whatsapp/fila")).corpo, { enviadas: 1 });
  assert.deepEqual(ruim.diario, ["Agente falhou na passada", "enviou"]);
});

test("fila vazia não envia nada, e sem banco responde 503", async () => {
  const { porta, diario } = montar({ logado: false });
  assert.deepEqual((await pedir(porta, {}, "/whatsapp/fila")).corpo, { enviadas: 0 });
  assert.deepEqual(diario, []);
  const semBanco: Porta = {
    ...porta,
    dependencias: async () => {
      throw new Error("Falta o segredo");
    },
  };
  assert.equal((await pedir(semBanco, {}, "/whatsapp/fila")).status, 503);
  assert.deepEqual(diario, ["Fila sem banco"]);
});
