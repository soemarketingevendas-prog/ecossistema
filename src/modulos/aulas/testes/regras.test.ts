import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { agendaDoDia, comAntecedencia } from "@/lib/agenda";
import { traduzirErro } from "@/lib/executar";
import { haQuantoTempo, segundaDe, simplificar } from "@/lib/semana";
import {
  consomeAoCancelar,
  estadoNaAgenda,
  grupoDaAula,
  podeRemarcar,
  saldo,
  situacaoDaAula,
  validadaPelosDois,
} from "@/modulos/aulas/regras/aulas";
import { filtrarBusca } from "@/modulos/aulas/regras/busca";

const agora = new Date("2026-12-28T13:00:00Z"); // segunda, 10h em São Paulo
const aula = (status: string, inicio: string, fim: string) => ({ status, inicio, fim });

describe("agenda do instrutor", () => {
  const janela = [{ dia_semana: 1, inicio: "08:00:00", fim: "13:00:00" }];
  it("não mostra como livre um horário que já passou nem dentro da antecedência", () => {
    const f = agendaDoDia("2026-12-28", janela, [], comAntecedencia(2, agora));
    expect(f.map((x) => x.situacao)).toEqual(["passou", "passou", "passou", "passou", "livre"]);
  });
  it("horário ocupado continua ocupado depois de passar", () => {
    const o = [{ inicio: "2026-12-28T11:00:00Z", fim: "2026-12-28T12:00:00Z" }];
    expect(agendaDoDia("2026-12-28", janela, o, agora)[0]?.situacao).toBe("ocupado");
  });
  it("não atende em dia sem horário cadastrado", () => {
    expect(agendaDoDia("2026-12-29", janela, [], agora)).toEqual([]);
  });
});

describe("saldo do pacote", () => {
  it("falta do aluno e cancelamento tardio consomem; falta do instrutor e cancelada devolvem", () => {
    const s = [
      "concluida",
      "falta_aluno",
      "cancelada_tardia",
      "agendada",
      "cancelada",
      "falta_instrutor",
    ];
    expect(
      saldo(
        5,
        s.map((status) => ({ status })),
      ),
    ).toBe(1);
  });
});

describe("aulas para resolver", () => {
  it("separa o que passou, o que vem e o que acabou", () => {
    expect(
      grupoDaAula(aula("confirmada", "2026-12-28T11:00:00Z", "2026-12-28T12:00:00Z"), agora),
    ).toBe("resolver");
    expect(
      grupoDaAula(aula("agendada", "2026-12-28T12:30:00Z", "2026-12-28T13:30:00Z"), agora),
    ).toBe("resolver");
    expect(
      grupoDaAula(aula("confirmada", "2026-12-28T12:30:00Z", "2026-12-28T13:30:00Z"), agora),
    ).toBe("proximas");
    expect(
      grupoDaAula(aula("divergente", "2026-12-20T11:00:00Z", "2026-12-20T12:00:00Z"), agora),
    ).toBe("resolver");
    expect(
      grupoDaAula(aula("falta_aluno", "2026-12-20T11:00:00Z", "2026-12-20T12:00:00Z"), agora),
    ).toBe("encerradas");
  });
  it("diz quem falta validar", () => {
    const a = aula("aguardando_validacao", "2026-12-28T11:00:00Z", "2026-12-28T12:00:00Z");
    expect(situacaoDaAula(a, ["instrutor"], agora)).toBe("Falta o aluno validar.");
    expect(situacaoDaAula(a, [], agora)).toBe("Falta o aluno e o instrutor validar.");
  });
  it("cancelar e remarcar seguem o prazo configurado", () => {
    const regras = { prazo_cancelar_horas: 24, prazo_remarcar_horas: 48, tardia_consome: true };
    const a = (status: string, inicio: string) => ({ status, inicio });
    const dentro = a("confirmada", "2026-12-29T13:00:00Z");
    const tarde = a("confirmada", "2026-12-29T12:59:00Z");
    expect(consomeAoCancelar(dentro, regras, agora)).toBe(false);
    expect(consomeAoCancelar(tarde, regras, agora)).toBe(true);
    expect(consomeAoCancelar(tarde, { ...regras, tardia_consome: false }, agora)).toBe(false);
    expect(consomeAoCancelar(a("agendada", "2026-12-28T14:00:00Z"), regras, agora)).toBe(false);
    expect(podeRemarcar(a("confirmada", "2026-12-30T13:00:00Z"), regras, agora)).toBe(true);
    expect(podeRemarcar(dentro, regras, agora)).toBe(false);
    expect(podeRemarcar(a("agendada", "2026-12-28T14:00:00Z"), regras, agora)).toBe(true);
    expect(podeRemarcar(a("agendada", "2026-12-28T12:00:00Z"), regras, agora)).toBe(false);
  });
});

