import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { VERSAO } from "@/lib/versao";

import { MARCAS } from "./index";

const css = readFileSync("src/marcas/temas.css", "utf8");

/** Cores de um bloco do temas.css. */
function cores(seletor: string): Record<string, string> {
  const bloco = css.split(`${seletor} {`)[1]?.split("}")[0] ?? "";
  return Object.fromEntries(
    [...bloco.matchAll(/--marca([\w-]*): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
}

/** Contraste da WCAG entre duas cores. */
function contraste(a = "", b = ""): number {
  const luz = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [claro = 0, escuro = 0] = [luz(a), luz(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

describe("marcas", () => {
  it.each([":root", ...Object.keys(MARCAS).map((id) => `[data-marca="${id}"]`)])(
    "%s tem todas as cores, e o texto dá para ler",
    (seletor) => {
      const c = cores(seletor);
      expect(Object.keys(c)).toHaveLength(6);
      expect(contraste(c[""], c["-texto"])).toBeGreaterThanOrEqual(4.5);
      expect(contraste(c["-ativo"], c["-ativo-texto"])).toBeGreaterThanOrEqual(4.5);
      expect(contraste(c["-barra"], "#ffffff")).toBeGreaterThanOrEqual(7);
    },
  );

  it("nenhuma tela tem cor ou logo de marca escrita nela", () => {
    const LIVRES =
      /^(marcas|demonstracao|integrations|integracoes|components.ui)[\\/]|\.test\.|error-page/;
    const presos = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !LIVRES.test(f))
      .filter((f) =>
        /#[0-9a-f]{6}\b|assets\/(marcas|logo)/i.test(readFileSync(`src/${f}`, "utf8")),
      );
    expect(presos).toEqual([]);
  });

  it("o manual fala da versão que aparece na tela", () => {
    expect(readFileSync("docs/MANUAL.md", "utf8")).toContain(`## ${VERSAO.slice(1)}`);
  });
});
