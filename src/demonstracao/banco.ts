// DEMONSTRAÇÃO: no lugar do banco, dados inventados na memória do navegador.
// Só entra com VITE_DEMONSTRACAO=1 na montagem (ver vite.config.ts e vercel.json).
/* eslint-disable */
import type { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Linha = Record<string, any>;
const V = "via-direta";
const DIA = 86_400_000;
const agora = Date.now();
const iso = (dias: number, hora = 12) => {
  // hora no fuso de São Paulo (UTC-3)
  const d = new Date(agora - 3 * 3_600_000 + dias * DIA);
  d.setUTCHours(hora, 0, 0, 0);
  return new Date(d.getTime() + 3 * 3_600_000).toISOString();
};
const maisHora = (t: string) => new Date(new Date(t).getTime() + 3_600_000).toISOString();
const dataSo = (dias: number) => iso(dias).slice(0, 10);
const diaDaSemana = new Date(agora - 3 * 3_600_000).getUTCDay();
const segundaAtual = -((diaDaSemana + 6) % 7);

const EU = "previa@exemplo.com";
const VENDEDORES = ["vendas1@exemplo.com", "vendas2@exemplo.com"];

const etapas: Linha[] = [
  ["novo", "Novo", "aberta", false],
  ["em_atendimento", "Em atendimento", "aberta", false],
  ["proposta", "Proposta", "aberta", false],
  ["aguardando_pagamento", "Aguardando pagamento", "aberta", true],
  ["pago", "Pago", "ganho", true],
  ["em_aulas", "Em aulas", "ganho", true],
  ["concluido", "Concluído", "ganho", false],
  ["nova_categoria", "Nova categoria", "ganho", false],
  ["perdido", "Perdido", "perdido", false],
].map(([chave, nome, tipo, automatica], n) => ({
  id: `e-${chave}`,
  chave,
  nome,
  ordem: n + 1,
  tipo,
  automatica,
  funil_id: "f1",
}));

const alunos: [string, string, string, string, string, number, number | null, string][] = [
  ["Ana Exemplo", "Goiânia", "Setor Bueno", "B", "novo", 0, 0, "Anúncio Meta"],
  ["Bruno Modelo", "Goiânia", "Jardim América", "A", "novo", -1, -1, "Google"],
  ["Carla Teste", "Goiânia", "Setor Oeste", "B", "em_atendimento", -1, 0, "Anúncio Meta"],
  ["Diego Fictício", "Goiânia", "Setor Bueno", "A+B", "em_atendimento", -2, 1, "Indicação"],
  ["Elisa Amostra", "Goiânia", "Vila Nova", "B", "em_atendimento", -3, -1, "Instagram"],
  ["Hugo Modelo", "Goiânia", "Setor Marista", "B", "proposta", -2, 1, "Anúncio Meta"],
  ["Íris Teste", "Goiânia", "Jardim Goiás", "B", "proposta", -4, 0, "Google"],
  ["Fábio Demo", "Goiânia", "Setor Bueno", "A", "aguardando_pagamento", -1, null, "Anúncio Meta"],
  ["Gabi Exemplo", "Goiânia", "Setor Oeste", "B", "pago", -1, null, "Indicação"],
  ["João Fictício", "Goiânia", "Setor Bueno", "B", "em_aulas", -9, null, "Google"],
  ["Lara Amostra", "Goiânia", "Jardim América", "B", "em_aulas", -12, null, "Anúncio Meta"],
  ["Marcos Teste", "Goiânia", "Vila Nova", "A", "concluido", -20, null, "Indicação"],
  ["Nina Modelo", "Goiânia", "Setor Marista", "B", "perdido", -6, null, "Instagram"],
];
const contatos: Linha[] = alunos.map(([nome, cidade, bairro, categoria, , , , origem], n) => ({
  id: `c${n}`,
  empresa_id: V,
  nome,
  telefone: `(00) 90000-00${String(n).padStart(2, "0")}`,
  email: `aluno${n}@exemplo.com`,
  cidade,
  bairro,
  origem,
  observacao: null,
  responsavel: VENDEDORES[n % 2],
  aluno: {
    categoria,
    cambio: n % 3 ? "manual" : "tanto_faz",
    modelos: null,
    horarios: n % 2 ? "Noite ou sábado" : "Manhã",
    licenca_aprendizagem: true,
  },
}));
const negocios: Linha[] = alunos.map(([, , , , chave, desde, contato], n) => {
  const etapa = etapas.find((e) => e["chave"] === chave)!;
  return {
    id: `n${n}`,
    empresa_id: V,
    contato_id: `c${n}`,
    funil_id: "f1",
    negocio_historico:
      chave === "novo"
        ? []
        : [
            {
              tipo: "etapa",
              criado_em: new Date(
                new Date(iso(desde - 2)).getTime() + (n * 17 + 5) * 60_000,
              ).toISOString(),
            },
          ],
    contato: contatos[n],
    etapa_id: etapa["id"],
    etapa,
    responsavel: VENDEDORES[n % 2],
    situacao: { aberta: "aberto", ganho: "ganho", perdido: "perdido" }[etapa["tipo"] as string],
    motivo_perda: chave === "perdido" ? "Vai começar depois" : null,
    proximo_contato: contato === null ? null : iso(contato, contato === 0 ? 23 : 10),
    etapa_desde: new Date(agora + desde * DIA - 3_600_000).toISOString(),
    criado_em: iso(desde - 2),
  };
});

const instrutores: Linha[] = [
  ["Paulo Exemplo", ["Setor Bueno", "Setor Marista"], ["B"], "ativo", 4.8],
  ["Renata Teste", ["Jardim América", "Setor Oeste"], ["A", "B"], "ativo", 5],
  ["Sérgio Modelo", ["Vila Nova"], ["B"], "aprovado", null],
  ["Tânia Amostra", ["Jardim Goiás"], ["B"], "documentos", null],
  ["Ulisses Demo", ["Setor Oeste"], ["A"], "triagem", null],
  ["Vera Fictícia", [], ["B"], "interessado", null],
].map(([nome, bairros, categorias, etapa, nota], n) => ({
  id: `i${n}`,
  empresa_id: V,
  nome,
  foto_url: null,
  cidade: "Goiânia",
  bairros,
  categorias,
  etapa,
  nota,
  entrevista_ok: n < 3,
  antecedencia_horas: 24,
  criado_em: iso(-40 + n),
}));
const veiculos: Linha[] = [
  { modelo: "Carro Modelo", tipo: "carro", cambio: "manual", ano: 2022 },
  { modelo: "Carro Exemplo", tipo: "carro", cambio: "automatico", ano: 2023 },
  { modelo: "Carro Teste", tipo: "carro", cambio: "manual", ano: 2021 },
].map((v, n) => ({
  ...v,
  id: `v${n}`,
  instrutor_id: `i${n}`,
  placa: `ABC0D0${n}`,
  proprietario: null,
  duplo_comando: true,
  crlv_validade: dataSo(200),
  crlv_ok: true,
  faixa_ok: true,
  estado_ok: true,
  seguro_ok: true,
}));
const disponibilidade: Linha[] = instrutores
  .slice(0, 3)
  .flatMap((i) =>
    [1, 2, 3, 4, 5, 6].map((d) => ({
      id: `${i["id"]}-d${d}`,
      instrutor_id: i["id"],
      dia_semana: d,
      inicio: "08:00:00",
      fim: d === 6 ? "12:00:00" : "14:00:00",
    })),
  );
const documentos: Linha[] = instrutores.slice(0, 3).flatMap((i) =>
  ["autorizacao_detran", "cnh", "antecedentes", "identificacao", "endereco", "contrato"].map(
    (tipo) => ({
      id: `${i["id"]}-${tipo}`,
      instrutor_id: i["id"],
      tipo,
      arquivo: null,
      validade: dataSo(300),
      conferido: true,
      conferido_por: EU,
      conferido_em: iso(-20),
    }),
  ),
);

const aula = (
  id: string,
  pacote: number,
  dia: number,
  hora: number,
  status: string,
  validacoes: Linha[] = [],
): Linha => {
  const p = PAC[pacote]!;
  const inicio = iso(dia, hora);
  return {
    id,
    pacote_id: `p${pacote}`,
    instrutor_id: `i${p[1]}`,
    contato_id: `c${p[0]}`,
    inicio,
    fim: maisHora(inicio),
    local: "Ponto de encontro de exemplo",
    status,
    motivo: null,
    excecao_por: null,
    concluida_em: status === "concluida" ? maisHora(inicio) : null,
    contato: { nome: contatos[p[0]]!["nome"] },
    instrutor: { nome: instrutores[p[1]]!["nome"] },
    validacoes,
    repasse_itens: null,
    pacote: { repasse: { valor_aula_instrutor: (p[3] / p[2]) * 0.75 } },
  };
};
// aluno, instrutor, aulas, preço, forma, situação, dias desde a venda
const PAC: [number, number, number, number, string, string, number][] = [
  [7, 1, 2, 220, "pix", "aguardando", -1],
  [8, 0, 5, 500, "cartao", "pago", -1],
  [9, 0, 10, 900, "pix", "pago", -10],
  [10, 1, 5, 500, "pix", "pago", -13],
];
const sim = (lado: string): Linha => ({
  lado,
  aconteceu: true,
  observacao: null,
  criado_em: iso(-1),
});
const nao = (lado: string, observacao: string): Linha => ({
  lado,
  aconteceu: false,
  observacao,
  criado_em: iso(-1),
});
const S = segundaAtual;
const aulas: Linha[] = [
  aula("a1", 2, S - 5, 9, "concluida", [sim("aluno"), sim("instrutor")]),
  aula("a2", 2, S - 3, 9, "concluida", [sim("aluno"), sim("instrutor")]),
  aula("a3", 3, S - 4, 10, "concluida", [sim("aluno"), sim("instrutor")]),
  aula("a4", 3, -1, 10, "divergente", [
    nao("aluno", "O instrutor não apareceu."),
    sim("instrutor"),
  ]),
  aula("a5", 2, -1, 9, "aguardando_validacao", [sim("instrutor")]),
  aula("a6", 2, 1, 9, "confirmada"),
  aula("a7", 1, 1, 11, "agendada"),
  aula("a8", 3, 2, 10, "confirmada"),
  aula("a9", 1, 4, 8, "agendada"),
];
const pacotes: Linha[] = PAC.map(([c, i, qtd, preco, forma, status, dias], n) => ({
  id: `p${n}`,
  empresa_id: V,
  negocio_id: `n${c}`,
  instrutor_id: `i${i}`,
  contato_id: `c${c}`,
  aulas: qtd,
  preco_total: preco,
  forma,
  status,
  cobranca_id: null,
  pago_em: status === "pago" ? iso(dias) : null,
  valido_ate: status === "pago" ? dataSo(180 + dias) : null,
  vendido_por: VENDEDORES[n % 2],
  criado_em: iso(dias),
  contato: { nome: contatos[c]!["nome"] },
  instrutor: { nome: instrutores[i]!["nome"] },
  marcadas: aulas.filter((a) => a["pacote_id"] === `p${n}`).map((a) => ({ status: a["status"] })),
}));
const repasse = (
  id: string,
  i: number,
  semanas: number,
  valores: number[],
  status: string,
): Linha => ({
  id,
  empresa_id: V,
  instrutor_id: `i${i}`,
  segunda: dataSo(S - 7 * semanas),
  valor: valores.reduce((t, v) => t + v, 0),
  status,
  pago_em: status === "pago" ? iso(S - 7 * semanas + 1, 10) : null,
  comprovante: status === "pago" ? "EXEMPLO-001" : null,
  instrutor: { nome: instrutores[i]!["nome"] },
  itens: valores.map((valor, n) => ({
    valor,
    aula: { id: `${id}-${n}`, inicio: iso(S - 7 * semanas - 5 + n, 9) },
  })),
});

const tabelas: Record<string, Linha[]> = {
  funis: [
    {
      id: "f1",
      nome: "Via Direta",
      empresa_id: V,
      modelo: "via_direta",
      ativo: true,
      ordem: 3,
      funil_etapas: etapas,
    },
  ],
  funil_etapas: etapas,
  contatos,
  negocios,
  instrutores,
  veiculos,
  disponibilidade,
  aulas,
  pacotes,
  negocio_historico: [
    {
      id: "h1",
      negocio_id: "n2",
      tipo: "nota",
      texto: "Prefere aulas à noite ou no sábado.",
      autor: VENDEDORES[0],
      criado_em: iso(-1, 15),
    },
    {
      id: "h2",
      negocio_id: "n2",
      tipo: "etapa",
      texto: "Novo para Em atendimento",
      autor: VENDEDORES[0],
      criado_em: iso(-1, 14),
    },
  ],
  instrutor_contato: instrutores.map((i, n) => ({
    instrutor_id: i["id"],
    telefone: `(00) 90000-10${n}0`,
    email: `instrutor${n}@exemplo.com`,
    cpf_cnpj: null,
    endereco: null,
  })),
  instrutor_pagamento: instrutores
    .slice(0, 3)
    .map((i, n) => ({ instrutor_id: i["id"], chave_pix: `instrutor${n}@exemplo.com` })),
  instrutor_documentos: documentos,
  tabela_pacotes: [
    [2, 220],
    [5, 500],
    [10, 900],
  ].map(([q, preco]) => ({
    id: `t${q}`,
    empresa_id: V,
    nome: `${q} aulas`,
    aulas: q,
    preco,
    validade_meses: 6,
    ativo: true,
  })),
  regras_repasse: [{ empresa_id: V, percentual_instrutor: 75, vigente_desde: iso(-60) }],
  repasses: [
    repasse("r1", 0, 1, [67.5, 67.5], "aprovado"),
    repasse("r2", 1, 1, [75, 75], "aberto"),
    repasse("r3", 0, 2, [67.5], "pago"),
  ],
  acessos: [
    [EU, "super", null],
    [VENDEDORES[0], "comercial", V],
    [VENDEDORES[1], "comercial", V],
    ["suporte@exemplo.com", "suporte", V],
    ["financeiro@exemplo.com", "financeiro", V],
  ].map(([email, perfil, empresa_id], n) => ({
    id: `ac${n}`,
    email,
    perfil,
    empresa_id,
    instrutor_id: null,
    contato_id: null,
    ativo: true,
    criado_em: iso(-30),
  })),
};

const empresas = [
  [V, "Via Direta"],
  ["soe", "SOE"],
  ["soe-sales", "SOE Sales"],
  ["studio-ufo", "Studio UFO"],
  ["viagemads", "ViagemAds"],
];
const cor = (cor_destaque: string, cor_texto_destaque: string) => ({
  cor_destaque,
  cor_texto_destaque,
});
const CORES: Record<string, unknown> = {
  [V]: cor("#59e1ce", "#101c32"),
  soe: cor("#c1e700", "#111111"),
  "soe-sales": cor("#1a32f0", "#ffffff"),
  "studio-ufo": cor("#111111", "#ffffff"),
  viagemads: cor("#ff6f00", "#031f41"),
};
const funcoes: Record<string, (p: Linha) => unknown> = {
  minhas_empresas: () =>
    empresas.map(([empresa_id, nome]) => ({
      empresa_id,
      nome,
      tipo: "propria",
      perfil: "super",
      marca: CORES[empresa_id!],
      modulos: empresa_id === V ? ["crm", "aulas"] : [],
    })),
  instrutores_com_pendencia: () => instrutores.slice(3).map((i) => ({ instrutor_id: i["id"] })),
  pendencias_instrutor: (p) =>
    Number(String(p["p"]).slice(1)) < 3
      ? []
      : ["documento:cnh", "documento:contrato", "entrevista", "veiculo", "chave_pix"],
  agenda_ocupada: (p) =>
    aulas
      .filter(
        (a) =>
          a["instrutor_id"] === p["p_instrutor"] &&
          a["inicio"] >= p["p_de"] &&
          a["inicio"] < p["p_ate"] &&
          a["status"] !== "cancelada",
      )
      .map((a) => ({ inicio: a["inicio"], fim: a["fim"] })),
  buscar_instrutores: (p) =>
    instrutores
      .slice(0, 3)
      .filter((i) =>
        String(p["p_categoria"])
          .split("+")
          .every((c) => i["categorias"].includes(c)),
      )
      .map((i, n) => ({
        ...i,
        no_bairro: i["bairros"].includes(p["p_bairro"]),
        proximo_livre: iso(n + 2, 9),
        veiculos: veiculos.filter((v) => v["instrutor_id"] === i["id"]),
      })),
  criar_funil: (p) => {
    const id = crypto.randomUUID();
    const novas = etapas
      .filter((e) => e["funil_id"] === "f1")
      .map((e) => ({ ...e, id: crypto.randomUUID(), funil_id: id }));
    tabelas["funil_etapas"]!.push(...novas);
    tabelas["funis"]!.push({
      id,
      nome: p["p_nome"],
      empresa_id: V,
      modelo: "via_direta",
      ativo: true,
      ordem: 3,
    });
    return id;
  },
  chave_telefone: (p) => String(p["t"] ?? "").replace(/\D/g, ""),
  minhas_aulas: () => [],
  meu_instrutor: () => null,
};

const AVISO = { message: "Demonstração: esta ação ainda não funciona com os dados fictícios." };

function consulta(tabela: string) {
  const GRAVA = ["negocios", "funis", "funil_etapas"].includes(tabela);
  let linhas = [...(tabelas[tabela] ?? [])];
  let acao = "",
    corpo: any = null,
    contar = false,
    unica = false;
  const ordens: [string, boolean][] = [];
  let faixa: [number, number] = [0, 9999];
  const filtra = (f: (l: Linha) => boolean) => ((linhas = linhas.filter(f)), q);
  const rodar = () => {
    if (acao && !GRAVA) return { data: null, error: AVISO };
    const T = tabelas[tabela]!;
    if (acao === "update") {
      for (const l of linhas) {
        Object.assign(l, corpo);
        if (tabela === "negocios" && corpo.etapa_id) {
          const e = etapas.find((x) => x["id"] === corpo.etapa_id)!;
          l["etapa"] = e;
          l["etapa_desde"] = new Date().toISOString();
          l["situacao"] = { aberta: "aberto", ganho: "ganho", perdido: "perdido" }[
            e["tipo"] as string
          ];
          if (e["tipo"] !== "perdido") l["motivo_perda"] = null;
          l["negocio_historico"].push({ tipo: "etapa", criado_em: new Date().toISOString() });
        }
      }
    }
    if (acao === "delete")
      for (const l of linhas) {
        const usado = negocios.some((n) => n["etapa_id"] === l["id"] || n["funil_id"] === l["id"]);
        if (usado) return { data: null, error: { message: "fk", code: "23503" } };
        T.splice(T.indexOf(l), 1);
      }
    if (acao === "upsert")
      linhas = (corpo as Linha[]).map((c) => {
        const velha = T.find((l) => l["id"] === c["id"]);
        if (velha) return Object.assign(velha, c);
        const nova = { chave: null, automatica: false, ...c };
        T.push(nova);
        return nova;
      });
    if (tabela === "funis")
      for (const l of linhas) l["funil_etapas"] = etapas.filter((e) => e["funil_id"] === l["id"]);
    for (const [c, asc] of [...ordens].reverse())
      linhas.sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (asc ? 1 : -1));
    linhas = linhas.slice(faixa[0], faixa[1] + 1);
    const copia = structuredClone(linhas);
    return {
      data: contar ? null : unica ? (copia[0] ?? null) : copia,
      count: linhas.length,
      error: null,
    };
  };
  const q: Linha = {
    select: (_c?: string, o?: Linha) => ((contar = o?.["head"] === true), q),
    eq: (c: string, v: unknown) => (c.includes(".") ? q : filtra((l) => l[c] === v)),
    neq: (c: string, v: unknown) => filtra((l) => l[c] !== v),
    in: (c: string, v: unknown[]) => filtra((l) => v.includes(l[c])),
    gte: (c: string, v: any) => filtra((l) => l[c] !== null && l[c] >= v),
    lte: (c: string, v: any) => filtra((l) => l[c] !== null && l[c] <= v),
    lt: (c: string, v: any) => filtra((l) => l[c] !== null && l[c] < v),
    order: (c: string, o?: Linha) => (
      o?.["referencedTable"] || ordens.push([c, o?.["ascending"] !== false]),
      q
    ),
    limit: (n: number, o?: Linha) => (o?.["referencedTable"] || (faixa = [0, n - 1]), q),
    range: (a: number, b: number) => ((faixa = [a, b]), q),
    single: () => ((unica = true), q),
    maybeSingle: () => ((unica = true), q),
    then: (ok: any, erro: any) =>
      new Promise((r) => setTimeout(() => r(rodar()), 60)).then(ok, erro),
  };
  for (const a of ["insert", "update", "upsert", "delete"])
    q[a] = (c: any) => ((acao = a), (corpo = c), q);
  return q;
}

const user = { id: "previa", email: EU };
export const supabase = {
  from: consulta,
  rpc: async (nome: string, p: Linha = {}) =>
    funcoes[nome] ? { data: funcoes[nome]!(p), error: null } : { data: null, error: AVISO },
  auth: {
    getUser: async () => ({ data: { user }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({ error: null }),
    signInWithPassword: async () => ({ error: null }),
    signUp: async () => ({ error: AVISO }),
    resetPasswordForEmail: async () => ({ error: AVISO }),
    updateUser: async () => ({ error: AVISO }),
  },
} as unknown as ReturnType<typeof createClient<Database>>;
