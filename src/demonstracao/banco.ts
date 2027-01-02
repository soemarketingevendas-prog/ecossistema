// DEMONSTRAÇÃO: no lugar do banco, dados inventados na memória do navegador.
// Só entra com VITE_DEMONSTRACAO=1 na montagem (ver vite.config.ts e vercel.json).
/* eslint-disable */
import type { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { chaveTelefone } from "@/modules/crm-rota/adaptadores/planilha";
import { idDe } from "@/modulos/base/regras/entrada";
import { travaDa } from "@/modulos/base/regras/implantacao";
import { perguntasDe } from "@/modulos/crm/regras/captacao";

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

/** ?perfil=aluno no endereço mostra o sistema como aquele perfil o vê. Vale até fechar a aba. */
const PERFIS = [
  "super",
  "admin",
  "comercial",
  "suporte",
  "financeiro",
  "instrutor",
  "aluno",
  "gestor_comercial",
  "trafego",
  "estrategista",
  "consultor",
  "gestor_crm",
  "socio",
  "supervisor",
  "cs",
  "social_media",
  "treinador",
];
function lerPerfil(): string {
  if (typeof window === "undefined") return "super";
  const pedido = new URLSearchParams(window.location.search).get("perfil") ?? "";
  if (PERFIS.includes(pedido)) sessionStorage.setItem("perfil", pedido);
  return sessionStorage.getItem("perfil") ?? "super";
}
const PERFIL = lerPerfil();
const INSTRUTOR = "i0";
const ALUNO = "c9";
const VENDEDORES = ["vendas1@exemplo.com", "vendas2@exemplo.com"];
// O vendedor da demonstração é o primeiro da lista: assim ele tem leads e vendas no próprio nome.
const PREVIA = "previa@exemplo.com";
const DE_SETOR: Record<string, string> = {
  cs: "cs@exemplo.com",
  social_media: "social@exemplo.com",
  treinador: "treinador@exemplo.com",
  trafego: "trafego@exemplo.com",
  supervisor: "supervisor@exemplo.com",
};
const EU = PERFIL === "comercial" ? VENDEDORES[0]! : (DE_SETOR[PERFIL] ?? PREVIA);
/** Dono do que não é dos cargos de setor. */
const DONO = DE_SETOR[PERFIL] ? PREVIA : EU;
const SETORES: Record<string, string[]> = {
  supervisor: ["sucesso", "treinamento"],
  consultor: ["comercial"],
};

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
const negocios: Linha[] = alunos.map(([nome, , , , chave, desde, contato], n) => {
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
              texto: `Novo lead para ${etapa["nome"]}`,
              autor: VENDEDORES[n % 2],
              criado_em: new Date(
                new Date(iso(desde - 2)).getTime() + (n * 17 + 5) * 60_000,
              ).toISOString(),
            },
          ],
    contato: contatos[n],
    titulo: nome,
    valor: ["aguardando_pagamento", "pago", "em_aulas", "concluido"].includes(chave) ? 500 : 0,
    prioridade: "media",
    campos: {},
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
const disponibilidade: Linha[] = instrutores.slice(0, 3).flatMap((i) =>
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
  {
    ...aula("a0", 2, S - 9, 9, "concluida", [sim("aluno"), sim("instrutor")]),
    repasse_itens: { repasse: { status: "pago" } },
  },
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
  aula("a10", 1, -1, 11, "cancelada"),
  aula("a11", 2, -2, 10, "falta_aluno"),
  aula("a12", 1, -1, 8, "divergente", [nao("aluno", "O carro quebrou."), sim("instrutor")]),
];
const bloqueios: Linha[] = [
  { id: "b1", instrutor_id: INSTRUTOR, inicio: iso(2, 12), fim: iso(2, 13), anotacao: null },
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
  get marcadas() {
    return aulas.filter((a) => a["pacote_id"] === `p${n}`).map((a) => ({ status: a["status"] }));
  },
}));
const repasse = (
  id: string,
  i: number,
  semanas: number,
  valores: number[],
  status: string,
  semSim = -1,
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
    aula: {
      id: `${id}-${n}`,
      inicio: iso(S - 7 * semanas - 5 + n, 9),
      validacoes: [n === semSim ? nao("aluno", "") : sim("aluno"), sim("instrutor")],
    },
  })),
});

// ---- SOE Sales: CRM, conversas e ligações ----
const S_ = "soe-sales";
const novasEtapas = (funil: string, lista: [string, string, string?][]) => {
  const novas = lista.map(([chave, nome, tipo = "aberta"], n) => ({
    id: `${funil}-${chave}`,
    chave,
    nome,
    ordem: n + 1,
    tipo,
    automatica: false,
    exige_data: chave === "retomar",
    funil_id: funil,
  }));
  etapas.push(...novas);
};
novasEtapas("sv", [
  ["novo", "Novo lead"],
  ["sem_resposta", "Nunca respondeu"],
  ["contato", "Contato e qualificação"],
  ["diagnostico", "Diagnóstico agendado"],
  ["proposta_agendar", "Proposta a agendar"],
  ["proposta_agendada", "Proposta agendada"],
  ["decisao", "Em decisão"],
  ["aceite", "Aceite e dados"],
  ["contrato", "Contrato"],
  ["retomar", "Retomar no futuro"],
  ["ganho", "Venda finalizada", "ganho"],
  ["perdido", "Venda perdida", "perdido"],
]);
novasEtapas("sp", [
  ["novo", "A contatar"],
  ["sem_resposta", "Nunca respondeu"],
  ["contato", "Em contato"],
  ["retomar", "Retomar no futuro"],
  ["ganho", "Qualificado", "ganho"],
  ["perdido", "Sem interesse", "perdido"],
]);
const etiquetas: Linha[] = [
  ["quente", "Quente", "Temperatura", "#B3261E"],
  ["morno", "Morno", "Temperatura", "#9A5B00"],
  ["frio", "Frio", "Temperatura", "#2F6FDE"],
  ["documentos", "Aguardando documentos", "Contrato", "#6B4FBB"],
  ["enviado", "Contrato enviado", "Contrato", "#0F766E"],
  ["cliente", "Cliente", "Relacionamento", "#2E7D32"],
].map(([id, nome, grupo, cor]) => ({ id: `t-${id}`, empresa_id: S_, nome, grupo, cor }));
// nome, cidade, etapa, valor, origem, etiqueta, dias desde a chegada, próximo contato, motivo
const CLIENTES: [string, string, string, number, string, string, number, number | null, string?][] =
  [
    ["Clínica Exemplo", "Uberaba/MG", "novo", 0, "Anúncio Meta", "", 0, 0],
    ["Mercado Modelo", "Franca/SP", "novo", 0, "Google", "", -1, 1],
    ["Academia Teste", "Goiânia/GO", "sem_resposta", 0, "Anúncio Meta", "frio", -6, -1],
    ["Pet Shop Amostra", "Recife/PE", "contato", 1200, "Indicação", "morno", -3, 0],
    ["Oficina Fictícia", "Curitiba/PR", "contato", 900, "Google", "quente", -4, 1],
    ["Escola Demo", "Campinas/SP", "diagnostico", 2400, "Anúncio Meta", "quente", -7, 1],
    ["Imobiliária Exemplo", "Goiânia/GO", "proposta_agendada", 3500, "Indicação", "quente", -9, 2],
    ["Restaurante Modelo", "Natal/RN", "decisao", 1800, "Instagram", "morno", -12, 0],
    ["Loja Amostra", "Uberaba/MG", "aceite", 2200, "Google", "documentos", -14, 1],
    ["Consultório Teste", "Brasília/DF", "contrato", 2800, "Anúncio Meta", "enviado", -16, null],
    ["Hotel Fictício", "Salvador/BA", "retomar", 4000, "Indicação", "frio", -20, 25],
    ["Construtora Demo", "Goiânia/GO", "ganho", 4800, "Indicação", "", -18, null],
    ["Ótica Exemplo", "Franca/SP", "ganho", 1900, "Anúncio Meta", "", -22, null],
    ["Padaria Teste", "Recife/PE", "perdido", 1500, "Google", "", -13, null, "Preço"],
    ["Salão Modelo", "Natal/RN", "perdido", 900, "Anúncio Meta", "", -11, null, "Sem resposta"],
    ["Farmácia Demo", "Brasília/DF", "perdido", 2100, "Instagram", "", -25, null, "Preço"],
  ];