describe("semana e textos", () => {
  it("domingo pertence à semana que passou", () => {
    expect(segundaDe("2026-12-27")).toBe("2026-12-21");
    expect(segundaDe("2026-12-28")).toBe("2026-12-28");
    expect(segundaDe("2027-01-03")).toBe("2026-12-28");
  });
  it("busca ignora acento e maiúscula", () => {
    expect(simplificar(" Goiânia ")).toBe("goiania");
  });
  it("conta os dias parado", () => {
    expect(haQuantoTempo("2026-12-28T12:00:00Z", agora)).toBe("hoje");
    expect(haQuantoTempo("2026-12-22T12:00:00Z", agora)).toBe("há 6 dias");
  });
  it("troca só mensagem técnica do banco", () => {
    expect(
      traduzirErro({
        code: "23505",
        message: 'duplicate key "contatos_empresa_id_telefone_chave_key"',
      }),
    ).toContain("telefone");
    expect(traduzirErro({ code: "P0001", message: "Pacote sem saldo de aulas" })).toBe(
      "Pacote sem saldo de aulas",
    );
  });
});

describe("agenda, busca e repasse", () => {
  const fim = agora.toISOString();
  it("cada situação da aula vira um estado da agenda", () => {
    const e = (status: string, f = "2026-12-29T13:00:00Z") =>
      estadoNaAgenda({ status, fim: f }, agora);
    expect(["agendada", "confirmada"].map((s) => e(s))).toEqual(["reservada", "reservada"]);
    expect([e("confirmada", fim), e("aguardando_validacao")]).toEqual(["aguardando", "aguardando"]);
    expect([e("concluida"), e("divergente")]).toEqual(["concluida", "divergente"]);
    expect([e("cancelada"), e("cancelada_tardia")]).toEqual(["cancelada", "cancelada"]);
    expect([e("falta_aluno"), e("falta_instrutor")]).toEqual(["falta", "falta"]);
  });
  it("repasse só com o sim dos dois lados", () => {
    const v = (lado: string, aconteceu = true) => ({ lado, aconteceu });
    expect(validadaPelosDois([v("aluno"), v("instrutor")])).toBe(true);
    expect(validadaPelosDois([v("instrutor")])).toBe(false);
    expect(validadaPelosDois([v("aluno", false), v("instrutor")])).toBe(false);
  });
  it("busca filtra por bairro e por prazo", () => {
    const i = (no_bairro: boolean, proximo_livre: string | null) => ({ no_bairro, proximo_livre });
    const lista = [
      i(true, "2026-12-31T13:00:00Z"),
      i(false, "2026-12-31T13:00:01Z"),
      i(true, null),
    ];
    expect(filtrarBusca(lista, false, 0, agora)).toHaveLength(3);
    expect(filtrarBusca(lista, true, 0, agora)).toHaveLength(2);
    expect(filtrarBusca(lista, false, 3, agora)).toEqual([lista[0]]);
  });
  it("nenhuma tela usa as palavras proibidas na Via Direta", () => {
    const presos = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|^integrations/.test(f))
      .filter((f) => /matr[ií]cula|auto-?escola online/i.test(readFileSync(`src/${f}`, "utf8")));
    expect(presos).toEqual([]);
  });
});
