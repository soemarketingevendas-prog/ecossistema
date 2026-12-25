import { beforeEach, describe, expect, it, vi } from "vitest";

import { montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { lerQuadro } from "@/modulos/base/dados/inicio";
import type { Depto } from "@/modulos/base/regras/inicio";

type Linha = Record<string, unknown>;
const banco = vi.hoisted(() => ({
  tabelas: {} as Record<string, Record<string, unknown>[]>,
  erros: {} as Record<string, { message: string }>,
  totais: [] as Record<string, unknown>[],
  lidas: [] as string[],
  filtros: [] as [string, string, unknown][],
  chamadas: [] as [string, unknown][],
}));

// Um banco de mentira que aplica eq, in e range: o resto do filtro é conferido nas contas.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      banco.lidas.push(tabela);
      let linhas = banco.tabelas[tabela] ?? [];
      let faixa: [number, number] = [0, 999];
      const q: Record<string, unknown> = {};
      for (const m of ["select", "or", "lte", "neq", "is", "order", "limit"]) q[m] = () => q;
      q["eq"] = (c: string, v: unknown) => {
        banco.filtros.push([tabela, c, v]);
        if (!c.includes(".")) linhas = linhas.filter((l) => l[c] === v);
        return q;
      };
      q["gte"] = (c: string, v: string) => {
        linhas = linhas.filter((l) => String(l[c]) >= v);
        return q;
      };
      q["lt"] = (c: string, v: string) => {
        linhas = linhas.filter((l) => String(l[c]) < v);
        return q;
      };
      q["in"] = (c: string, v: unknown[]) => {
        linhas = linhas.filter((l) => v.includes(l[c]));
        return q;
      };
      q["range"] = (de: number, ate: number) => ((faixa = [de, ate]), q);
      q["then"] = (ok: (v: unknown) => void) =>
        ok(
          banco.erros[tabela]
            ? { data: null, error: banco.erros[tabela] }
            : { data: linhas.slice(faixa[0], faixa[1] + 1), error: null },
        );
      return q;
    },
    rpc: async (nome: string, p: unknown) => {
      banco.chamadas.push([nome, p]);
      return { data: nome === "totais_da_empresa" ? banco.totais : [], error: null };
    },
  },
}));

const AGORA = new Date("2026-12-25T15:00:00Z");
const EU = "eu@exemplo.com";
const dias = (n: number) => new Date(AGORA.getTime() - n * 86_400_000).toISOString();

const MODULOS: Record<string, string[]> = {
  "via-direta": ["crm", "aulas"],
  "soe-sales": ["crm", "conversas"],
  soe: [],
};
const acesso = (perfil: Perfil, ...ids: string[]) =>
  montarAcesso(
    EU,
    ids.map((empresa_id): LinhaAcesso => ({
      empresa_id,
      nome: empresa_id,
      tipo: "propria",
      perfil,
      marca: null,
      modulos: MODULOS[empresa_id] ?? [],
    })),
  );
const negocio = (id: string, extra: Linha = {}): Linha => ({
  id,
  empresa_id: "via-direta",
  criado_em: dias(1),
  situacao: "aberto",
  responsavel: null,
  valor: 100,
  etapa_desde: dias(1),
  fechado_em: null,
  proximo_contato: null,
  contato: { nome: `Pessoa ${id}`, origem: "Google" },
  etapa: { nome: "Novo", ordem: 1 },
  negocio_historico: [],
  ...extra,
});
const pacote = (id: string, extra: Linha = {}): Linha => ({
  id,
  empresa_id: "via-direta",
  negocio_id: "n0",
  preco_total: 500,
  status: "pago",
  pago_em: dias(1),
  criado_em: dias(2),
  vendido_por: EU,
  contato: { nome: "Pessoa" },
  ...extra,
});
const ler = (depto: Depto, a: ReturnType<typeof acesso>, escolhida: string | null = null) =>
  lerQuadro(depto, a, escolhida, 30, AGORA);
const numero = (q: Awaited<ReturnType<typeof ler>>, id: string) =>
  q.numeros.find((n) => n.id === id)!;

beforeEach(() => {
  banco.tabelas = {};
  banco.erros = {};
  banco.totais = [];
  banco.lidas = [];
  banco.filtros = [];
  banco.chamadas = [];
});