const produtos: Linha[] = (
  [
    ["Plano Basic", 397],
    ["Plano Business", 497],
    ["Plano Scale", 697],
    ["Implantação", 497],
  ] as const
).map(([nome, preco], n) => ({ id: `pr${n}`, empresa_id: S_, nome, preco, ativo: true }));
const campos: Linha[] = [
  { chave: "atendentes", nome: "Número de atendentes", tipo: "numero", opcoes: null },
  { chave: "porte", nome: "Porte", tipo: "lista", opcoes: ["Pequeno", "Médio", "Grande"] },
].map((c, n) => ({ ...c, id: `cp${n}`, empresa_id: S_, alvo: "negocio", ordem: n + 1 }));
const funilChecklist: Linha[] = ["Contrato assinado", "Dados de cobrança conferidos"].map(
  (texto, n) => ({ id: `ck${n}`, funil_id: "sv", texto, ordem: n + 1 }),
);
const negocioProdutos: Linha[] = [];
const negocioChecklist: Linha[] = [{ negocio_id: "sn9", funil_id: "sv", item_id: "ck0" }];
const PERCURSO = ["novo", "contato", "diagnostico", "proposta_agendada", "decisao"];
const contatoEtiquetas: Linha[] = [];
CLIENTES.forEach(([nome, cidade, chave, valor, origem, etiqueta, chegou, proximo, motivo], n) => {
  const contato: Linha = {
    id: `sc${n}`,
    empresa_id: S_,
    nome,
    telefone: `(00) 90000-20${String(n).padStart(2, "0")}`,
    email: `cliente${n}@exemplo.com`,
    cidade,
    origem,
    observacao: null,
    responsavel: VENDEDORES[n % 2],
  };
  contatos.push(contato);
  if (etiqueta)
    contatoEtiquetas.push({
      empresa_id: S_,
      contato_id: contato["id"],
      etiqueta_id: `t-${etiqueta}`,
    });
  const etapa = etapas.find((e) => e["id"] === `sv-${chave}`)!;
  const nomes = PERCURSO.map((c) => etapas.find((e) => e["id"] === `sv-${c}`)!["nome"]);
  const ate = { perdido: 2 + (n % 3), ganho: 5 }[chave] ?? PERCURSO.indexOf(chave) + 1;
  const historico = nomes.slice(1, ate).map((nome, i) => `${nomes[i]} para ${nome}`);
  if (chave === "perdido") historico.push(`${nomes[ate - 1]} para Venda perdida: ${motivo}`);
  negocios.push({
    id: `sn${n}`,
    empresa_id: S_,
    contato_id: contato["id"],
    funil_id: "sv",
    etapa_id: etapa["id"],
    etapa,
    contato,
    titulo: nome,
    valor,
    prioridade: { quente: "alta", frio: "baixa" }[etiqueta] ?? "media",
    campos: {},
    responsavel: contato["responsavel"],
    situacao: { aberta: "aberto", ganho: "ganho", perdido: "perdido" }[etapa["tipo"] as string],
    motivo_perda: motivo ?? null,
    proximo_contato: proximo === null ? null : iso(proximo, proximo === 0 ? 23 : 10),
    etapa_desde: new Date(agora + (chegou / 2) * DIA).toISOString(),
    criado_em: new Date(agora + chegou * DIA - 3_600_000).toISOString(),
    fechado_em:
      etapa["tipo"] === "aberta" ? null : new Date(agora + (chegou / 2) * DIA).toISOString(),
    negocio_historico: historico.map((texto, i) => ({
      tipo: "etapa",
      texto,
      autor: contato["responsavel"],
      criado_em: iso(-1, 9 + i),
    })),
  });
});
const contatoDa = (n: number) => contatos.find((c) => c["id"] === `sc${n}`)!;
const canais: Linha[] = [
  {
    id: "k1",
    nome: "Comercial",
    numero: "(00) 90000-0001",
    situacao: "ligado",
    tipo: "whatsapp_qr",
  },
  { id: "k2", nome: "Ligações", numero: null, situacao: "desligado", usa_mensagens: false },
].map((c) => ({ usa_mensagens: true, usa_ligacoes: true, ...c, empresa_id: S_ }));
const minutos = (n: number) => new Date(agora - n * 60_000).toISOString();
const mensagens: Linha[] = [];
const conversas: Linha[] = (
  [
    [
      3,
      4,
      2,
      EU,
      [
        "e:Oi! Vi o anúncio de vocês.",
        "s:Oi! Que bom falar com você. Qual é o seu negócio?",
        "e:Tenho um pet shop e quero vender mais pelo WhatsApp.",
        "s:Perfeito. Posso marcar uma conversa de 30 minutos para entender melhor?",
        "a:",
        "e:Pode ser amanhã de manhã?",
      ],
    ],
    [0, 12, 1, null, ["e:Bom dia! Quanto custa o sistema?"]],
    [4, 38, 0, EU, ["s:Olá! Conseguiu ver o material?", "e:Vi sim, gostei bastante."]],
    [7, 95, 1, null, ["s:A proposta ficou clara?", "e:Ficou. Vou falar com meu sócio."]],
    [8, 300, 0, VENDEDORES[1]!, ["e:Mando os documentos hoje.", "s:Combinado, obrigado!"]],
    // Já comprou: é a que o Sucesso do cliente lê.
    [
      11,
      420,
      0,
      VENDEDORES[1]!,
      ["e:O sistema já está funcionando aqui.", "s:Que ótimo! Seja bem-vindo."],
    ],
  ] as [number, number, number, string | null, string[]][]
).map(([c, ha, naoLidas, atendente, falas], n) => {
  falas.forEach((f, i) => {
    const [lado, texto] = [f[0], f.slice(2)];
    mensagens.push({
      id: `m${n}-${i}`,
      conversa_id: `cv${n}`,
      direcao: lado === "s" ? "saida" : "entrada",
      tipo: lado === "a" ? "audio" : "texto",
      texto: texto || null,
      situacao: lado === "s" ? "lida" : "recebida",
      autor: lado === "s" ? EU : null,
      criado_em: minutos(ha + (falas.length - 1 - i) * 3),
    });
  });
  return {
    id: `cv${n}`,
    empresa_id: S_,
    canal_id: "k1",
    contato_id: `sc${c}`,
    contato: contatoDa(c),
    canal: canais[0],
    atendente,
    situacao: atendente ? "aberta" : "pendente",
    nao_lidas: naoLidas,
    ultima_mensagem_em: minutos(ha),
    // Espelha banco/46-supervisao-das-conversas.sql: espera quem escreveu por último.
    esperando_desde: falas.at(-1)![0] === "s" ? null : minutos(ha),
    criado_em: minutos(ha + falas.length * 3),
  };
});
const ligacoes: Linha[] = (
  [
    [5, "saida", "encerrada", 60, 312],
    [6, "entrada", "encerrada", 200, 95],
    [1, "entrada", "perdida", 420, 0],
  ] as [number, string, string, number, number][]
).map(([c, direcao, situacao, ha, seg], n) => ({
  id: `l${n}`,
  empresa_id: S_,
  contato_id: `sc${c}`,
  contato: contatoDa(c),
  canal_id: "k1",
  direcao,
  situacao,
  inicio: minutos(ha),
  atendida_em: seg ? minutos(ha) : null,
  fim: new Date(agora - ha * 60_000 + seg * 1000).toISOString(),
  autor: direcao === "saida" ? EU : null,
}));
/** Espelha banco/28-venda-com-responsaveis.sql. */
const partesDaVenda: Linha[] = [
  ["Implantação do CRM", PREVIA, 3],
  ["Treinamento", null, 7],
  ["Acompanhamento do cliente", PREVIA, 2],
].map(([nome, sugerido, prazo_dias], n) => ({
  id: `pv${n}`,
  empresa_id: S_,
  nome,
  sugerido,
  prazo_dias,
  ativo: true,
}));
const tarefas: Linha[] = (
  [
    ["Enviar proposta revisada", 7, -1, 10],
    ["Confirmar horário do diagnóstico", 5, 0, 23],
    ["Cobrar documentos", 8, 1, 9],
    ["Ligar para agradecer a compra", 11, -2, 15],
  ] as [string, number, number, number][]
).map(([titulo, c, dia, hora], n) => ({
  id: `ta${n}`,
  empresa_id: S_,
  titulo,
  contato_id: `sc${c}`,
  negocio_id: `sn${c}`,
  contato: contatoDa(c),
  vence_em: iso(dia, hora),
  responsavel: DONO,
  feita_em: n === 3 ? iso(-1) : null,
  parte_id: null,
  criado_em: iso(-3),
}));
// empresa, título, responsável, cliente, dia, hora
for (const [empresa_id, titulo, responsavel, contato_id, dia, hora] of [
  [V, "Ligar para saber das aulas", DE_SETOR["cs"], "c9", 1, 10],
  [V, "Treinar a equipe nova", DE_SETOR["treinador"], null, 2, 14],
  [V, "Publicar o vídeo da semana", DE_SETOR["social_media"], null, 1, 16],
  [V, "Revisar as campanhas", DE_SETOR["trafego"], null, 3, 9],
] as [string, string, string, string | null, number, number][])
  tarefas.push({
    id: `ta${tarefas.length}`,
    empresa_id,
    titulo,
    contato_id,
    contato: contatos.find((c) => c["id"] === contato_id) ?? null,
    vence_em: iso(dia, hora),
    responsavel,
    feita_em: null,
    parte_id: null,
    criado_em: iso(-3),
  });

// título, cliente, dia a partir da segunda, hora, responsável, local
const reunioes: Linha[] = (
  [
    ["Diagnóstico", 5, 0, 9, DONO, "https://meet.google.com/demonstracao"],
    ["Apresentação da proposta", 6, 2, 11, VENDEDORES[0]!, "https://meet.google.com/demonstracao"],
    ["Visita ao cliente", 10, 3, 14, DONO, "Rua Fictícia, 100"],
    ["Fechamento", 8, 4, 15, VENDEDORES[1]!, null],
  ] as [string, number, number, number, string, string | null][]
).map(([titulo, c, dia, hora, responsavel, local], n) => ({
  id: `ag${n}`,
  empresa_id: S_,
  titulo,
  contato_id: `sc${c}`,
  contato: contatoDa(c),
  inicio: iso(segundaAtual + dia, hora),
  fim: maisHora(iso(segundaAtual + dia, hora)),
  responsavel,
  local,
  observacao: null,
  realizada_em: null,
  criado_em: iso(-3),
}));

/** Faz o papel do "tempo real" do banco: avisa a tela quando algo muda. */
const ouvintes = new Map<Linha, () => void>();
const avisar = () => ouvintes.forEach((f) => f());
const depois = (ms: number, f: () => void) => setTimeout(() => (f(), avisar()), ms);
function chegaMensagem(conversa: string, texto: string) {
  const c = conversas.find((x) => x["id"] === conversa)!;
  const criado_em = new Date().toISOString();
  mensagens.push({
    id: crypto.randomUUID(),
    conversa_id: conversa,
    direcao: "entrada",
    tipo: "texto",
    texto,
    situacao: "recebida",
    autor: null,
    criado_em,
  });
  c["nao_lidas"] += 1;
  c["esperando_desde"] ??= criado_em;
  c["ultima_mensagem_em"] = criado_em;
}
const RESPOSTAS = ["Entendi, obrigado!", "Pode ser. Que horas?", "Perfeito, fico no aguardo."];
let resposta = 0;
let primeiraVez = true;
const arquivos = new Map<string, string>();
function whatsapp(p: Linha): Linha {
  if (p["acao"] === "anexar") return { caminho: crypto.randomUUID(), token: "demonstracao" };
  if (p["acao"] === "arquivo") {
    const m = mensagens.find((x) => x["id"] === p["mensagem"]);
    return { url: arquivos.get(m?.["arquivo"]) };
  }
  const canal = canais.find((c) => c["id"] === p["canal"]);
  const l = ligacoes.find((x) => x["id"] === p["ligacao"]);
  const instante = new Date().toISOString();
  if (p["acao"] === "conectar" && canal) {
    canal["situacao"] = "conectando";
    return { qr: "demonstracao" };
  }
  if (p["acao"] === "simular_leitura" && canal) {
    canal["situacao"] = "ligado";
    canal["numero"] ??= "(00) 90000-0002";
  }
  if (p["acao"] === "desconectar" && canal) canal["situacao"] = "desligado";
  if (p["acao"] === "ligar" || p["acao"] === "simular_chamada") {
    const saida = p["acao"] === "ligar";
    const nova: Linha = {
      id: crypto.randomUUID(),
      empresa_id: S_,
      contato_id: p["contato"],
      contato: contatos.find((c) => c["id"] === p["contato"]),
      canal_id: p["canal"],
      direcao: saida ? "saida" : "entrada",
      situacao: saida ? "chamando" : "tocando",
      inicio: instante,
      atendida_em: null,
      fim: null,
      autor: saida ? EU : null,
    };
    ligacoes.push(nova);
    if (saida)
      depois(2500, () => {
        if (nova["situacao"] !== "chamando") return;
        nova["situacao"] = "em_ligacao";
        nova["atendida_em"] = new Date().toISOString();
      });
  }
  if (l && p["acao"] === "atender")
    Object.assign(l, { situacao: "em_ligacao", atendida_em: instante, autor: EU });
  if (l && p["acao"] === "recusar") Object.assign(l, { situacao: "recusada", fim: instante });
  if (l && p["acao"] === "desligar")
    Object.assign(l, { situacao: l["atendida_em"] ? "encerrada" : "perdida", fim: instante });
  return {};
}

const regrasAula: Linha = {
  empresa_id: V,
  prazo_cancelar_horas: 24,
  prazo_remarcar_horas: 24,
  tardia_consome: true,
};
const pedidos: Linha[] = [
  {
    id: "pr1",
    aula_id: "a8",
    inicio: iso(4, 10),
    motivo: "Prova na faculdade.",
    situacao: "pendente",
    resposta: null,
    criado_em: iso(0, 8),
  },
];

const clienteNovo = (id: string, nome: string, pronto: boolean): Linha => ({
  id,
  nome,
  tipo: "cliente",
  ativa: true,
  empresa_modulos: [{ ativo: true }],
  funis: [{ ativo: true }],
  acessos: pronto ? [{ perfil: "admin", ativo: true }] : [],
  setores: [{ ativo: true, setor_membros: pronto ? [{ email: "diretor@exemplo.com" }] : [] }],
  canais: pronto ? [{ tipo: "whatsapp_qr", situacao: "ligado" }] : [],
  acessos_suporte: pronto
    ? []
    : [{ motivo: "Conferir a implantação", pedido_em: iso(-1), liberado_em: null }],
});

