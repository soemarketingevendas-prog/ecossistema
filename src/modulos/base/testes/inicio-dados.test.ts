import { beforeEach, describe, expect, it, vi } from "vitest";

import { montarAcesso, type LinhaAcesso, type Perfil, type Setor } from "@/lib/acesso";
import { lerQuadro } from "@/modulos/base/dados/inicio";
import type { Depto } from "@/modulos/base/regras/inicio";

type Linha = Record<string, unknown>;
const banco = vi.hoisted(() => ({
  tabelas: {} as Record<string, Record<string, unknown>[]>,
  erros: {} as Record<string, { message: string }>,
  totais: [] as Record<string, unknown>[],
  funcoes: {} as Record<string, unknown[]>,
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
      for (const m of ["select", "or", "lte", "neq", "order", "limit"]) q[m] = () => q;
      q["eq"] = (c: string, v: unknown) => {
        banco.filtros.push([tabela, c, v]);
        if (!c.includes(".")) linhas = linhas.filter((l) => l[c] === v);
        return q;
      };
      q["is"] = (c: string, v: unknown) => {
        linhas = linhas.filter((l) => (l[c] ?? null) === v);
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
    rpc: (nome: string, p: unknown) => {
      banco.chamadas.push([nome, p]);
      const data = nome === "totais_da_empresa" ? banco.totais : (banco.funcoes[nome] ?? []);
      const tudo = Promise.resolve({ data, error: null });
      return Object.assign(tudo, {
        range: async (de: number, ate: number) => ({ data: data.slice(de, ate + 1), error: null }),
      });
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
      setores: [],
    })),
  );
const doSetor = (perfil: Perfil, ...setores: Setor[]) =>
  montarAcesso(EU, [
    {
      empresa_id: "via-direta",
      nome: "via-direta",
      tipo: "propria",
      perfil,
      marca: null,
      modulos: ["crm", "aulas"],
      setores,
    },
  ]);
const tarefa = (responsavel: string, extra: Linha = {}): Linha => ({
  empresa_id: "via-direta",
  titulo: "Ligar",
  responsavel,
  vence_em: null,
  feita_em: null,
  ...extra,
});
const cliente = (id: string, compra: number, contato = compra): Linha => ({
  id,
  nome: `Cliente ${id}`,
  telefone: null,
  email: null,
  cidade: null,
  primeira_compra: dias(compra),
  ultimo_contato: dias(contato),
});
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
/** Uma ficha de implantação com as primeiras etapas feitas, como implantacoes_painel() devolve. */
const ficha = (nome: string, feitas: number, mais: Linha = {}) => ({
  empresa: nome,
  nome,
  iniciada_em: dias(5),
  concluida_em: null,
  parada_motivo: null,
  liberado_ate: 1,
  etapas: Array.from({ length: 16 }, (_, k) => ({
    n: k + 1,
    sozinha: false,
    situacao: k < feitas ? "feita" : "pendente",
  })),
  ...mais,
});
const fichas = (...implantacoes: Linha[]) =>
  ({ implantacoes, pessoas: [], libera: false }) as unknown as unknown[];
const numero = (q: Awaited<ReturnType<typeof ler>>, id: string) =>
  q.numeros.find((n) => n.id === id)!;

beforeEach(() => {
  banco.tabelas = {};
  banco.erros = {};
  banco.totais = [];
  banco.funcoes = {};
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
    expect([...new Set(banco.lidas)].sort()).toEqual(["reunioes", "tarefas"]);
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
    banco.funcoes = {
      implantacoes_painel: fichas(
        ficha("Falta", 3),
        ficha("Parada", 5, { parada_motivo: "Cliente sumiu" }),
        ficha("Pronta", 16, { concluida_em: dias(1) }),
      ),
    };
    const q = await ler("implantacao", acesso("gestor_crm", "soe-sales"));
    for (const id of ["implantando", "prontos", "sem_whatsapp", "liberacao"])
      expect(numero(q, id).valor, id).toBe("1");
    // A concluída sai da conta; a parada continua, com o motivo.
    expect(numero(q, "etapas").valor).toBe("2");
    expect(numero(q, "etapas").nota).toContain("8 de 32 etapas resolvidas");
    expect(numero(q, "etapas").itens?.map((i) => i.detalhe)).toEqual([
      "4. Equipe do cliente cadastrada",
      "Parada: Cliente sumiu",
    ]);
    // O banco só mostra ao implantador os pedidos que ele fez.
    expect(numero(q, "liberacao").nota).toBe("seus pedidos de acesso ao cliente");
    expect(q.clientes?.map((c) => c.nome)).toEqual(["Falta", "Pronta"]);
  });

  it("cs vê clientes novos, sem contato, reuniões e tarefas", async () => {
    banco.funcoes = {
      clientes_da_empresa: [cliente("a", 5), cliente("b", 90, 40), cliente("c", 90, 3)],
      implantacoes_painel: fichas(
        ficha("Entrando", 2),
        ficha("Entregue", 16, { concluida_em: dias(2) }),
      ),
    };
    banco.tabelas = {
      tarefas: [tarefa(EU), tarefa(EU, { feita_em: dias(1) })],
      reunioes: [{ empresa_id: "via-direta", titulo: "Visita", inicio: dias(2), responsavel: EU }],
    };
    const q = await ler("sucesso", doSetor("cs"));
    expect(q.numeros.map((n) => [n.id, n.valor])).toEqual([
      ["clientes_novos", "1"],
      ["sem_contato", "1"],
      ["reunioes", "1"],
      ["tarefas", "1"],
      ["entrada", "1"],
    ]);
    expect(numero(q, "sem_contato").itens?.map((i) => i.titulo)).toEqual(["Cliente b"]);
    expect(JSON.stringify(q)).not.toContain("R$");
    expect([...new Set(banco.lidas)].sort()).toEqual(["reunioes", "tarefas"]);
  });

  it("mais de mil clientes entram na conta", async () => {
    banco.funcoes = {
      clientes_da_empresa: Array.from({ length: 1200 }, (_, n) => cliente(`c${n}`, 5)),
    };
    expect(numero(await ler("sucesso", doSetor("cs")), "clientes_novos").valor).toBe("1200");
  });

  it("operação conta só o que é dela; supervisor e direção contam o setor", async () => {
    banco.tabelas = { tarefas: [EU, EU, "t1@x", "t2@x", "cs@x"].map((r) => tarefa(r)) };
    banco.funcoes = {
      equipe_do_setor: [
        { email: "t1@x", setor: "treinamento" },
        { email: "t2@x", setor: "treinamento" },
        { email: "cs@x", setor: "sucesso" },
      ],
      // Só conta quem já chegou ao grupo do treinamento e ainda não treinou.
      implantacoes_painel: fichas(
        ficha("No começo", 2),
        ficha("Treinando", 12),
        ficha("Treinado", 15),
      ),
    };
    const q = await ler("treinamento", doSetor("treinador"));
    expect(numero(q, "tarefas").valor).toBe("2");
    expect(numero(q, "treinos").valor).toBe("1");
    expect(numero(q, "treinos").itens?.map((i) => i.titulo)).toEqual(["Treinando"]);
    for (const a of [doSetor("supervisor", "treinamento"), doSetor("admin"), doSetor("socio")])
      expect(numero(await ler("treinamento", a), "tarefas").valor).toBe("2");
    expect(numero(await ler("sucesso", doSetor("admin")), "tarefas").valor).toBe("1");
  });

  it("consultor não vê faturamento, nem somado com outra empresa", async () => {
    banco.totais = [{ grupo: "vendas", nome: "", total: 2, valor: null }];
    const consultor = await ler("comercial", doSetor("consultor", "comercial"));
    expect(consultor.numeros.map((n) => n.id)).not.toContain("faturamento");
    expect(numero(consultor, "vendas").valor).toBe("2");
    expect(JSON.stringify(consultor)).not.toContain("R$");

    const linha = (empresa_id: string, perfil: Perfil, setores: Setor[]): LinhaAcesso => ({
      empresa_id,
      nome: empresa_id,
      tipo: "propria",
      perfil,
      marca: null,
      modulos: MODULOS[empresa_id]!,
      setores,
    });
    const dois = montarAcesso(EU, [
      linha("via-direta", "consultor", ["comercial"]),
      linha("soe-sales", "admin", []),
    ]);
    const q = await ler("comercial", dois);
    expect(numero(q, "faturamento").nota).toBe("valor das vendas do período em soe-sales");
    expect(q.barras.map((b) => b.titulo)).not.toContain("Faturamento por empresa");
  });

  it("tarefas no Marketing só para quem é do setor", async () => {
    banco.tabelas = { tarefas: [tarefa(EU)] };
    for (const a of [doSetor("estrategista"), doSetor("consultor", "marketing")])
      expect((await ler("marketing", a)).numeros.map((n) => n.id)).not.toContain("tarefas");
    for (const p of ["social_media", "trafego"] as const)
      expect(numero(await ler("marketing", doSetor(p)), "tarefas").valor, p).toBe("1");
    banco.funcoes = { equipe_do_setor: [{ email: EU, setor: "marketing" }] };
    for (const p of ["admin", "socio"] as const)
      expect(numero(await ler("marketing", doSetor(p)), "tarefas").valor, p).toBe("1");
  });

  it("erro do banco chega à tela", async () => {
    banco.erros = { negocios: { message: "Sem resposta do banco" } };
    await expect(ler("comercial", acesso("admin", "via-direta"))).rejects.toMatchObject({
      message: "Sem resposta do banco",
    });
  });
});