describe("leitura dos números", () => {
  it("lê além das primeiras mil linhas", async () => {
    banco.tabelas = { negocios: Array.from({ length: 1005 }, (_, n) => negocio(`n${n}`)) };
    expect(numero(await ler("comercial", acesso("admin", "via-direta")), "leads").valor).toBe(
      "1005",
    );
  });

  it("a lista tem o mesmo tamanho do número", async () => {
    const velho = { criado_em: dias(20), etapa_desde: dias(20) };
    const pessoa = { contato: { nome: "Pessoa" }, instrutor: { nome: "Instrutor" } };
    banco.tabelas = {
      negocios: [negocio("n0"), negocio("n1", velho), negocio("n2", { criado_em: dias(45) })],
      pacotes: [pacote("p0"), pacote("p1", { status: "aguardando", pago_em: null })],
      reunioes: [
        { empresa_id: "via-direta", titulo: "Visita", inicio: dias(2), responsavel: EU },
        { empresa_id: "via-direta", titulo: "Futura", inicio: dias(-2), responsavel: EU },
      ],
      aulas: [
        { status: "concluida", inicio: dias(3), fim: dias(3), ...pessoa },
        { status: "divergente", inicio: dias(3), fim: dias(3), ...pessoa },
      ],
      instrutores: [{ id: "i0", empresa_id: "via-direta", nome: "Instrutor", etapa: "ativo" }],
      conversas: [
        {
          id: "c0",
          empresa_id: "soe-sales",
          situacao: "aberta",
          atendente: null,
          criado_em: dias(1),
          contato: { nome: "Pessoa" },
          entrada: [{ criado_em: dias(1) }],
          saida: [],
        },
      ],
    };
    const a = acesso("admin", "via-direta", "soe-sales");
    const contados = {
      comercial: { leads: "2", vendas: "1", parados: "1", reunioes: "1" },
      operacao: { aulas: "1", resolver: "1", ativos: "1", pendencias: "0" },
      atendimento: { abertas: "1", sem_dono: "1" },
    };
    for (const [depto, esperado] of Object.entries(contados)) {
      const q = await ler(depto as Depto, a);
      for (const [id, valor] of Object.entries(esperado)) {
        expect(numero(q, id).valor, id).toBe(valor);
        expect(numero(q, id).itens, id).toHaveLength(Number(valor));
      }
    }
  });

  it("vendedor não conta lead sem dono", async () => {
    banco.tabelas = {
      negocios: [negocio("n0", { responsavel: EU }), negocio("n1")],
      pacotes: [pacote("p0"), pacote("p1", { vendido_por: "outra@exemplo.com" })],
    };
    const q = await ler("comercial", acesso("comercial", "via-direta"));
    expect(numero(q, "leads").valor).toBe("1");
    expect(numero(q, "vendas").valor).toBe("1");
  });

  it("vendedor só conta as reuniões dele", async () => {
    const reuniao = (responsavel: string) => ({
      empresa_id: "via-direta",
      titulo: "Visita",
      inicio: dias(2),
      responsavel,
    });
    banco.tabelas = { reunioes: [reuniao(EU), reuniao("outra@exemplo.com")] };
    const q = await ler("comercial", acesso("comercial", "via-direta"));
    expect(numero(q, "reunioes").valor).toBe("1");
  });

  it("contato qualificado na prospecção não é lead nem venda", async () => {
    const ganho = { empresa_id: "soe-sales", situacao: "ganho", fechado_em: dias(1) };
    banco.tabelas = {
      negocios: [
        negocio("n0", { ...ganho, funil: { modelo: "venda" } }),
        negocio("n1", { ...ganho, funil: { modelo: "prospeccao" } }),
        negocio("n2", { ...ganho, funil: { modelo: null } }),
      ],
    };
    const q = await ler("comercial", acesso("admin", "soe-sales"));
    expect(numero(q, "leads").valor).toBe("2");
    expect(numero(q, "vendas").valor).toBe("2");
    expect(numero(q, "conversao").valor).toBe("100%");
  });

  it("compara com o período anterior lido do banco", async () => {
    banco.tabelas = {
      negocios: [negocio("n0"), negocio("n1"), negocio("n2", { criado_em: dias(45) })],
      pacotes: [pacote("p0"), pacote("p1", { pago_em: dias(45) })],
    };
    const q = await ler("comercial", acesso("admin", "via-direta"));
    expect(numero(q, "leads").nota).toBe("+100% que no período anterior");
    expect(numero(q, "vendas").nota).toBe("igual ao período anterior");
  });

  it("tráfego recebe só totais no Marketing", async () => {
    banco.totais = [
      { grupo: "leads", nome: "", total: 3, valor: null },
      { grupo: "origem", nome: "Outras", total: 1, valor: null },
      { grupo: "origem", nome: "Google", total: 2, valor: null },
    ];
    const q = await ler("marketing", acesso("trafego", "via-direta"));
    expect(banco.lidas).toEqual([]);
    expect(numero(q, "origens").itens?.map((i) => i.titulo)).toEqual(["Google", "Outras"]);
    expect(numero(q, "gasto").valor).toBeNull();
  });

  it("estrategista só chama a função de totais", async () => {
    banco.totais = [
      { grupo: "leads", nome: "", total: 4, valor: null },
      { grupo: "compraram", nome: "", total: 1, valor: null },
      { grupo: "vendas", nome: "", total: 2, valor: "900.50" },
      { grupo: "origem", nome: "Google", total: 4, valor: null },
      { grupo: "etapa", nome: "Pago", total: 1, valor: 5 },
      { grupo: "etapa", nome: "Novo", total: 3, valor: 1 },
    ];
    const q = await ler("comercial", acesso("estrategista", "via-direta"));
    expect(banco.lidas).toEqual([]);
    // Dias inteiros de São Paulo: hora quebrada isolaria uma pessoa, e o banco recusa.
    for (const [, p] of banco.chamadas) {
      const { p_de, p_ate } = p as { p_de: string; p_ate: string };
      expect([p_de, p_ate].every((d) => d.endsWith("T03:00:00.000Z"))).toBe(true);
    }
    expect(banco.chamadas.map(([nome]) => nome)).toEqual([
      "totais_da_empresa",
      "totais_da_empresa",
    ]);
    expect(q.numeros.every((n) => n.itens === null)).toBe(true);
    expect(numero(q, "faturamento").valor).toMatch(/900,50/);
    expect(numero(q, "conversao").valor).toBe("25%");
    expect(q.barras[0]!.linhas.map((l) => l.nome)).toEqual(["Novo", "Pago"]);
  });

  it("sem lead no período a conversão é um traço", async () => {
    const q = await ler("comercial", acesso("admin", "via-direta"));
    expect(numero(q, "conversao").valor).toBe("—");
  });

  it("empresa sem CRM não é consultada e fica fora da soma", async () => {
    const q = await ler("comercial", acesso("admin", "soe", "soe-sales"));
    expect(banco.filtros.some(([, , v]) => v === "soe")).toBe(false);
    expect(q.fora).toEqual(["soe"]);
    const so = await ler("comercial", acesso("admin", "soe"));
    expect(so.numeros.every((n) => n.valor === null)).toBe(true);
  });

  it("financeiro soma só a empresa com aulas", async () => {
    banco.tabelas = {
      pacotes: [pacote("p0"), pacote("p1", { empresa_id: "soe-sales" })],
      repasses: [
        {
          empresa_id: "via-direta",
          valor: 70,
          status: "aberto",
          segunda: "2026-12-21",
          instrutor: { nome: "Instrutor" },
        },
      ],
    };
    const q = await ler("financeiro", acesso("financeiro", "via-direta", "soe-sales"));
    expect(numero(q, "recebido").valor).toMatch(/500,00/);
    expect(numero(q, "repasses").valor).toMatch(/70,00/);
    expect(numero(q, "atraso").valor).toBeNull();
    expect(q.fora).toEqual(["soe-sales"]);
  });

  it("primeira resposta conta a partir da primeira mensagem do contato", async () => {
    const conversa = (id: string, entrada: string, ...saida: string[]) => ({
      id,
      empresa_id: "soe-sales",
      situacao: "encerrada",
      atendente: EU,
      criado_em: dias(1),
      contato: { nome: "Pessoa" },
      entrada: [{ criado_em: entrada }],
      saida: saida.map((criado_em) => ({ criado_em })),
    });
    banco.tabelas = {
      conversas: [
        conversa("c0", "2026-12-24T12:00:00Z", "2026-12-24T12:10:00Z"),
        conversa("c1", "2026-12-24T12:00:00Z", "2026-12-24T11:00:00Z"),
        conversa("c2", "2026-12-24T12:00:00Z", "2026-12-24T11:00:00Z", "2026-12-24T12:30:00Z"),
      ],
    };
    const q = await ler("atendimento", acesso("suporte", "soe-sales"));
    expect(numero(q, "resposta").valor).toBe("20 min");
    expect(numero(q, "resposta").itens).toHaveLength(2);
  });

  it("implantação separa quem está pronto de quem falta", async () => {
    const cliente = (id: string, situacao: string, pedidos: Linha[]) => ({
      id,
      nome: id,
      tipo: "cliente",
      ativa: true,
      empresa_modulos: [{ ativo: true }],
      funis: [{ ativo: true }],
      acessos: [{ perfil: "admin", ativo: true }],
      setores: [{ ativo: true, setor_membros: [{ email: "a@exemplo.com" }] }],
      canais: [{ tipo: "whatsapp_qr", situacao }],
      acessos_suporte: pedidos,
    });
    banco.tabelas = {
      empresas: [
        cliente("Pronta", "ligado", []),
        cliente("Falta", "erro", [
          { motivo: "Conferir", pedido_em: dias(1), liberado_em: null },
          { motivo: "Antigo", pedido_em: dias(9), liberado_em: dias(8) },
        ]),
        { ...cliente("Encerrada", "erro", []), ativa: false },
        { id: "soe", nome: "SOE", tipo: "propria", ativa: true },
      ],
    };
    const q = await ler("implantacao", acesso("gestor_crm", "soe-sales"));
    for (const id of ["implantando", "prontos", "sem_whatsapp", "liberacao"])
      expect(numero(q, id).valor, id).toBe("1");
    expect(numero(q, "etapas").valor).toBeNull();
    // O banco só mostra ao implantador os pedidos que ele fez.
    expect(numero(q, "liberacao").nota).toBe("seus pedidos de acesso ao cliente");
    expect(q.clientes?.map((c) => c.nome)).toEqual(["Falta", "Pronta"]);
  });

  it("erro do banco chega à tela", async () => {
    banco.erros = { negocios: { message: "Sem resposta do banco" } };
    await expect(ler("comercial", acesso("admin", "via-direta"))).rejects.toMatchObject({
      message: "Sem resposta do banco",
    });
  });
});