/** Um cadastro repetido de propósito, para mostrar "Juntar com outro". */
contatos.push({
  id: "sc-repetido",
  empresa_id: S_,
  nome: "Clínica Exemplo (formulário)",
  telefone: "(00) 90000-2099",
  email: "cliente0@exemplo.com",
  cidade: null,
  origem: "Meta",
  observacao: null,
  responsavel: VENDEDORES[0],
  repetido_de: "sc0",
});
const LGPD = {
  texto:
    "Exemplo: autorizo a empresa a guardar estes dados e a falar comigo por WhatsApp, telefone ou e-mail sobre este pedido.",
  politica: "https://example.com/privacidade",
  ofertas: "Quero receber novidades e ofertas.",
};
const lgpd: Record<string, Linha> = { [S_]: LGPD };
const envios: Linha[] = [
  {
    id: "ev1",
    empresa_id: S_,
    contato_id: "sc0",
    campanha: "Diagnóstico gratuito",
    gerou_card: true,
    nome: "Clínica Exemplo",
    telefone: "(00) 90000-2000",
    respostas: [{ pergunta: "Porte", resposta: "Pequeno" }],
    canal: "Meta",
    origem: { utm_source: "instagram", utm_campaign: "campanha-exemplo", aparelho: "celular" },
    aceite: LGPD.texto,
    politica: LGPD.politica,
    ofertas: null,
    criado_em: iso(0, 8),
  },
];
const investimentos: Linha[] = [];
const gerenciadores = new Map<string, string>();
const campanhas: Linha[] = [
  {
    id: "ca1",
    codigo: "exemplo",
    empresa_id: S_,
    nome: "Diagnóstico gratuito",
    oferta: "Diagnóstico gratuito do seu atendimento",
    funil_id: "sv",
    etapa_id: "sv-novo",
    produto_id: null,
    responsavel: VENDEDORES[0],
    fila: [
      { email: VENDEDORES[0], pausada: false, recebidos: 7, atende: true },
      { email: VENDEDORES[1], pausada: false, recebidos: 5, atende: true },
    ],
    vez: VENDEDORES[1],
    pagina: {
      titulo: "Diagnóstico gratuito do seu atendimento",
      subtitulo: "Em 30 minutos mostramos onde o seu atendimento perde clientes.",
      beneficios: ["Conversa de 30 minutos, sem custo", "Você sai com os três primeiros passos"],
      imagem: null,
      botao: "Quero o diagnóstico",
      whatsapp: true,
    },
    visitas: 148,
    cliques: 21,
    etiquetas: [],
    perguntas: [
      { campo: "email", obrigatoria: false },
      { campo: "cp1", obrigatoria: true },
    ],
    agradecimento: "Recebemos o seu pedido. Em breve falamos com você.",
    whatsapp: "5500900000000",
    ativa: true,
    leads: 12,
    vendas: 2,
    entradas: [
      {
        id: "en1",
        plataforma: "google",
        nome: "Google Ads",
        chave: "chave-de-exemplo",
        ativa: true,
        teste_em: "2026-12-27T13:00:00Z",
        ultimo_em: "2026-12-28T11:00:00Z",
        recebidos: 5,
        erro: null,
        erro_em: null,
      },
    ],
  },
];
const entradasDa = (id: unknown) =>
  campanhas.flatMap((c) => c["entradas"] as Linha[]).find((e) => e["id"] === id)!;

// Quem foi incluído em cada reunião (banco/70).
const reuniaoParticipantes: Linha[] = [];
// Quem foi incluído em cada atividade do quadro (banco/69).
const participantesDemo: Linha[] = [];
const tabelas: Record<string, Linha[]> = {
  // Contratos e ganhos (banco/73): a demonstração começa vazia.
  formas_de_ganho: [],
  contratos: [],
  contrato_pessoas: [],
  contrato_parcelas: [],
  fechamentos: [],
  ganhos: [],
  captacao_envios: envios,
  empresas: [
    clienteNovo("cl1", "Auto Escola Exemplo", true),
    clienteNovo("cl2", "CFC Modelo", false),
  ],
  setores: [],
  cargos: [],
  auditoria: [],
  erros: [],
  regras_aula: [regrasAula],
  pedidos_remarcacao: pedidos,
  etiquetas,
  produtos,
  campos,
  funil_checklist: funilChecklist,
  negocio_produtos: negocioProdutos,
  negocio_checklist: negocioChecklist,
  contato_etiquetas: contatoEtiquetas,
  canais,
  respostas_rapidas: [
    ["Boas-vindas", "Olá! Obrigado por chamar. Como posso ajudar?"],
    ["Horário", "Nosso atendimento é de segunda a sexta, das 8h às 18h."],
  ].map(([titulo, texto], n) => ({ id: `rr${n}`, empresa_id: S_, titulo, texto })),
  conversas,
  conversas_limites: [],
  automacoes_tempo: [],
  agentes_ia: [],
  automacoes: [
    {
      id: "au0",
      empresa_id: S_,
      nome: "Boas-vindas",
      tipo: "boas_vindas",
      texto: "Olá, {nome}! Recebemos o seu pedido e já vamos falar com você por aqui.",
      fluxo_id: null,
      campanhas: null,
      ativa: true,
    },
    {
      id: "au1",
      empresa_id: S_,
      nome: "Cliente chamou no WhatsApp",
      tipo: "primeira_mensagem",
      texto: null,
      fluxo_id: "fl0",
      campanhas: null,
      ativa: false,
    },
  ],
  /** Espelha banco/68-fluxo-ficticio.sql. */
  fluxos: [
    {
      id: "fl0",
      empresa_id: S_,
      nome: "Primeiro atendimento",
      passos: [
        { id: "p1", tipo: "mensagem", texto: "Oi, {nome}! Aqui é da SOE Sales.", vai: "p2" },
        {
          id: "p2",
          tipo: "pergunta",
          texto: "Como posso ajudar?",
          opcoes: [
            { texto: "Conhecer os planos", vai: "p3" },
            { texto: "Já sou cliente", vai: "p5" },
            { texto: "Falar com alguém", vai: "p6" },
          ],
        },
        { id: "p3", tipo: "ia", vai: "p4" },
        { id: "p4", tipo: "etapa", etapa: "sv-contato" },
        { id: "p5", tipo: "etiqueta", etiqueta: "t-cliente", vai: "p6" },
        { id: "p6", tipo: "pessoa" },
      ],
    },
  ],
  mensagens,
  ligacoes,
  tarefas,
  tarefa_participantes: participantesDemo,
  reuniao_participantes: reuniaoParticipantes,
  tarefa_comentarios: [],
  partes_da_venda: partesDaVenda,
  reunioes,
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
    { id: "sv", nome: "Vendas", empresa_id: S_, modelo: "venda", ativo: true, ordem: 1 },
    { id: "sp", nome: "Prospecção", empresa_id: S_, modelo: "prospeccao", ativo: true, ordem: 2 },
  ],
  funil_etapas: etapas,
  contatos,
  negocios,
  instrutores,
  veiculos,
  disponibilidade,
  bloqueios,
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
    [2, 220, "Essencial"],
    [5, 500, "Mais pedido"],
    [10, 900, "Completo"],
  ].map(([q, preco, nome]) => ({
    id: `t${q}`,
    empresa_id: V,
    nome,
    aulas: q,
    preco,
    validade_meses: 6,
    ativo: true,
  })),
  regras_repasse: [{ empresa_id: V, percentual_instrutor: 75, vigente_desde: iso(-60) }],
  repasses: [
    repasse("r1", 0, 1, [67.5, 67.5], "aprovado"),
    repasse("r2", 1, 1, [75, 75], "aberto", 1),
    repasse("r4", 2, 1, [67.5], "aberto"),
    repasse("r3", 0, 2, [67.5], "pago"),
  ],
  rota_pessoas: [],
  acessos: [
    [PREVIA, "super", null],
    [VENDEDORES[0], "comercial", V],
    [VENDEDORES[1], "comercial", V],
    ["suporte@exemplo.com", "suporte", V],
    ["financeiro@exemplo.com", "financeiro", V],
    ["gestor@exemplo.com", "gestor_comercial", V],
    ["trafego@exemplo.com", "trafego", V],
    ["estrategista@exemplo.com", "estrategista", V],
    ["consultor@exemplo.com", "consultor", V, iso(20), SETORES["consultor"]],
    ["consultor.antigo@exemplo.com", "consultor", V, iso(-2)],
    ["socio@exemplo.com", "socio", V],
    [DE_SETOR["cs"], "cs", V],
    [DE_SETOR["social_media"], "social_media", V],
    [DE_SETOR["treinador"], "treinador", V],
    [DE_SETOR["supervisor"], "supervisor", V, null, SETORES["supervisor"]],
  ].map(([email, perfil, empresa_id, vale_ate = null, setores = []], n) => ({
    id: `ac${n}`,
    email,
    perfil,
    empresa_id,
    instrutor_id: null,
    contato_id: null,
    ativo: true,
    vale_ate,
    setores,
    criado_em: iso(-30),
  })),
};

/** Só das empresas criadas na tela de entrada. */
const cores: Record<string, string> = {};
const logos: Record<string, string> = {};
const empresas = [
  [V, "Via Direta"],
  ["soe", "SOE"],
  ["soe-sales", "SOE Sales"],
  ["studio-ufo", "Studio UFO"],
  ["viagemads", "ViagemAds"],
  ["elevauto", "ElevAuto"],
  ["elevare", "Elevare"],
];

// ---- Clientes e CRMs ----
const MODULOS: Linha[] = [
  ["crm", "CRM", "Contatos, negócios, funis e tarefas", true],
  ["conversas", "Conversas", "WhatsApp e outros canais, com setores e transferência", true],
  ["agenda", "Agenda", "Profissionais, serviços e horários", false],
  ["followup", "Follow-up", "Mensagens automáticas de acompanhamento", false],
  ["anuncios", "Anúncios", "Resultado das contas de anúncio", false],
  ["aulas", "Aulas", "Instrutores, pacotes, aulas e repasse da Via Direta", true],
].map(([id, nome, descricao, pronto]) => ({ id, nome, descricao, pronto }));
const planos: Linha[] = (
  [
    ["Basic", 397],
    ["Business", 497],
    ["Scale", 697],
  ] as const
).map(([nome, mensalidade], n) => ({
  id: `pl${n}`,
  nome,
  mensalidade,
  setup: 497,
  max_usuarios: null,
  max_canais: null,
  max_mensagens: null,
  max_tokens_ia: null,
  modulos: ["crm", "conversas"],
  ativo: true,
}));
/** O limite só de uma empresa, por recurso. O consumo da demonstração é sempre zero. */
const cotasDemo: Record<string, Record<string, number>> = {};
const consumoDemo = (empresa: string, recurso: string) => {
  const plano = planos.find(
    (p) => p["id"] === crms.find((c) => c["id"] === empresa)?.["licenca"]?.["plano_id"],
  );
  const cota = cotasDemo[empresa]?.[recurso] ?? null;
  return { usado: 0, limite: cota ?? plano?.[`max_${recurso}`] ?? null, cota };
};
/** A ficha de implantação de cada cliente (banco/61): o que foi marcado à mão fica em "marcadas". */
const implantacoesDemo: Record<string, Linha> = {};
const SOZINHAS = [2, 3, 5, 9, 11, 12, 13];
const implantacaoDemo = (c: Linha): Linha => {
  const { marcadas, ...ficha } = (implantacoesDemo[c["id"]] ??= {
    responsavel: null,
    responsavel_cs: null,
    iniciada_em: iso(-12, 9),
    concluida_em: null,
    parada_motivo: null,
    liberado_ate: 1,
    liberado_motivo: null,
    formulario: null,
    parada_em: null,
    avancou_em: iso(-2, 9),
    treinamento: null,
    historico: [],
    marcadas: {},
  });
  // Aqui o sistema dá por feitas só as que dependem do cadastro: plano, direção com acesso e funil.
  const feitas = [
    c["licenca"] && c["modulos"].length ? 2 : 0,
    c["acessos"].some((a: Linha) => a["ativo"]) ? 3 : 0,
    5,
  ];
  return {
    empresa: c["id"],
    nome: c["nome"],
    ...ficha,
    etapas: Array.from({ length: 16 }, (_, k) => {
      const n = k + 1;
      const m = marcadas[n];
      const sozinha = SOZINHAS.includes(n);
      return {
        n,
        sozinha,
        situacao:
          m?.situacao === "nao_se_aplica"
            ? "nao_se_aplica"
            : sozinha
              ? feitas.includes(n)
                ? "feita"
                : "pendente"
              : (m?.situacao ?? "pendente"),
        nota: m?.nota ?? null,
        por: m?.por ?? null,
        em: m?.em ?? null,
      };
    }),
  };
};
/** O histórico da ficha (banco/64), do mais novo para o mais antigo. */
const anotarDemo = (empresa: string, tipo: string, texto: string) =>
  implantacoesDemo[empresa]!["historico"].unshift({
    tipo,
    texto,
    autor: EU,
    em: new Date().toISOString(),
  });
