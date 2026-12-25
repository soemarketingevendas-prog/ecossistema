import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

/** O Git do Windows troca o fim de linha. */
const ler = (caminho: string) => readFileSync(caminho, "utf8").replaceAll("\r\n", "\n");

/** Linhas da tabela "Quem cuida de quê" de docs/ROTA.md. */
function donos(): { agente: string; edita: boolean; pastas: string[] }[] {
  const secao = ler("docs/ROTA.md").split("## Quem cuida de quê\n")[1]?.split("\n## ")[0] ?? "";
  return secao
    .split("\n")
    .filter((l) => /^\| (rota-|ninguém)/.test(l))
    .map((l) => {
      const [, agente = "", , edita = "", pastas = ""] = l.split("|").map((c) => c.trim());
      return {
        agente,
        edita: edita === "sim",
        pastas: [...pastas.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? ""),
      };
    });
}

/** `*` vale um trecho sem barra; terminar em barra vale a pasta toda. */
function casa(pasta: string, arquivo: string) {
  const regra = pasta.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", "[^/]*");
  return new RegExp(`^${regra}${pasta.endsWith("/") ? "" : "$"}`).test(arquivo);
}

/** Vence a pasta mais específica. */
function donoDe(arquivo: string): string | undefined {
  return donos()
    .flatMap((d) => d.pastas.map((pasta) => ({ pasta, agente: d.agente })))
    .filter(({ pasta }) => casa(pasta, arquivo))
    .sort((a, b) => b.pasta.length - a.pasta.length)[0]?.agente;
}

/** Endereços que aparecem no menu. */
function caminhos(): string[] {
  const pegar = (arquivo: string, padrao: RegExp) =>
    [...ler(arquivo).matchAll(padrao)].map((m) => m[1] ?? "");
  return [
    ...pegar("src/components/app-sidebar.tsx", /to: "(\/[^"]+)",\s*rotulo/g),
    ...pegar("src/modulos/crm/regras/menu.ts", /\{ tela: "([^"]+)"/g).map(
      (t) => `/marca/<empresa>/${t}`,
    ),
  ];
}

test("todo arquivo tem dono", () => {
  const arquivos = execFileSync("git", ["ls-files", "-z", "-co", "--exclude-standard"], {
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
  expect(arquivos.length).toBeGreaterThan(100);
  expect(arquivos.filter((a) => !donoDe(a))).toEqual([]);
});

test("nenhuma pasta tem dois donos", () => {
  const pastas = donos().flatMap((d) => d.pastas);
  expect(pastas.length).toBeGreaterThan(10);
  expect(pastas.filter((p, i) => pastas.indexOf(p) !== i)).toEqual([]);
});

test("a exceção vence a pasta geral", () => {
  expect(donoDe("src/components/app-sidebar.tsx")).toBe("rota-navegacao");
  expect(donoDe("src/components/base.tsx")).toBe("rota-layout");
  expect(donoDe("src/modulos/crm/testes/conexoes.test.tsx")).toBe("rota-frontend");
  expect(donoDe("src/modulos/crm/testes/etapas.test.ts")).toBe("rota-backend");
});

test("todo caminho do menu está no mapa", () => {
  const mapa = ler("docs/ROTA.md");
  expect(caminhos().length).toBeGreaterThan(10);
  expect(caminhos().filter((c) => !mapa.includes(`\`${c}\``))).toEqual([]);
});

const equipe = donos().filter((d) => d.agente.startsWith("rota-"));

test.each(equipe)("$agente tem ficha", ({ agente }) => {
  expect(ler(`.claude/agents/${agente}.md`)).toContain(`name: ${agente}\n`);
});

test.each(equipe.filter((d) => !d.edita))("$agente só lê", ({ agente }) => {
  expect(ler(`.claude/agents/${agente}.md`)).toContain("tools: Read, Grep, Glob\n");
});

test("banco, integrações e produto assumem as pastas deles", () => {
  expect(donoDe("banco/01-base-v3.sql")).toBe("rota-banco");
  expect(donoDe("src/integracoes/whatsapp/servico.ts")).toBe("rota-integracoes");
  expect(donoDe("src/integracoes/ia/modelo.ts")).toBe("rota-ia");
  expect(donoDe("supabase/functions/whatsapp/index.ts")).toBe("rota-integracoes");
  expect(donoDe("docs/PENDENCIAS.md")).toBe("rota-produto");
});

test("arquivo gerado que muda na entrega tem quem o gere de novo", () => {
  expect(donoDe("src/routeTree.gen.ts")).toBe("rota-engenharia");
  expect(donoDe("src/integrations/supabase/types.ts")).toBe("rota-banco");
  expect(donoDe("src/integrations/supabase/client.ts")).toBe("ninguém");
});
