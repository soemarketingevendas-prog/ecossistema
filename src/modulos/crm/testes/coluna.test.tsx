import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { Coluna, corDaColuna } from "../telas/coluna";

test("mostra nome, total e detalhe na coluna", () => {
  render(
    <Coluna
      titulo="Proposta"
      total={3}
      cor={corDaColuna("aberta", 1)}
      detalhe="R$ 1.500,00"
      etapa="etapa-1"
    >
      <div>Cartão</div>
    </Coluna>,
  );

  const secao = screen.getByRole("region", { name: "Proposta" });
  expect(secao.dataset["etapa"]).toBe("etapa-1");
  expect(screen.getByText("Proposta")).toBeTruthy();
  expect(screen.getByText("3")).toBeTruthy();
  expect(screen.getByText("R$ 1.500,00")).toBeTruthy();
  expect(screen.getByText("Cartão")).toBeTruthy();
});

test("mostra o texto de vazio só quando pedido e sem cartões", () => {
  render(
    <Coluna titulo="Novo" total={0} vazio="Ninguém aqui.">
      <div>Não aparece</div>
    </Coluna>,
  );

  expect(screen.getByText("Ninguém aqui.")).toBeTruthy();
  expect(screen.queryByText("Não aparece")).toBeNull();
});