/** Guarda as respostas do formulário (banco/62), fecha o link e marca a etapa 1. */
function receberDemo(empresa: string, p: Linha, quem: string | null) {
  implantacaoDemo(crms.find((x) => x["id"] === empresa)!);
  const ficha = implantacoesDemo[empresa]!;
  const { extra, aceite, ...respostas } = p;
  ficha["formulario"] = {
    ...ficha["formulario"],
    respostas: {
      ...respostas,
      cnpj: String(respostas["cnpj"]).replace(/\W/g, ""),
      caminho: respostas["caminho"] || null,
      treinamento: respostas["treinamento"] || null,
    },
    enviado_em: new Date().toISOString(),
    preenchido_por: quem,
    ...(quem === null && { codigo: null }),
  };
  ficha["marcadas"][1] = {
    situacao: "feita",
    nota: quem ? "Respostas preenchidas pela equipe" : "Pelo formulário do cliente",
    por: quem ?? "formulário do cliente",
    em: new Date().toISOString(),
  };
}
const empresaDoLinkDemo = (codigo: string) =>
  Object.keys(implantacoesDemo).find(
    (e) => implantacoesDemo[e]!["formulario"]?.["codigo"] === codigo,
  );
const semValores = (l: Linha | null) => {
  if (!l) return null;
  const { mensalidade, adicionais, setup, ...resto } = l;
  return resto;
};
const crmNovo = (
  id: string,
  nome: string,
  marca: string,
  modulos: string[],
  admins: string[],
  licenca: Linha | null,
): Linha => ({
  id,
  nome,
  tipo: id === marca ? "propria" : "cliente",
  ativa: true,
  marca,
  marca_nome: empresas.find(([m]) => m === marca)?.[1],
  modulos,
  canais: 0,
  acessos: admins.map((email) => ({ email, perfil: "admin", ativo: true })),
  licenca,
});
const crms: Linha[] = [
  ...empresas.map(([id, nome]) =>
    crmNovo(id!, nome!, id!, id === V ? ["crm", "aulas"] : ["crm"], [], null),
  ),
  crmNovo("cl1", "Auto Escola Exemplo", "soe", ["crm", "conversas"], ["diretor@exemplo.com"], {
    plano_id: "pl1",
    mensalidade: 497,
    adicionais: 0,
    setup: 497,
    usuarios_extra: 0,
    canais_extra: 0,
    primeiro_vencimento: dataSo(-40),
    teste_ate: null,
    contato: "Pessoa Fictícia",
    documento: null,
    telefone: null,
    email: null,
  }),
  crmNovo("cl2", "CFC Modelo", "soe", ["crm"], ["dona@exemplo.com"], null),
];
const cobrancas: Linha[] = [];
const cobrar = (empresa_id: string, descricao: string, valor: number, vence_em: string) =>
  void cobrancas.push({
    id: crypto.randomUUID(),
    empresa_id,
    descricao,
    valor,
    vence_em,
    paga_em: null,
    forma: null,
    cancelada_em: null,
    motivo: null,
  });
cobrar("cl1", "Implantação", 497, dataSo(-40));
Object.assign(cobrancas[0]!, { paga_em: dataSo(-40), forma: "pix" });
cobrar("cl1", "Mensalidade anterior", 497, dataSo(-40));
for (const [id] of empresas) {
  const empresa_id = `pd-${id}`;
  const funil = `fn-${empresa_id}`;
  tabelas["funis"]!.push({
    id: funil,
    nome: "Venda",
    empresa_id,
    modelo: "venda",
    ativo: true,
    ordem: 1,
  });
  tabelas["funil_etapas"]!.push(
    ...etapas
      .filter((e) => e["funil_id"] === "sv")
      .map((e) => ({ ...e, id: `${empresa_id}-${e["id"]}`, funil_id: funil })),
  );
  for (const nome of ["Comercial", "Financeiro", "Implantação"])
    tabelas["setores"]!.push({ id: crypto.randomUUID(), empresa_id, nome, ativo: true });
  for (const [nome, cor] of [
    ["Quente", "#B3261E"],
    ["Morno", "#9A5B00"],
    ["Frio", "#2F6FDE"],
  ])
    etiquetas.push({ id: crypto.randomUUID(), empresa_id, nome, cor, grupo: "Temperatura" });
}
const compras = (empresa: string): { contato: string; id: string; valor: number; em: string }[] =>
  empresa === V
    ? pacotes
        .filter((x) => x["status"] === "pago")
        .map((x) => ({
          contato: x["contato_id"],
          id: x["negocio_id"],
          valor: x["preco_total"],
          em: x["pago_em"],
        }))
    : negocios
        .filter(
          (n) => n["empresa_id"] === empresa && n["funil_id"] !== "sp" && n["situacao"] === "ganho",
        )
        .map((n) => ({
          contato: n["contato_id"],
          id: n["id"],
          valor: n["valor"],
          em: n["fechado_em"],
        }));
