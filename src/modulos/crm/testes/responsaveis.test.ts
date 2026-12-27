import { expect, it } from "vitest";

import {
  escolhaInicial,
  faltaNaVenda,
  nomeDeQuemCuida,
  paraGravar,
} from "@/modulos/crm/regras/responsaveis";

const parte = (id: string, sugerido: string | null) => ({
  id,
  nome: id,
  sugerido,
  prazo_dias: 3,
  ativo: true,
});
const pessoas = [{ email: "neto@exemplo.com", perfil: "gestor_crm" }];
const partes = [parte("crm", "neto@exemplo.com"), parte("treino", "saiu@exemplo.com")];

it("sugere só quem ainda pode cuidar, e não marca nada sozinho", () => {
  const e = escolhaInicial(partes, pessoas, []);
  expect(e).toEqual({
    crm: { marcada: false, quem: "neto@exemplo.com" },
    treino: { marcada: false, quem: "" },
  });
  expect(faltaNaVenda(partes, e)).toBe("Marque o que foi vendido.");
  expect(paraGravar(e)).toEqual([]);
});

it("o que já foi escolhido vale mais que a sugestão", () => {
  const e = escolhaInicial(partes, pessoas, [{ parte: "crm", responsavel: "ana@exemplo.com" }]);
  expect(faltaNaVenda(partes, e)).toBeNull();
  expect(paraGravar(e)).toEqual([{ parte: "crm", responsavel: "ana@exemplo.com" }]);
  e["treino"]!.marcada = true;
  expect(faltaNaVenda(partes, e)).toBe("Escolha quem cuida de: treino.");
});

it("não conta a quem vende que existe um grupo", () => {
  expect(nomeDeQuemCuida({ email: "a@exemplo.com", perfil: "super" })).toBe(
    "a@exemplo.com (Direção)",
  );
});
