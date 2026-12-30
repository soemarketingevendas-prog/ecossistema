import { expect, test } from "vitest";

import { type LinhaAcesso, montarAcesso } from "@/lib/acesso";

import { chaveTelefone, juntarRepetidos } from "../adaptadores/planilha";
import {
  canalDoVb,
  contatoDoVb,
  mensagemDoVb,
  negocioDoVb,
  situacaoDaConversa,
} from "../adaptadores/vb-solution";
import { entradaPorEmpresa } from "../entrada";
import { registroDe } from "../registro";

const linha = (empresa_id: string, tipo: string, marca = empresa_id): LinhaAcesso => ({
  empresa_id,
  nome: empresa_id,
  tipo,
  perfil: "comercial",
  marca: { id: marca },
  modulos: ["crm", "novidade"],
  setores: [],
});
const pessoa = (linhas: LinhaAcesso[], rota = false) => montarAcesso("a@exemplo.com", linhas, rota);

test("registro: marca nova aparece sem mudar o código, e o cliente fica na revenda dele", () => {
  const r = registroDe(
    pessoa([
      linha("nova-marca", "propria"),
      linha("c1", "cliente", "nova-marca"),
      linha("c2", "cliente", "soe-sales"),
    ]),
  );
  expect(r.map((x) => [x.marca, x.propria?.id, x.clientes.map((c) => c.id)])).toEqual([
    ["nova-marca", "nova-marca", ["c1"]],
    ["soe-sales", undefined, ["c2"]],
  ]);
});

test("entrada: login, link, empresa única e escolha com prévia", () => {
  expect(entradaPorEmpresa(null, "soe")).toEqual({ passo: "login", empresa: "soe" });
  const uma = pessoa([linha("c1", "cliente", "soe-sales")]);
  expect(entradaPorEmpresa(uma, null)).toEqual({ passo: "abrir", empresa: "c1" });
  expect(entradaPorEmpresa(uma, "soe-sales")).toEqual({ passo: "abrir", empresa: "c1" });
  expect(entradaPorEmpresa(uma, "studio-ufo")).toEqual({ passo: "sem_acesso" });
  expect(entradaPorEmpresa(pessoa([]), null)).toEqual({ passo: "sem_acesso" });
  const duas = entradaPorEmpresa(
    pessoa([linha("soe", "propria"), linha("viagemads", "propria")]),
    null,
  );
  expect(duas.passo === "escolher" && duas.empresas.map((e) => e.previa)).toEqual([
    ["CRM", "novidade"],
    ["CRM", "novidade"],
  ]);
});

test("telefone: a mesma chave que o banco gera", () => {
  for (const t of ["(62) 98888-0001", "62 8888-0001", "+55 62 98888-0001", "556288880001"])
    expect(chaveTelefone(t)).toBe("5562988880001");
  expect(chaveTelefone("(62) 3222-0001")).toBe("556232220001");
  expect(chaveTelefone("+1 415 555 0100")).toBe("14155550100");
  expect(chaveTelefone(" - ")).toBeNull();
});

test("planilha: junta pelo telefone, completa o que falta e não junta telefones diferentes", () => {
  const l = (
    nome: string,
    telefone: string | null,
    email: string | null,
    cidade: string | null = null,
  ) => ({
    nome,
    telefone,
    email,
    cidade,
    bairro: null,
    origem: null,
    observacao: null,
    etapa: null,
  });
  const entrada = [
    l("Ana", "(62) 98888-0001", null),
    l("Ana S.", "+55 62 8888-0001", "ANA@x.com", "Goiânia"),
    l("Casa", "(62) 98888-0002", "ana@x.com"),
    l("Só e-mail", null, "ana@x.com"),
    l("Sem nada", null, null),
    l("Sem nada", null, null),
  ];
  const r = juntarRepetidos(entrada);
  expect(r.map((x) => [x.nome, x.email, x.cidade])).toEqual([
    ["Ana", "ANA@x.com", "Goiânia"],
    ["Casa", "ana@x.com", null],
    ["Sem nada", null, null],
    ["Sem nada", null, null],
  ]);
  expect(entrada[0]?.email).toBeNull();
});

test("VB Solution: contato, negócio, conversa, mensagem e canal", () => {
  expect(contatoDoVb({ name: "Grupo", number: "1", isGroup: true }, "e")).toBeNull();
  expect(
    contatoDoVb({ name: " ", number: "5562988880001", channel: "whatsapp" }, "e"),
  ).toMatchObject({
    nome: "5562988880001",
    telefone: "+5562988880001",
  });
  expect(
    contatoDoVb({ name: "Ig", number: "17841", channel: "instagram" }, "e")?.telefone,
  ).toBeNull();
  const fim = { ganho: ["fechado"], perdido: ["lost"] };
  expect(negocioDoVb({ name: "N", value: "10.50", status: "fechado" }, fim)).toMatchObject({
    valor: 10.5,
    situacao: "ganho",
  });
  expect(negocioDoVb({ name: "N", status: "novo" }, fim)).toMatchObject({
    valor: 0,
    situacao: "aberto",
  });
  expect(() => negocioDoVb({ name: "N", value: "abc", status: "novo" }, fim)).toThrow(
    "Valor inválido",
  );
  expect(["open", "closed", "chatbot", "???"].map(situacaoDaConversa)).toEqual([
    "aberta",
    "encerrada",
    "pendente",
    "pendente",
  ]);
  const m = { wid: "W", body: "oi", fromMe: true, ack: 0 };
  // Nunca "na_fila": a ROTA enviaria de novo uma mensagem antiga.
  expect([-1, 0, 1, 3, 5].map((ack) => mensagemDoVb({ ...m, ack }).situacao)).toEqual([
    "falhou",
    "falhou",
    "enviada",
    "entregue",
    "lida",
  ]);
  expect(mensagemDoVb({ ...m, fromMe: false, mediaType: "imageMessage" })).toMatchObject({
    direcao: "entrada",
    situacao: "recebida",
    tipo: "imagem",
  });
  expect(mensagemDoVb({ ...m, isPrivate: true }).direcao).toBe("interna");
  expect(canalDoVb({ name: "Z", channel: "whatsapp" }, "e")).toMatchObject({
    tipo: "whatsapp_qr",
    situacao: "desligado",
  });
  expect(canalDoVb({ name: "T", channel: "telegram" }, "e")).toBeNull();
});