// Entradas da equipe no CRM de cliente (banco/66): a demonstração guarda só enquanto a página fica aberta.
const entradasDemo: Linha[] = [];
function entrarDemo(empresa: string, motivo: string, tipo: "livre" | "pedido") {
  if (String(motivo).trim().length < 5)
    throw new Error("Escreva o motivo da entrada, com 5 a 500 letras");
  entradasDemo.push({
    id: entradasDemo.length + 1,
    empresa_id: empresa,
    cliente: crms.find((c) => c["id"] === empresa)?.["nome"] ?? empresa,
    autor: EU,
    motivo: String(motivo).trim(),
    tipo,
    situacao: tipo === "livre" ? "aberta" : "pendente",
    criado_em: new Date().toISOString(),
    respondido_por: null,
    respondido_em: null,
    vale_ate: tipo === "livre" ? new Date(Date.now() + 86_400_000).toISOString() : null,
  });
}
const funcoes: Record<string, (p: Linha) => unknown> = {
  /** Espelham banco/13-regras-dos-setores.sql. */
  clientes_da_empresa: (p) => {
    const dela = compras(p["p_empresa"]);
    return contatos
      .filter((c) => dela.some((x) => x.contato === c["id"]))
      .map(({ id, nome, telefone, email, cidade }) => {
        const primeira_compra = dela
          .filter((x) => x.contato === id)
          .map((x) => x.em)
          .sort()[0]!;
        const feitos = [
          ...tarefas.filter((t) => t["contato_id"] === id).map((t) => t["feita_em"]),
          ...reunioes.filter((r) => r["contato_id"] === id).map((r) => r["realizada_em"]),
        ].filter(Boolean);
        const ultimo_contato = [primeira_compra, ...feitos].sort().at(-1)!;
        const partes = tarefas
          .filter((t) => t["contato_id"] === id && t["parte_id"])
          .map((t) => ({
            parte: t["parte_id"],
            nome: partesDaVenda.find((x) => x["id"] === t["parte_id"])?.["nome"],
            negocio: t["negocio_id"],
            responsavel: t["responsavel"],
            feita_em: t["feita_em"],
          }));
        return { id, nome, telefone, email, cidade, primeira_compra, ultimo_contato, partes };
      })
      .sort((a, b) => a["nome"].localeCompare(b["nome"]));
  },
  quem_pode_cuidar: () => [
    { email: PREVIA, perfil: "super" },
    ...VENDEDORES.map((email) => ({ email, perfil: "comercial" })),
    { email: DE_SETOR["treinador"], perfil: "treinador" },
  ],
  definir_responsaveis: (p) => {
    const n = negocios.find((x) => x["id"] === p["p_negocio"])!;
    const lista = p["p_partes"] as { parte: string; responsavel: string }[];
    for (const t of tarefas.filter((x) => x["negocio_id"] === n["id"] && x["parte_id"]))
      if (!lista.some((x) => x.parte === t["parte_id"])) tarefas.splice(tarefas.indexOf(t), 1);
    for (const { parte, responsavel } of lista) {
      const t = tarefas.find((x) => x["negocio_id"] === n["id"] && x["parte_id"] === parte);
      const { nome, prazo_dias } = partesDaVenda.find((x) => x["id"] === parte)!;
      if (t) t["responsavel"] = responsavel;
      else
        tarefas.push({
          id: crypto.randomUUID(),
          empresa_id: n["empresa_id"],
          titulo: `${nome}: ${n["contato"]["nome"]}`,
          contato_id: n["contato_id"],
          negocio_id: n["id"],
          parte_id: parte,
          contato: n["contato"],
          vence_em: iso(prazo_dias),
          responsavel,
          feita_em: null,
          criado_em: new Date().toISOString(),
        });
    }
    return null;
  },
  ganhar_venda: (p) => {
    const n = negocios.find((x) => x["id"] === p["p_negocio"])!;
    const e = etapas.find((x) => x["id"] === p["p_etapa"])!;
    n["negocio_historico"].push({
      tipo: "etapa",
      texto: `${n["etapa"]["nome"]} para ${e["nome"]}`,
      autor: EU,
      criado_em: new Date().toISOString(),
    });
    const agoraMesmo = new Date().toISOString();
    Object.assign(n, {
      etapa_id: e["id"],
      etapa: e,
      situacao: "ganho",
      etapa_desde: agoraMesmo,
      fechado_em: agoraMesmo,
    });
    return funcoes["definir_responsaveis"]!(p);
  },
  equipe_do_setor: (p) =>
    (tabelas["acessos"] ?? [])
      .filter((a) => a["empresa_id"] === p["p_empresa"])
      .flatMap((a) =>
        (a["perfil"] === "supervisor"
          ? a["setores"]
          : [
              { cs: "sucesso", treinador: "treinamento", trafego: "marketing" }[
                a["perfil"] as string
              ] ?? (a["perfil"] === "social_media" ? "marketing" : null),
            ]
        )
          .filter((s: string | null) =>
            PERFIL === "supervisor" ? SETORES["supervisor"]!.includes(s ?? "") : s,
          )
          .map((setor: string) => ({ email: a["email"], setor })),
      ),
  /** Espelha banco/10-totais.sql. */
  totais_da_empresa: (p) => {
    const da = (l: Linha) => l["empresa_id"] === p["p_empresa"];
    const no = (em: string | null) => em !== null && em >= p["p_de"] && em < p["p_ate"];
    const todos = negocios.filter((n) => da(n) && n["funil_id"] !== "sp");
    const novos = todos.filter((n) => no(n["criado_em"]));
    const vendas = compras(p["p_empresa"]);
    const doPeriodo = vendas.filter((v) => no(v.em));
    const limite = new Date(agora - 5 * DIA).toISOString();
    const hoje = new Date().toISOString();
    const parados = todos.filter(
      (n) =>
        n["situacao"] === "aberto" &&
        [
          n["criado_em"],
          n["etapa_desde"],
          ...n["negocio_historico"].map((h: Linha) => h["criado_em"]),
        ].every((d) => d <= limite) &&
        (!n["proximo_contato"] || n["proximo_contato"] <= hoje),
    );
    const linha = (grupo: string, nome: string, total: number, valor: number | null = null) => ({
      grupo,
      nome,
      total,
      valor,
    });
    const nomes = (de: (n: Linha) => string) => [...new Set(novos.map(de))];
    const origem = (n: Linha) => {
      const o = n["contato"]["origem"];
      if (!o) return "Sem origem";
      const quantos = contatos.filter((c) => da(c) && c["origem"] === o).length;
      return quantos >= (PERFIL === "consultor" ? 5 : 2) ? o : "Outras";
    };
    const etapa = (n: Linha) => n["etapa"]["nome"];
    const linhas = [
      linha("leads", "", novos.length),
      ...nomes(origem).map((o) => linha("origem", o, novos.filter((n) => origem(n) === o).length)),
      ...nomes(etapa).map((e) => {
        const dela = novos.filter((n) => etapa(n) === e);
        return linha("etapa", e, dela.length, dela[0]!["etapa"]["ordem"]);
      }),
      linha("compraram", "", novos.filter((n) => vendas.some((v) => v.id === n["id"])).length),
      linha(
        "vendas",
        "",
        doPeriodo.length,
        doPeriodo.reduce((t, v) => t + v.valor, 0),
      ),
      linha("parados", "", parados.length),
      linha(
        "reunioes",
        "",
        reunioes.filter((r) => da(r) && no(r["inicio"]) && r["inicio"] < hoje).length,
      ),
    ];
    if (["trafego", "social_media"].includes(PERFIL))
      return linhas.filter((l) => l.grupo === "leads" || l.grupo === "origem");
    // O consultor da demonstração tem só o Comercial.
    if (PERFIL === "consultor")
      return linhas
        .filter((l) => l.grupo !== "origem")
        .map((l) => (l.grupo === "vendas" ? { ...l, valor: null } : l));
    return linhas;
  },
  ve_rota: () => PERFIL === "super" || PERFIL === "gestor_crm",
  minhas_empresas: () =>
    empresas
      .filter(
        ([id]) =>
          PERFIL === "super" ||
          id === V ||
          PERFIL === "gestor_crm" ||
          (id === S_ &&
            [
              "admin",
              "socio",
              "financeiro",
              "gestor_comercial",
              "comercial",
              "cs",
              "trafego",
              "estrategista",
            ].includes(PERFIL)),
      )
      .map(([empresa_id, nome]) => ({
        empresa_id,
        nome,
        tipo: "propria",
        perfil: PERFIL,
        setores: SETORES[PERFIL] ?? [],
        marca: cores[empresa_id!]
          ? { id: empresa_id, cor_destaque: cores[empresa_id!], logo: logos[empresa_id!] ?? null }
          : null,
        modulos: empresa_id === V ? ["crm", "aulas", "conversas"] : ["crm", "conversas"],
      })),
  instrutores_com_pendencia: () => instrutores.slice(3).map((i) => ({ instrutor_id: i["id"] })),
  pendencias_instrutor: (p) =>
    Number(String(p["p"]).slice(1)) < 3
      ? []
      : ["documento:cnh", "documento:contrato", "entrevista", "veiculo", "chave_pix"],
  agenda_ocupada: (p) =>
    [
      ...bloqueios,
      ...aulas.filter((a) =>
        ["agendada", "confirmada", "aguardando_validacao", "concluida"].includes(a["status"]),
      ),
    ]
      .filter(
        (a) =>
          a["instrutor_id"] === p["p_instrutor"] &&
          a["inicio"] < p["p_ate"] &&
          a["fim"] > p["p_de"],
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
  painel_crms: () => ({
    crms: crms.map((c) => ({
      ...c,
      usuarios: new Set(c["acessos"].filter((a: Linha) => a["ativo"]).map((a: Linha) => a["email"]))
        .size,
      atrasado: cobrancas.some(
        (k) =>
          k["empresa_id"] === c["id"] &&
          !k["paga_em"] &&
          !k["cancelada_em"] &&
          k["vence_em"] < dataSo(0),
      ),
      licenca: PERFIL === "gestor_crm" ? semValores(c["licenca"]) : c["licenca"],
    })),
    planos: PERFIL === "gestor_crm" ? planos.map(semValores) : planos,
    padroes: empresas.map(([id, nome]) => ({ id: `pd-${id}`, marca: id, marca_nome: nome })),
    modulos: MODULOS,
  }),
  criar_empresa_do_grupo: ({ p_nome, p_cor }) => {
    const id = idDe(p_nome);
    empresas.push([id, p_nome]);
    cores[id] = p_cor;
    return id;
  },
  /** Espelham banco/23-editar-empresa-e-conversas-do-cs.sql. */
  editar_empresa_do_grupo: ({ p_empresa, p_nome, p_cor, p_logo }) => {
    empresas.find(([id]) => id === p_empresa)![1] = p_nome;
    if (p_cor) cores[p_empresa] = p_cor;
    if (p_logo !== null) logos[p_empresa] = p_logo;
  },
  ativar_empresa_do_grupo: ({ p_empresa, p_ativa }) => {
    const desativadas = tabelas["empresas"]!;
    if (p_ativa) {
      const [e] = desativadas.splice(
        desativadas.findIndex((x) => x["id"] === p_empresa),
        1,
      );
      empresas.push([e!["id"], e!["nome"]]);
      return;
    }
    if (crms.some((c) => c["marca"] === p_empresa && c["ativa"]))
      throw new Error("Suspenda antes os clientes ativos desta empresa em Clientes e CRMs");
    const [e] = empresas.splice(
      empresas.findIndex(([id]) => id === p_empresa),
      1,
    );
    desativadas.push({ id: e![0], nome: e![1], tipo: "propria", ativa: false });
  },
  excluir_empresa_do_grupo: ({ p_empresa, p_nome }) => {
    const i = empresas.findIndex(([id]) => id === p_empresa);
    if (p_nome.trim().toLowerCase() !== empresas[i]![1]!.toLowerCase())
      throw new Error("Digite o nome da empresa para confirmar");
    if (crms.some((c) => c["marca"] === p_empresa))
      throw new Error(
        "Esta empresa já tem clientes, vendas ou outros registros. Desative em vez de excluir",
      );
    empresas.splice(i, 1);
  },
  criar_crm: ({ p }) => {
    const id = crypto.randomUUID();
    const plano = planos.find((x) => x["id"] === p["plano"])!;
    const setup = p["setup"] ?? plano["setup"];
    crms.push(
      crmNovo(id, p["nome"], p["marca"], p["modulos"], [p["admin"]], {
        ...p,
        plano_id: p["plano"],
        mensalidade: p["mensalidade"] ?? plano["mensalidade"],
        adicionais: p["adicionais"] ?? 0,
        setup,
      }),
    );
    if (setup > 0) cobrar(id, "Implantação", setup, p["primeiro_vencimento"]);
    return id;
  },
  salvar_licenca: ({ p_empresa, p }) => {
    const c = crms.find((x) => x["id"] === p_empresa)!;
    c["nome"] = p["nome"];
    if (!c["licenca"] && p["setup"] > 0)
      cobrar(p_empresa, "Implantação", p["setup"], p["primeiro_vencimento"]);
    c["licenca"] = { ...c["licenca"], ...p, plano_id: p["plano"] };
  },
  ligar_modulo_crm: ({ p_empresa, p_modulo, p_ativo }) => {
    const c = crms.find((x) => x["id"] === p_empresa)!;
    c["modulos"] = c["modulos"]
      .filter((m: string) => m !== p_modulo)
      .concat(p_ativo ? p_modulo : []);
  },
  suspender_crm: ({ p_empresa, p_suspender }) => {
    crms.find((x) => x["id"] === p_empresa)!["ativa"] = !p_suspender;
  },
  acessos_do_crm: ({ p_empresa }) =>
    structuredClone(crms.find((x) => x["id"] === p_empresa)!["acessos"]),
  mudar_acesso_crm: ({ p_empresa, p_email, p_perfil, p_ativo }) => {
    const l = crms.find((x) => x["id"] === p_empresa)!["acessos"];
    const velho = l.find((a: Linha) => a["email"] === p_email && a["perfil"] === p_perfil);
    if (velho) velho["ativo"] = p_ativo;
    else l.push({ email: p_email, perfil: p_perfil, ativo: true });
  },
  salvar_plano: ({ p }) => {
    const velho = planos.find((x) => x["id"] === p["id"]);
    if (velho) Object.assign(velho, p);
    else planos.push({ ...p, id: crypto.randomUUID() });
  },
  consumo_dos_crms: () =>
    Object.fromEntries(
      crms.map((c) => [
        c["id"],
        {
          mensagens: consumoDemo(c["id"], "mensagens"),
          tokens_ia: consumoDemo(c["id"], "tokens_ia"),
        },
      ]),
    ),
  implantacoes_painel: () => ({
    implantacoes: crms.filter((c) => c["tipo"] === "cliente" && c["ativa"]).map(implantacaoDemo),
    pessoas: [PREVIA, "cs@exemplo.com", "implantador@exemplo.com"],
    libera: true,
  }),
  minha_implantacao: ({ p_empresa }) => {
    const c = crms.find((x) => x["id"] === p_empresa && x["tipo"] === "cliente");
    if (!c) return null;
    const i = implantacaoDemo(c);
    const f = i["formulario"];
    return {
      concluida_em: i["concluida_em"],
      etapas: i["etapas"].map(({ n, sozinha, situacao }: Linha) => ({ n, sozinha, situacao })),
      formulario: f && { respostas: f["respostas"], enviado_em: f["enviado_em"] },
    };
  },
  gerar_link_implantacao: ({ p_empresa }) => {
    implantacaoDemo(crms.find((x) => x["id"] === p_empresa)!);
    const ficha = implantacoesDemo[p_empresa]!;
    const codigo = `demo${p_empresa}${Date.now()}`;
    ficha["formulario"] = {
      respostas: null,
      enviado_em: null,
      preenchido_por: null,
      ...ficha["formulario"],
      codigo,
      vence_em: iso(14, 9),
    };
    return codigo;
  },
  salvar_respostas_implantacao: ({ p_empresa, p }) => receberDemo(p_empresa, p, EU),
  definir_participantes: ({ p_reuniao, p_emails }) => {
    const r = reunioes.find((x) => x["id"] === p_reuniao);
    if (!r) throw new Error("Sem permissão");
    const equipe = new Set([EU, DONO, ...VENDEDORES]);
    const antes = reuniaoParticipantes.filter((p) => p["reuniao_id"] === p_reuniao);
    for (const p of antes) reuniaoParticipantes.splice(reuniaoParticipantes.indexOf(p), 1);
    for (const email of [...new Set(p_emails as string[])])
      if (email !== r["responsavel"])
        reuniaoParticipantes.push(
          antes.find((p) => p["email"] === email) ?? {
            reuniao_id: p_reuniao,
            empresa_id: r["empresa_id"],
            email,
            de_fora: !equipe.has(email),
            visto_em: null,
          },
        );
  },
  sair_da_reuniao: ({ p_reuniao }) => {
    const i = reuniaoParticipantes.findIndex(
      (p) => p["reuniao_id"] === p_reuniao && p["email"] === EU,
    );
    if (i >= 0) reuniaoParticipantes.splice(i, 1);
  },
  ver_reuniao: ({ p_reuniao }) => {
    for (const p of reuniaoParticipantes)
      if (p["reuniao_id"] === p_reuniao && p["email"] === EU)
        p["visto_em"] = new Date().toISOString();
  },
  participar_da_tarefa: ({ p_tarefa, p_email, p_entra }) => {
    const t = tarefas.find((x) => x["id"] === p_tarefa);
    if (!t) throw new Error("Sem permissão");
    const i = participantesDemo.findIndex(
      (p) => p["tarefa_id"] === p_tarefa && p["email"] === p_email,
    );
    if (i >= 0) participantesDemo.splice(i, 1);
    if (p_entra)
      participantesDemo.push({
        tarefa_id: p_tarefa,
        empresa_id: t["empresa_id"],
        email: p_email,
      });
  },
  equipe_da_tarefa: () => [...new Set([EU, DONO, ...VENDEDORES])].sort(),
  minha_entrada: ({ p_empresa }) => {
    const u = entradasDemo.filter((e) => e["empresa_id"] === p_empresa && e["autor"] === EU).at(-1);
    if (!u) return null;
    return u["situacao"] === "pendente" || u["situacao"] === "negada" ? u["situacao"] : "valendo";
  },
  entrar_no_cliente: ({ p_empresa, p_motivo }) => void entrarDemo(p_empresa, p_motivo, "livre"),
  pedir_entrada: ({ p_empresa, p_motivo }) => void entrarDemo(p_empresa, p_motivo, "pedido"),
  responder_entrada: ({ p_id, p_aprova }) => {
    const e = entradasDemo.find((x) => x["id"] === p_id && x["situacao"] === "pendente");
    if (!e) throw new Error("Pedido não encontrado");
    Object.assign(e, {
      situacao: p_aprova ? "aprovada" : "negada",
      respondido_por: EU,
      respondido_em: new Date().toISOString(),
      vale_ate: p_aprova ? new Date(Date.now() + 86_400_000).toISOString() : null,
    });
  },
  // Cópias: a tela compara a resposta nova com a anterior, e a mesma linha alterada pareceria igual.
  pedidos_de_entrada: ({ p_empresa }) =>
    entradasDemo
      .filter((e) => e["empresa_id"] === p_empresa && e["tipo"] === "pedido")
      .map((e) => ({ ...e }))
      .reverse(),
  entradas_registro: () => entradasDemo.map((e) => ({ ...e })).reverse(),
  agendar_treinamento: ({ p_empresa, p_inicio, p_minutos, p_quem }) => {
    implantacaoDemo(crms.find((x) => x["id"] === p_empresa)!);
    if (new Date(p_inicio) < new Date())
      throw new Error("Escolha um dia e uma hora que ainda não passaram");
    implantacoesDemo[p_empresa]!["treinamento"] = {
      inicio: p_inicio,
      fim: new Date(new Date(p_inicio).getTime() + p_minutos * 60_000).toISOString(),
      responsavel: p_quem,
      realizada_em: null,
    };
    anotarDemo(p_empresa, "treinamento", `Treinamento agendado, com ${p_quem}`);
  },
  formulario_implantacao: ({ p_codigo }) => {
    const empresa = empresaDoLinkDemo(p_codigo);
    if (!empresa) return null;
    return {
      empresa: crms.find((c) => c["id"] === empresa)!["nome"],
      gestora: "SOE Sales",
      marca: "soe-sales",
      cor: null,
      logo: null,
      texto: "Autorizo a SOE Sales a usar estes dados para configurar e manter o CRM contratado.",
      politica: null,
      situacao: "aberto",
    };
  },
  enviar_formulario_implantacao: ({ p_codigo, p }) => {
    const empresa = empresaDoLinkDemo(p_codigo);
    if (!empresa) throw new Error("Este link não vale mais");
    receberDemo(empresa, p, null);
  },
  marcar_etapa: ({ p_empresa, p_numero, p_situacao, p_nota }) => {
    const i = implantacaoDemo(crms.find((x) => x["id"] === p_empresa)!);
    const ficha = implantacoesDemo[p_empresa]!;
    if (p_situacao === "pendente") delete ficha["marcadas"][p_numero];
    else {
      if (p_situacao === "feita" && SOZINHAS.includes(p_numero))
        throw new Error("Esta etapa o sistema confere sozinho");
      const trava = travaDa(i as never, p_numero);
      if (trava) throw new Error(trava);
      ficha["marcadas"][p_numero] = {
        situacao: p_situacao,
        nota: p_nota,
        por: EU,
        em: new Date().toISOString(),
      };
    }
    anotarDemo(
      p_empresa,
      "etapa",
      p_situacao === "pendente"
        ? `Etapa ${p_numero} reaberta`
        : `Etapa ${p_numero} ${p_situacao === "feita" ? "feita" : 'marcada "não se aplica"'}`,
    );
    if (p_situacao !== "pendente") ficha["avancou_em"] = new Date().toISOString();
    if (p_numero === 16) {
      ficha["concluida_em"] = p_situacao === "feita" ? new Date().toISOString() : null;
      if (p_situacao === "feita") ficha["parada_motivo"] = null;
    }
  },
  salvar_implantacao: ({ p_empresa, p }) => {
    implantacaoDemo(crms.find((x) => x["id"] === p_empresa)!);
    Object.assign(implantacoesDemo[p_empresa]!, p);
  },
  liberar_grupo: ({ p_empresa, p_grupo, p_motivo }) => {
    implantacaoDemo(crms.find((x) => x["id"] === p_empresa)!);
    Object.assign(implantacoesDemo[p_empresa]!, {
      liberado_ate: p_grupo,
      liberado_motivo: p_grupo > 1 ? p_motivo : null,
    });
  },
  salvar_cota: ({ p_empresa, p_recurso, p_limite }) => {
    const da = (cotasDemo[p_empresa] ??= {});
    if (p_limite == null) delete da[p_recurso];
    else da[p_recurso] = p_limite;
  },
  cotas_da: ({ p_empresa }) =>
    ["mensagens", "disparos", "tokens_ia"].map((recurso) => ({
      recurso,
      limite: consumoDemo(p_empresa, recurso).limite,
      usado: 0,
    })),
  cobrancas_dos_crms: ({ p_mes, p_empresa }) => {
    const mes = String(p_mes).slice(0, 7);
    const aberta = (c: Linha) => !c["paga_em"] && !c["cancelada_em"];
    return structuredClone(
      cobrancas
        .filter((c) =>
          p_empresa
            ? c["empresa_id"] === p_empresa
            : (aberta(c) && c["vence_em"].slice(0, 7) <= mes) ||
              c["vence_em"].startsWith(mes) ||
              c["paga_em"]?.startsWith(mes),
        )
        .sort((a, b) => (a["vence_em"] < b["vence_em"] ? 1 : -1)),
    );
  },
  gerar_mensalidades: ({ p_mes }) => {
    const mes = String(p_mes).slice(0, 7);
    for (const c of crms) {
      const l = c["licenca"];
      const nome = `Mensalidade ${mes.slice(5)}/${mes.slice(0, 4)}`;
      const ja = cobrancas.some((k) => k["empresa_id"] === c["id"] && k["descricao"] === nome);
      if (!l || !c["ativa"] || ja || mes < l["primeiro_vencimento"].slice(0, 7)) continue;
      const ultimo = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate();
      const dia = Math.min(ultimo, Number(l["primeiro_vencimento"].slice(8)));
      cobrar(
        c["id"],
        nome,
        l["mensalidade"] + l["adicionais"],
        `${mes}-${String(dia).padStart(2, "0")}`,
      );
    }
  },
  cobrar_avulso: (p) => cobrar(p["p_empresa"], p["p_descricao"], p["p_valor"], p["p_vence"]),
  mudar_cobranca: (p) => {
    const c = cobrancas.find((x) => x["id"] === p["p_id"])!;
    if (p["p_acao"] === "pagar") Object.assign(c, { paga_em: p["p_data"], forma: p["p_forma"] });
    else if (p["p_acao"] === "cancelar")
      Object.assign(c, { cancelada_em: new Date().toISOString(), motivo: p["p_motivo"] });
    else Object.assign(c, { paga_em: null, forma: null, cancelada_em: null, motivo: null });
  },
  criar_funil: (p) => {
    const id = crypto.randomUUID();
    const modelo = { venda: "sv", prospeccao: "sp" }[p["p_modelo"] as string] ?? "f1";
    const novas = etapas
      .filter((e) => e["funil_id"] === modelo)
      .map((e) => ({ ...e, id: crypto.randomUUID(), funil_id: id }));
    tabelas["funil_etapas"]!.push(...novas);
    tabelas["funis"]!.push({
      id,
      nome: p["p_nome"],
      empresa_id: p["p_empresa"],
      modelo: p["p_modelo"],
      ativo: true,
      ordem: modelo === "sv" ? 1 : modelo === "sp" ? 2 : 3,
    });
    return id;
  },
  captacao_da: (p) => {
    const da = (lista: Linha[]) =>
      lista
        .filter((l) => l["empresa_id"] === p["p_empresa"])
        .map((l) => ({ ...l, id: l["id"], nome: l["nome"] }));
    return structuredClone({
      campanhas: campanhas.filter((c) => c["empresa_id"] === p["p_empresa"]),
      lgpd: lgpd[p["p_empresa"]] ?? null,
      marca: p["p_empresa"],
      funis: da(tabelas["funis"]!).map((f) => ({
        id: f.id,
        nome: f.nome,
        etapas: etapas.filter(
          (e) => e["funil_id"] === f.id && e["tipo"] === "aberta" && !e["exige_data"],
        ),
      })),
      produtos: da(produtos),
      etiquetas: da(etiquetas),
      campos: da(campos),
      pessoas: [VENDEDORES[0], VENDEDORES[1]],
    });
  },
  salvar_campanha: ({ p_empresa, p }) => {
    const velha = campanhas.find((c) => c["id"] === p.id);
    const dados = {
      nome: p.nome,
      oferta: p.oferta,
      funil_id: p.funil,
      etapa_id: p.etapa,
      produto_id: p.produto,
      responsavel: p.fila[0]?.email ?? null,
      fila: p.fila.map((x: Linha) => ({
        ...x,
        atende: true,
        recebidos:
          (velha?.["fila"] as Linha[] | undefined)?.find((y) => y["email"] === x["email"])?.[
            "recebidos"
          ] ?? 0,
      })),
      vez: p.fila.find((x: Linha) => !x["pausada"])?.email ?? null,
      etiquetas: p.etiquetas,
      perguntas: p.perguntas,
      agradecimento: p.agradecimento,
      whatsapp: p.whatsapp.replace(/\D/g, "") || null,
    };
    if (velha) return Object.assign(velha, dados)["id"];
    const id = crypto.randomUUID();
    const nova = { id, codigo: id.slice(0, 8), empresa_id: p_empresa, ativa: false };
    campanhas.push({
      ...nova,
      leads: 0,
      vendas: 0,
      entradas: [],
      pagina: null,
      visitas: 0,
      cliques: 0,
      ...dados,
    });
    return id;
  },
  gerenciadores_da: (p) =>
    (funcoes["clientes_da_empresa"]!(p) as Linha[])
      .filter((c: Linha) => gerenciadores.has(c["id"]))
      .map((c: Linha) => ({ contato_id: c["id"], endereco: gerenciadores.get(c["id"]) })),
  salvar_gerenciador: (p) => {
    if (p["p_endereco"]) gerenciadores.set(p["p_contato"], p["p_endereco"]);
    else gerenciadores.delete(p["p_contato"]);
    return null;
  },
  // Uma origem só por campanha: basta para mostrar o painel.
  trafego_da: (p) => {
    const daqui = campanhas.filter((c) => c["empresa_id"] === p["p_empresa"]);
    const ids = daqui.map((c) => c["id"]);
    const meus = investimentos.filter((i) => ids.includes(i["campanha_id"]));
    return structuredClone({
      campanhas: daqui.map((c) => ({ id: c["id"], nome: c["nome"], ativa: c["ativa"] })),
      linhas: daqui.map((c) => ({
        campanha_id: c["id"],
        canal: "Meta",
        visitas: c["visitas"],
        cliques: c["cliques"],
        leads: c["leads"],
        abertas: c["leads"] - c["vendas"],
        vendas: c["vendas"],
        valor: c["vendas"] * 1500,
        investimento: meus
          .filter((i) => i["campanha_id"] === c["id"] && i["canal"] === "Meta")
          .reduce((t, i) => t + i["valor"], 0),
        anuncios: [],
      })),
      investimentos: meus,
    });
  },
  salvar_investimento: (p) => {
    const chave = { campanha_id: p["p_campanha"], canal: p["p_canal"], mes: p["p_mes"] };
    const i = investimentos.findIndex((x) => Object.entries(chave).every(([k, v]) => x[k] === v));
    if (i >= 0) investimentos.splice(i, 1);
    investimentos.push({ ...chave, valor: p["p_valor"] });
    return null;
  },
  salvar_pagina: ({ p_campanha, p }) => {
    campanhas.find((c) => c["id"] === p_campanha)!["pagina"] = {
      ...p,
      subtitulo: p.subtitulo || null,
      imagem: p.imagem || null,
    };
    return null;
  },
  apagar_pagina: (p) => {
    campanhas.find((c) => c["id"] === p["p_campanha"])!["pagina"] = null;
    return null;
  },
  contar_pagina: (p) => {
    const c = campanhas.find((x) => x["codigo"] === p["p_codigo"]);
    if (c) c[p["p_tipo"] === "clique" ? "cliques" : "visitas"]++;
    return null;
  },
  pagina: (p) => {
    const c = campanhas.find((x) => x["codigo"] === p["p_codigo"] && x["ativa"]);
    const form = c?.["pagina"] && funcoes["formulario"]!(p);
    if (!form) return null;
    const { whatsapp, ...textos } = c["pagina"] as Linha;
    return { ...form, ...textos, com_whatsapp: !!whatsapp && !!c["whatsapp"] };
  },
  salvar_entrada: (p) => {
    const id = crypto.randomUUID();
    (campanhas.find((c) => c["id"] === p["p_campanha"])!["entradas"] as Linha[]).push({
      id,
      plataforma: p["p_plataforma"],
      nome: p["p_nome"] ?? "Google Ads",
      chave: "chave-de-exemplo",
      ativa: true,
      teste_em: null,
      ultimo_em: null,
      recebidos: 0,
      erro: null,
      erro_em: null,
    });
    return id;
  },
  ligar_entrada: (p) => {
    entradasDa(p["p_id"])["ativa"] = p["p_ligar"];
    return null;
  },
  apagar_entrada: (p) => {
    for (const c of campanhas)
      c["entradas"] = (c["entradas"] as Linha[]).filter((e) => e["id"] !== p["p_id"]);
    return null;
  },
  ligar_campanha: (p) => {
    campanhas.find((c) => c["id"] === p["p_id"])!["ativa"] = p["p_ligar"];
    return null;
  },
  salvar_lgpd: (p) => {
    lgpd[p["p_empresa"]] = {
      texto: p["p_texto"],
      politica: p["p_politica"],
      ofertas: p["p_ofertas"],
    };
    return null;
  },
  formulario: (p) => {
    const c = campanhas.find((x) => x["codigo"] === p["p_codigo"] && x["ativa"]);
    const texto = c && lgpd[c["empresa_id"]];
    if (!texto) return null;
    return {
      ...texto,
      empresa: "SOE Sales",
      marca: c["empresa_id"],
      cliente: false,
      cor: null,
      logo: null,
      oferta: c["oferta"],
      agradecimento: c["agradecimento"],
      whatsapp: c["whatsapp"],
      versao: "1",
      perguntas: perguntasDe(c["perguntas"], campos as never),
    };
  },
  // Na demonstração, só conta o lead: quem cria contato e card é o banco.
  enviar_formulario: (p) => {
    campanhas.find((c) => c["codigo"] === p["p_codigo"])!["leads"]++;
    return null;
  },
  juntar_contatos: ({ p_fica, p_sai }) => {
    const fica = contatos.find((c) => c["id"] === p_fica)!;
    for (const lista of [negocios, conversas, ligacoes, tarefas, reunioes, envios])
      for (const l of lista)
        if (l["contato_id"] === p_sai) {
          l["contato_id"] = p_fica;
          if ("contato" in l) l["contato"] = fica;
        }
    for (const c of contatos) if (c["repetido_de"] === p_sai) c["repetido_de"] = null;
    contatos.splice(
      contatos.findIndex((c) => c["id"] === p_sai),
      1,
    );
    return null;
  },
  salvar_contato: (p) => {
    const chave = (v: unknown) => String(v ?? "").replace(/\D/g, "");
    const velho = contatos.find(
      (c) =>
        c["empresa_id"] === p["p_empresa"] &&
        chave(p["p_telefone"]) &&
        chave(c["telefone"]) === chave(p["p_telefone"]),
    );
    if (velho) return velho["id"];
    const id = crypto.randomUUID();
    contatos.push({
      id,
      empresa_id: p["p_empresa"],
      nome: p["p_nome"],
      telefone: p["p_telefone"] ?? null,
      email: p["p_email"] ?? null,
      cidade: p["p_cidade"] ?? null,
      origem: p["p_origem"] ?? null,
      observacao: null,
      responsavel: EU,
    });
    return id;
  },
  importar_contatos: (p) =>
    (p["p_linhas"] as Linha[]).map((l) => {
      const fone = chaveTelefone(l["telefone"]);
      if (!l["nome"]) return { situacao: "erro", motivo: "Sem nome" };
      if (!fone && !l["email"]) return { situacao: "erro", motivo: "Sem telefone e sem e-mail" };
      const existe = contatos.some(
        (c) =>
          c["empresa_id"] === p["p_empresa"] &&
          (fone ? chaveTelefone(c["telefone"]) === fone : c["email"] === l["email"]),
      );
      if (existe) return { situacao: "existe" };
      if (p["p_gravar"]) {
        const id = crypto.randomUUID();
        contatos.push({
          id,
          empresa_id: p["p_empresa"],
          nome: l["nome"],
          telefone: l["telefone"],
          email: l["email"],
          cidade: l["cidade"],
          origem: l["origem"],
          observacao: l["observacao"],
          responsavel: p["p_responsavel"],
          contato_etiquetas: [],
        });
        if (p["p_funil"]) funcoes["abrir_negocio"]!({ p_contato: id, p_funil: p["p_funil"] });
      }
      return { situacao: "novo" };
    }),
  abrir_negocio: (p) => {
    const contato = contatos.find((c) => c["id"] === p["p_contato"])!;
    const etapa = etapas.find((e) => e["funil_id"] === p["p_funil"])!;
    const id = crypto.randomUUID();
    negocios.push({
      id,
      empresa_id: contato["empresa_id"],
      contato_id: contato["id"],
      contato,
      funil_id: p["p_funil"],
      etapa_id: etapa["id"],
      etapa,
      titulo: p["p_titulo"] ?? contato["nome"],
      valor: p["p_valor"] ?? 0,
      prioridade: "media",
      campos: {},
      responsavel: contato["responsavel"],
      situacao: "aberto",
      motivo_perda: null,
      proximo_contato: null,
      etapa_desde: new Date().toISOString(),
      criado_em: new Date().toISOString(),
      negocio_historico: [],
    });
    return id;
  },
  atendentes_da: () => ["diretor@exemplo.com", "vendedora@exemplo.com"],
  historico_do_tempo: () => [],
  /** Espelha banco/48-automacoes.sql, com duas linhas inventadas. */
  historico_das_automacoes: () =>
    (tabelas["automacoes"] ?? []).some((a) => a["id"] === "au0")
      ? [
          ["Marina Alves", 12, "entregue", null],
          ["Paulo Reis", 95, "nao_enviou", "O contato já tem conversa aberta"],
        ].map(([contato, ha, resultado, motivo], n) => ({
          id: `ax${n}`,
          automacao_id: "au0",
          criado_em: minutos(ha as number),
          contato,
          resultado,
          motivo,
        }))
      : [],
  /** Espelha banco/46-supervisao-das-conversas.sql. Na demonstração, toda encerrada conta como de hoje. */
  quadro_das_conversas: () => {
    const limite = ((tabelas["conversas_limites"] ?? [])[0]?.["espera_min"] ?? 15) * 60_000;
    const por = new Map<string | null, Linha>();
    for (const c of conversas) {
      if (!por.has(c["atendente"]))
        por.set(c["atendente"], {
          atendente: c["atendente"],
          esperando: 0,
          acima: 0,
          em_atendimento: 0,
          encerradas_hoje: 0,
        });
      const l = por.get(c["atendente"])!;
      const viva = c["situacao"] !== "encerrada";
      if (viva && c["esperando_desde"]) {
        l["esperando"]++;
        if (Date.now() - Date.parse(c["esperando_desde"]) > limite) l["acima"]++;
      }
      if (c["situacao"] === "aberta" && c["atendente"]) l["em_atendimento"]++;
      if (!viva) l["encerradas_hoje"]++;
    }
    return [...por.values()];
  },
  /** Espelha banco/44-atender-mais-rapido.sql: transfere e deixa a nota interna. */
  transferir_conversa: (p) => {
    const c = conversas.find((x) => x["id"] === p["p_conversa"])!;
    const setor = (tabelas["setores"] ?? []).find((s) => s["id"] === p["p_setor"]);
    Object.assign(c, {
      atendente: p["p_atendente"],
      situacao: p["p_atendente"] ? "aberta" : "pendente",
    });
    mensagens.push({
      id: crypto.randomUUID(),
      conversa_id: c["id"],
      direcao: "interna",
      tipo: "texto",
      texto: `Transferida para ${p["p_atendente"] ?? `o setor ${setor?.["nome"]}`}. Motivo: ${p["p_motivo"]}`,
      situacao: "interna",
      autor: EU,
      criado_em: new Date().toISOString(),
    });
    return null;
  },
  assumir_conversa: (p) => {
    const c = conversas.find((x) => x["id"] === p["p_conversa"])!;
    Object.assign(c, { atendente: EU, situacao: "aberta", nao_lidas: 0 });
    return null;
  },
  encerrar_conversa: (p) => {
    const c = conversas.find((x) => x["id"] === p["p_conversa"])!;
    Object.assign(c, { situacao: "encerrada", nao_lidas: 0, esperando_desde: null });
    return null;
  },
  chave_telefone: (p) => String(p["t"] ?? "").replace(/\D/g, ""),
  minhas_aulas: () => {
    const lado = PERFIL === "instrutor" ? "instrutor" : "aluno";
    return aulas
      .filter((a) =>
        lado === "instrutor" ? a["instrutor_id"] === INSTRUTOR : a["contato_id"] === ALUNO,
      )
      .map((a) => ({
        ...a,
        categoria: "B",
        com_quem: a[lado === "instrutor" ? "contato" : "instrutor"]["nome"],
        ja_respondi: a["validacoes"].some((v: Linha) => v["lado"] === lado),
      }))
      .sort((a: Linha, b: Linha) => (a["inicio"] < b["inicio"] ? -1 : 1));
  },
  meu_instrutor: () => (PERFIL === "instrutor" ? INSTRUTOR : null),
  responder_aula: (p) => {
    const a = aulas.find((x) => x["id"] === p["p_aula"])!;
    Object.assign(a, { status: p["p_aceita"] ? "confirmada" : "cancelada", motivo: p["p_motivo"] });
    return null;
  },
  cancelar_aula: (p) => {
    const a = aulas.find((x) => x["id"] === p["p_aula"])!;
    const tarde =
      a["status"] === "confirmada" &&
      Date.parse(a["inicio"]) - Date.now() < regrasAula["prazo_cancelar_horas"] * 3_600_000;
    // Só o aluno perde a aula, e a central pode abrir exceção.
    const perde =
      tarde && regrasAula["tardia_consome"] && PERFIL !== "instrutor" && !p["p_excecao"];
    Object.assign(a, { status: perde ? "cancelada_tardia" : "cancelada", motivo: p["p_motivo"] });
    return null;
  },
  pedir_remarcacao: (p) => {
    const id = crypto.randomUUID();
    pedidos.unshift({
      id,
      aula_id: p["p_aula"],
      inicio: p["p_inicio"],
      motivo: p["p_motivo"],
      situacao: "pendente",
      resposta: null,
      criado_em: new Date().toISOString(),
    });
    return id;
  },
  responder_remarcacao: (p) => {
    const d = pedidos.find((x) => x["id"] === p["p_pedido"])!;
    Object.assign(d, {
      situacao: p["p_aceita"] ? "aceito" : "recusado",
      resposta: p["p_resposta"] ?? null,
    });
    if (p["p_aceita"])
      Object.assign(
        aulas.find((x) => x["id"] === d["aula_id"])!,
        {
          inicio: d["inicio"],
          fim: maisHora(d["inicio"]),
          status: PERFIL === "instrutor" ? "confirmada" : "agendada",
        },
      );
    return null;
  },
  aceitar_justificativa: (p) => {
    const a = aulas.find((x) => x["id"] === p["p_aula"])!;
    Object.assign(a, { status: "cancelada", excecao_por: EU });
    return null;
  },
  validar_aula: (p) => {
    const a = aulas.find((x) => x["id"] === p["p_aula"])!;
    const lado = PERFIL === "instrutor" ? "instrutor" : "aluno";
    a["validacoes"].push({
      lado,
      aconteceu: p["p_aconteceu"],
      observacao: p["p_obs"] || null,
      criado_em: new Date().toISOString(),
    });
    const todas: Linha[] = a["validacoes"];
    a["status"] = todas.some((v) => !v["aconteceu"])
      ? "divergente"
      : todas.length === 2
        ? "concluida"
        : "aguardando_validacao";
    return null;
  },
};

const AVISO = { message: "Demonstração: esta ação ainda não funciona com os dados fictícios." };

function consulta(tabela: string) {
  const GRAVA = [
    "negocios",
    "funis",
    "funil_etapas",
    "contatos",
    "etiquetas",
    "setores",
    "contato_etiquetas",
    "tarefas",
    "tarefa_comentarios",
    "reunioes",
    "canais",
    "mensagens",
    "respostas_rapidas",
    "conversas_limites",
    "automacoes",
    "fluxos",
    "automacoes_tempo",
    "agentes_ia",
    "negocio_historico",
    "negocio_produtos",
    "negocio_checklist",
    "funil_checklist",
    "partes_da_venda",
    "produtos",
    "campos",
    "bloqueios",
    "disponibilidade",
    "regras_aula",
  ].includes(tabela);
  let linhas = [...(tabelas[tabela] ?? [])];
  // No banco de verdade isto é regra de acesso: aluno e instrutor só veem o que é deles.
  if (["aulas", "pacotes", "repasses"].includes(tabela)) {
    if (PERFIL === "instrutor") linhas = linhas.filter((l) => l["instrutor_id"] === INSTRUTOR);
    if (PERFIL === "aluno") linhas = linhas.filter((l) => l["contato_id"] === ALUNO);
  }
  if (DE_SETOR[PERFIL] || PERFIL === "consultor") {
    if (["contatos", "negocios", "pacotes", "repasses", "aulas"].includes(tabela)) linhas = [];
    if (tabela === "conversas")
      linhas =
        PERFIL === "cs"
          ? linhas.filter((l) =>
              compras(l["empresa_id"]).some((x) => x.contato === l["contato_id"]),
            )
          : [];
    if (["tarefas", "reunioes"].includes(tabela)) {
      const equipe = PERFIL === "supervisor" ? [EU, DE_SETOR["cs"], DE_SETOR["treinador"]] : [EU];
      linhas = linhas.filter((l) => equipe.includes(l["responsavel"]));
    }
  }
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
    // Espelha duas travas do banco: a do checklist e a de trocar de funil com itens marcados.
    if (acao === "update" && tabela === "negocios")
      for (const l of linhas) {
        const marcas = negocioChecklist.filter((m) => m["negocio_id"] === l["id"]);
        if (corpo.funil_id && corpo.funil_id !== l["funil_id"] && marcas.length > 0)
          return { data: null, error: { message: "fk", code: "23503" } };
        const itens = funilChecklist.filter((i) => i["funil_id"] === l["funil_id"]);
        const destino = etapas.find((e) => e["id"] === corpo.etapa_id);
        if (
          destino?.["tipo"] === "ganho" &&
          l["situacao"] !== "ganho" &&
          !itens.every((i) => marcas.some((m) => m["item_id"] === i["id"]))
        )
          return {
            data: null,
            error: { message: "Complete o checklist antes de marcar como ganho" },
          };
      }
    if (acao === "update") {
      for (const l of linhas) {
        const antes = l["etapa"];
        Object.assign(l, corpo);
        if ("contato_id" in corpo)
          l["contato"] = contatos.find((c) => c["id"] === corpo.contato_id) ?? null;
        if (tabela === "negocios" && corpo.etapa_id) {
          const e = etapas.find((x) => x["id"] === corpo.etapa_id)!;
          l["etapa"] = e;
          l["etapa_desde"] = new Date().toISOString();
          l["situacao"] = { aberta: "aberto", ganho: "ganho", perdido: "perdido" }[
            e["tipo"] as string
          ];
          if (e["tipo"] !== "perdido") l["motivo_perda"] = null;
          l["negocio_historico"].push({
            tipo: "etapa",
            texto: `${antes?.["nome"]} para ${e["nome"]}${corpo.motivo_perda ? `: ${corpo.motivo_perda}` : ""}`,
            autor: EU,
            criado_em: new Date().toISOString(),
          });
        }
      }
    }
    if (acao === "delete")
      for (const l of linhas) {
        const usado = negocios.some((n) => n["etapa_id"] === l["id"] || n["funil_id"] === l["id"]);
        if (usado) return { data: null, error: { message: "fk", code: "23503" } };
        T.splice(T.indexOf(l), 1);
      }
    if (acao === "insert") {
      const nova: Linha = {
        id: crypto.randomUUID(),
        criado_em: new Date().toISOString(),
        ...corpo,
      };
      if (nova["contato_id"])
        nova["contato"] = contatos.find((c) => c["id"] === nova["contato_id"]);
      if (tabela === "tarefa_comentarios") nova["em"] = nova["criado_em"];
      if (tabela === "canais") nova["situacao"] = "desligado";
      if (tabela === "setores") nova["ativo"] = true;
      T.push(nova);
      linhas = [nova];
      if (tabela === "negocio_historico")
        negocios.find((n) => n["id"] === nova["negocio_id"])?.["negocio_historico"].push(nova);
      const conversa = conversas.find((c) => c["id"] === nova["conversa_id"]);
      if (tabela === "mensagens" && conversa && nova["direcao"] === "saida") {
        conversa["ultima_mensagem_em"] = nova["criado_em"];
        conversa["esperando_desde"] = null;
        depois(500, () => (nova["situacao"] = "enviada"));
        depois(1100, () => (nova["situacao"] = "entregue"));
        depois(2000, () => (nova["situacao"] = "lida"));
        depois(3500, () =>
          chegaMensagem(conversa["id"], RESPOSTAS[resposta++ % RESPOSTAS.length]!),
        );
      }
    }
    if (acao === "upsert")
      linhas = (corpo as Linha[]).map((c) => {
        const velha = T.find((l) => l["id"] === c["id"]);
        if (velha) return Object.assign(velha, c);
        const nova = { chave: null, automatica: false, ...c };
        T.push(nova);
        return nova;
      });
    if (tabela === "negocios")
      for (const l of linhas)
        Object.assign(l, {
          funil: tabelas["funis"]!.find((f) => f["id"] === l["funil_id"]) ?? null,
          negocio_checklist: negocioChecklist.filter((m) => m["negocio_id"] === l["id"]),
          negocio_produtos: negocioProdutos
            .filter((i) => i["negocio_id"] === l["id"])
            .map((i) => ({ ...i, produto: produtos.find((p) => p["id"] === i["produto_id"]) })),
        });
    if (tabela === "funis")
      for (const l of linhas) {
        l["funil_etapas"] = etapas.filter((e) => e["funil_id"] === l["id"]);
        l["funil_checklist"] = funilChecklist.filter((i) => i["funil_id"] === l["id"]);
      }
    if (tabela === "contatos" || tabela === "negocios" || tabela === "conversas")
      for (const l of linhas) {
        const c = tabela === "contatos" ? l : l["contato"];
        if (c) c["contato_etiquetas"] = contatoEtiquetas.filter((x) => x["contato_id"] === c["id"]);
      }
    if (tabela === "conversas")
      for (const l of linhas)
        l["mensagens"] = mensagens
          .filter((m) => m["conversa_id"] === l["id"])
          .sort((a, b) => (a["criado_em"] < b["criado_em"] ? 1 : -1))
          .slice(0, 1);
    if (tabela === "conversas")
      for (const l of linhas)
        for (const lado of ["entrada", "saida"])
          l[lado] = mensagens
            .filter((m) => m["conversa_id"] === l["id"] && m["direcao"] === lado)
            .sort((a, b) => (a["criado_em"] < b["criado_em"] ? -1 : 1))
            .slice(0, 20);
    if (acao) avisar();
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
    is: (c: string, v: unknown) => filtra((l) => (l[c] ?? null) === v),
    neq: (c: string, v: unknown) => filtra((l) => l[c] !== v),
    in: (c: string, v: unknown[]) => filtra((l) => v.includes(l[c])),
    gte: (c: string, v: any) => filtra((l) => l[c] !== null && l[c] >= v),
    lte: (c: string, v: any) => filtra((l) => l[c] !== null && l[c] <= v),
    lt: (c: string, v: any) => filtra((l) => l[c] !== null && l[c] < v),
    gt: (c: string, v: any) => filtra((l) => l[c] !== null && l[c] > v),
    // Não filtra: quem usa confere o período de novo na conta.
    or: () => q,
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
let entrou = false;
export const supabase = {
  from: consulta,
  channel: () => {
    const canal: Linha = {
      on: (_t: string, _f: Linha, aviso: () => void) => (ouvintes.set(canal, aviso), canal),
      subscribe: () => {
        if (primeiraVez)
          depois(20_000, () => chegaMensagem("cv1", "Vocês atendem clínicas pequenas?"));
        primeiraVez = false;
        return canal;
      },
    };
    return canal;
  },
  removeChannel: async (canal: Linha) => ouvintes.delete(canal),
  storage: {
    from: () => ({
      uploadToSignedUrl: async (caminho: string, _token: string, arquivo: File) => {
        arquivos.set(caminho, URL.createObjectURL(arquivo));
        return { data: { path: caminho }, error: null };
      },
    }),
  },
  functions: {
    invoke: async (nome: string, { body }: Linha) => {
      // Na demonstração o Google aparece como ainda não configurado.
      if (nome === "google-agenda")
        return { data: { configurado: false, conta: null }, error: null };
      const data = whatsapp(body);
      // Pedir um link não muda nada: avisar faria a tela pedir de novo.
      if (body["acao"] !== "arquivo") avisar();
      return { data, error: null };
    },
  },
  rpc: (nome: string, p: Linha = {}) => {
    const data = funcoes[nome]?.(p) ?? null;
    const error = funcoes[nome] ? null : AVISO;
    return Object.assign(Promise.resolve({ data, error }), {
      range: async (a: number, b: number) => ({
        data: Array.isArray(data) ? data.slice(a, b + 1) : data,
        error,
      }),
    });
  },
  auth: {
    getUser: async () => ({ data: { user }, error: null }),
    getSession: async () => ({ data: { session: entrou ? { user } : null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ((entrou = false), { error: null }),
    signInWithPassword: async () => ((entrou = true), { error: null }),
    signUp: async () => ({ error: AVISO }),
    resetPasswordForEmail: async () => ({ error: AVISO }),
    updateUser: async () => ({ error: AVISO }),
  },
} as unknown as ReturnType<typeof createClient<Database>>;
