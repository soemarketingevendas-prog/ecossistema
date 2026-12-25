import { describe, expect, it } from "vitest";

import { agendaDoDia, comAntecedencia } from "@/lib/agenda";
import { traduzirErro } from "@/lib/executar";
import { haQuantoTempo, segundaDe, simplificar } from "@/lib/semana";
import {
  consomeAoCancelar,
  grupoDaAula,
  saldo,
  situacaoDaAula,
} from "@/modulos/aulas/regras/aulas";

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
  it("regra de 24 horas vale só para aula confirmada", () => {
    expect(consomeAoCancelar({ status: "confirmada", inicio: "2026-12-29T12:59:00Z" }, agora)).toBe(
      true,
    );
    expect(consomeAoCancelar({ status: "confirmada", inicio: "2026-12-29T13:00:00Z" }, agora)).toBe(
      false,
    );
    expect(consomeAoCancelar({ status: "agendada", inicio: "2026-12-28T14:00:00Z" }, agora)).toBe(
      false,
    );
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
