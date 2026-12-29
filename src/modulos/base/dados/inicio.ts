import { useQuery } from "@tanstack/react-query";

import { useAcesso, type Acesso, type Empresa, type Setor } from "@/lib/acesso";
import { fmtData, fmtDataHora } from "@/lib/formato";
import { lerTudo } from "@/lib/ler-tudo";
import { ROTULO_REPASSE, rotulo } from "@/lib/rotulos";
import { fmtReais } from "@/lib/semana";
import { grupoDaAula } from "@/modulos/aulas/regras/aulas";
import { fmtDuracao } from "@/modulos/aulas/regras/indicadores";
import {
  comparar,
  empresasDo,
  juntar,
  ligada,
  noPeriodo,
  parado,
  passosDe,
  periodo,
  semContato,
  semDinheiro,
  somar,
  soMeu,
  soTotais,
  type Barra,
  type ClienteDoCs,
  type ClienteNovo,
  type Depto,
  type Item,
  type Lead,
  type Numero,
  type Reuniao,
  type Totais,
  type Venda,
} from "@/modulos/base/regras/inicio";
import { lerImplantacoes } from "@/modulos/base/dados/implantacao";
import {
  emTreinamento,
  etapaAtual,
  nomeDaEtapa,
  resolvidas,
  type Implantacao,
} from "@/modulos/base/regras/implantacao";
import { banco, lerClientes } from "@/modulos/crm/dados/empresa";

export interface Quadro {
  numeros: Numero[];
  barras: { titulo: string; linhas: Barra[] }[];
  /** Empresas do cargo que ainda não alimentam este departamento. */
  fora: string[];
  clientes?: ClienteNovo[];
}
type Conteudo = Omit<Quadro, "fora">;
type Periodo = ReturnType<typeof periodo>;
interface Nome {
  nome: string;
}
interface Leitura {
  leads: Lead[];
  vendas: Venda[];
  reunioes: Reuniao[];
}
interface DaEmpresa {
  empresa: Empresa;
  atual: Totais;
  anterior: Totais;
  /** null para quem só recebe totais. */
  linhas: Leitura | null;
}

const numero = (
  id: string,
  nome: string,
  valor: string | number,
  nota = "",
  itens: Item[] | null = null,
): Numero => ({ id, nome, valor: String(valor), nota, itens });
const desligado = (id: string, nome: string, nota: string): Numero => ({
  id,
  nome,
  valor: null,
  nota,
  itens: null,
});
const juntos = (...partes: (string | null | false | undefined)[]) =>
  partes.filter(Boolean).join(" · ");
const somaDe = (v: number[]) => v.reduce((t, x) => t + x, 0);
const idsDe = (empresas: Empresa[]) => empresas.map((e) => e.id);

/** Contagens prontas do banco: quem só vê totais nunca recebe linha de cliente. */
async function lerTotais(empresa: string, de: Date, ate: Date): Promise<Totais> {
  const { data, error } = await banco.rpc("totais_da_empresa", {
    p_empresa: empresa,
    p_de: de.toISOString(),
    p_ate: ate.toISOString(),
  });
  if (error) throw error;
  const linhas = data as { grupo: string; nome: string; total: number; valor: number | null }[];
  const um = (grupo: string) => linhas.find((l) => l.grupo === grupo);
  const total = (grupo: string) => Number(um(grupo)?.total ?? 0);
  const barras = (grupo: string, ordem: (l: (typeof linhas)[number]) => number) =>
    linhas
      .filter((l) => l.grupo === grupo)
      .sort((a, b) => ordem(a) - ordem(b))
      .map((l) => ({ nome: l.nome, total: Number(l.total), texto: String(l.total) }));
  return {
    leads: total("leads"),
    vendas: total("vendas"),
    faturamento: Number(um("vendas")?.valor ?? 0),
    compraram: total("compraram"),
    parados: total("parados"),
    reunioes: total("reunioes"),
    origens: barras("origem", (l) => -l.total),
    etapas: barras("etapa", (l) => Number(l.valor)),
  };
}

/** Na prospecção, "Qualificado" não é venda: quem avança vira lead no funil de vendas. */
type Funil = { modelo: string | null } | null;
const deVenda = (l: { funil?: Funil }) => l.funil?.modelo !== "prospeccao";

interface LinhaLead extends Omit<Lead, "nome" | "origem" | "etapa" | "ordem" | "ultimo_registro"> {
  contato: { nome: string; origem: string | null } | null;
  etapa: { nome: string; ordem: number } | null;
  funil?: Funil;
  negocio_historico: { criado_em: string }[];
}

async function lerLinhas(e: Empresa, a: Acesso, p: Periodo): Promise<Leitura> {
  // O banco também entrega ao vendedor os leads sem dono, que não são dele.
  const meu = soMeu(e.id, a) ? a.email : null;
  const desde = p.antes.toISOString();
  const venda = (negocio_id: string, valor: number, em: string, contato: Nome | null): Venda => ({
    negocio_id,
    nome: contato?.nome ?? "Sem nome",
    valor: Number(valor),
    em,
    empresa: e.nome,
  });
  const pacotes = async () => {
    const l = await lerTudo<{
      negocio_id: string;
      preco_total: number;
      pago_em: string;
      contato: Nome | null;
    }>((de, ate) => {
      const q = banco
        .from("pacotes")
        .select("negocio_id,preco_total,pago_em,contato:contatos(nome)")
        .eq("empresa_id", e.id)
        .eq("status", "pago")
        .gte("pago_em", desde)
        .order("id");
      return (meu ? q.eq("vendido_por", meu) : q).range(de, ate) as never;
    });
    return l.map((v) => venda(v.negocio_id, v.preco_total, v.pago_em, v.contato));
  };
  const ganhos = async () => {
    const l = await lerTudo<{
      id: string;
      valor: number;
      fechado_em: string;
      contato: Nome | null;
      funil?: Funil;
    }>((de, ate) => {
      const q = banco
        .from("negocios")
        .select("id,valor,fechado_em,contato:contatos(nome),funil:funis(modelo)")
        .eq("empresa_id", e.id)
        .eq("situacao", "ganho")
        .gte("fechado_em", desde)
        .order("id");
      return (meu ? q.eq("responsavel", meu) : q).range(de, ate) as never;
    });
    return l.filter(deVenda).map((v) => venda(v.id, v.valor, v.fechado_em, v.contato));
  };
  const [leads, vendas, reunioes] = await Promise.all([
    lerTudo<LinhaLead>((de, ate) => {
      const q = banco
        .from("negocios")
        .select(
          `id,criado_em,situacao,responsavel,etapa_desde,proximo_contato,
           contato:contatos(nome,origem),etapa:funil_etapas(nome,ordem),
           funil:funis(modelo),negocio_historico(criado_em)`,
        )
        .eq("empresa_id", e.id)
        .or(`situacao.eq.aberto,criado_em.gte."${desde}"`)
        .order("id")
        .order("criado_em", { referencedTable: "negocio_historico", ascending: false })
        .limit(1, { referencedTable: "negocio_historico" });
      return (meu ? q.eq("responsavel", meu) : q).range(de, ate) as never;
    }),
    e.modulos.includes("aulas") ? pacotes() : ganhos(),
    lerTudo<Reuniao>((de, ate) => {
      const q = banco
        .from("reunioes")
        .select("titulo,inicio,responsavel")
        .eq("empresa_id", e.id)
        .gte("inicio", p.de.toISOString())
        .lt("inicio", p.ate.toISOString())
        .order("inicio")
        .order("id");
      return (meu ? q.eq("responsavel", meu) : q).range(de, ate) as never;
    }),
  ]);
  return {
    vendas,
    reunioes: reunioes.filter((r) => noPeriodo(r.inicio, p.de, p.ate)),
    leads: leads.filter(deVenda).map(({ contato, etapa, funil: _, negocio_historico, ...l }) => ({
      ...l,
      nome: contato?.nome ?? "Sem nome",
      origem: contato?.origem ?? null,
      etapa: etapa?.nome ?? "Sem etapa",
      ordem: etapa?.ordem ?? 0,
      ultimo_registro:
        negocio_historico
          .map((h) => h.criado_em)
          .sort()
          .at(-1) ?? null,
      empresa: e.nome,
    })),
  };
}

async function lerVendas(depto: Depto, e: Empresa, a: Acesso, p: Periodo): Promise<DaEmpresa> {
  if (soTotais(depto, e.id, a)) {
    const [atual, anterior] = await Promise.all([
      lerTotais(e.id, p.de, p.fimDoDia),
      lerTotais(e.id, p.antes, p.de),
    ]);
    return { empresa: e, atual, anterior, linhas: null };
  }
  const linhas = await lerLinhas(e, a, p);
  const conta = (de: Date, ate: Date) =>
    somar(linhas.leads, linhas.vendas, linhas.reunioes, de, ate);
  return { empresa: e, atual: conta(p.de, p.ate), anterior: conta(p.antes, p.de), linhas };
}

function comercial(partes: DaEmpresa[], a: Acesso, p: Periodo): Conteudo {
  const t = juntar(partes.map((x) => x.atual));
  const antes = juntar(partes.map((x) => x.anterior));
  const varias = partes.length > 1;
  const comValor = partes.filter((x) => !semDinheiro(x.empresa.id, a));
  // Basta uma empresa só com totais para a lista ficar menor que o número: melhor não abrir.
  const aberto = partes.every((x) => x.linhas);
  const itens = (l: Item[]) => (aberto ? l : null);
  const leads = partes.flatMap((x) => x.linhas?.leads ?? []);
  const vendas = partes.flatMap((x) => x.linhas?.vendas ?? []);
  const reunioes = partes.flatMap((x) => x.linhas?.reunioes ?? []);
  const doLead = (l: Lead): Item => ({
    titulo: l.nome,
    detalhe: juntos(varias && l.empresa, l.etapa, l.responsavel ?? "Sem responsável"),
    quando: fmtData(l.criado_em),
  });
  const novos = leads
    .filter((l) => noPeriodo(l.criado_em, p.de, p.ate))
    .sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  const compradores = new Set(vendas.map((v) => v.negocio_id));
  const vendidos = vendas
    .filter((v) => noPeriodo(v.em, p.de, p.ate))
    .sort((a, b) => b.em.localeCompare(a.em))
    .map((v) => ({
      titulo: v.nome,
      detalhe: juntos(varias && v.empresa, fmtReais(v.valor)),
      quando: fmtData(v.em),
    }));
  return {
    numeros: [
      numero(
        "leads",
        "Leads novos",
        t.leads,
        comparar(t.leads, antes.leads),
        itens(novos.map(doLead)),
      ),
      numero("vendas", "Vendas", t.vendas, comparar(t.vendas, antes.vendas), itens(vendidos)),
      ...(comValor.length || !partes.length
        ? [
            numero(
              "faturamento",
              "Faturamento",
              fmtReais(t.faturamento),
              comValor.length < partes.length
                ? `valor das vendas do período em ${comValor.map((x) => x.empresa.nome).join(", ")}`
                : "valor das vendas do período",
              itens(vendidos),
            ),
          ]
        : []),
      numero(
        "conversao",
        "Conversão",
        t.leads ? `${Math.round((t.compraram / t.leads) * 100)}%` : "—",
        `${t.compraram} de ${t.leads} leads do período já compraram`,
        itens(novos.filter((l) => compradores.has(l.id)).map(doLead)),
      ),
      numero(
        "parados",
        "Leads parados",
        t.parados,
        "sem anotação nem mudança de etapa há 5 dias",
        itens(leads.filter((l) => parado(l, p.ate)).map(doLead)),
      ),
      numero(
        "reunioes",
        "Reuniões",
        t.reunioes,
        "no período, até agora",
        itens(
          reunioes.map((r) => ({
            titulo: r.titulo,
            detalhe: r.responsavel,
            quando: fmtDataHora(r.inicio),
          })),
        ),
      ),
    ],
    barras: [
      { titulo: "Onde estão os leads que chegaram no período", linhas: t.etapas },
      ...(comValor.length > 1
        ? [
            {
              titulo: "Faturamento por empresa",
              linhas: comValor.map((x) => ({
                nome: x.empresa.nome,
                total: x.atual.faturamento,
                texto: fmtReais(x.atual.faturamento),
              })),
            },
          ]
        : []),
    ],
  };
}

const DE_ANUNCIOS = "depende da conexão com Meta e Google";

function marketing(partes: DaEmpresa[], tarefas: Numero[]): Conteudo {
  const { origens, leads } = juntar(partes.map((x) => x.atual));
  return {
    numeros: [
      numero(
        "origens",
        "Origem dos leads",
        origens.length,
        leads === 1 ? "para 1 lead do período" : `para ${leads} leads do período`,
        // Para quem só vê totais, o banco já juntou em "Outras" a origem de uma pessoa só.
        origens.map((o) => ({
          titulo: o.nome,
          detalhe: o.total === 1 ? "1 lead" : `${o.total} leads`,
          quando: "",
        })),
      ),
      ...tarefas,
      desligado("gasto", "Gasto em anúncios", DE_ANUNCIOS),
      desligado("custo", "Custo por lead", DE_ANUNCIOS),
    ],
    barras: [{ titulo: "De onde os leads vieram", linhas: origens }],
  };
}

/**
 * Reuniões e tarefas de um setor. Quem é da operação conta só as próprias;
 * o supervisor e a direção, as de quem tem cargo no setor.
 */
async function doSetor(setor: Setor, empresas: Empresa[], a: Acesso, p: Periodo) {
  const partes = await Promise.all(
    empresas.map(async (e) => {
      let equipe = [a.email];
      if (a.ve(e.id, "admin") || a.coordena(e.id).includes(setor)) {
        const { data, error } = await banco.rpc("equipe_do_setor", { p_empresa: e.id });
        if (error) throw error;
        equipe = (data as { email: string; setor: string }[])
          .filter((x) => x.setor === setor)
          .map((x) => x.email);
      }
      const [reunioes, tarefas] = await Promise.all([
        lerTudo<Reuniao>(
          (de, ate) =>
            banco
              .from("reunioes")
              .select("titulo,inicio,responsavel")
              .eq("empresa_id", e.id)
              .gte("inicio", p.de.toISOString())
              .lt("inicio", p.ate.toISOString())
              .order("inicio")
              .order("id")
              .range(de, ate) as never,
        ),
        lerTudo<{ titulo: string; responsavel: string; vence_em: string | null }>(
          (de, ate) =>
            banco
              .from("tarefas")
              .select("titulo,responsavel,vence_em")
              .eq("empresa_id", e.id)
              .is("feita_em", null)
              .order("vence_em")
              .order("id")
              .range(de, ate) as never,
        ),
      ]);
      const daEquipe = (x: { responsavel: string }) => equipe.includes(x.responsavel);
      return { reunioes: reunioes.filter(daEquipe), tarefas: tarefas.filter(daEquipe) };
    }),
  );
  const reunioes = partes.flatMap((x) => x.reunioes);
  const tarefas = partes.flatMap((x) => x.tarefas);
  return {
    reunioes: numero(
      "reunioes",
      "Reuniões",
      reunioes.length,
      "no período, até agora",
      reunioes.map((r) => ({
        titulo: r.titulo,
        detalhe: r.responsavel,
        quando: fmtDataHora(r.inicio),
      })),
    ),
    tarefas: numero(
      "tarefas",
      "Tarefas abertas",
      tarefas.length,
      "agora",
      tarefas.map((t) => ({
        titulo: t.titulo,
        detalhe: t.responsavel,
        quando: t.vence_em ? fmtDataHora(t.vence_em) : "Sem prazo",
      })),
    ),
  };
}

/** Um cliente em implantação, como item de lista: a etapa em que está e desde quando. */
const itemDaImplantacao = (i: Implantacao): Item => {
  const atual = etapaAtual(i.etapas);
  return {
    titulo: i.nome,
    detalhe: i.parada_motivo
      ? `Parada: ${i.parada_motivo}`
      : atual
        ? nomeDaEtapa(atual.n)
        : "Falta só concluir",
    quando: fmtData(i.iniciada_em),
  };
};
/** As implantações por concluir que a pessoa administra ou de que cuida (banco/61). */
const emImplantacao = async () =>
  (await lerImplantacoes()).implantacoes.filter((i) => !i.concluida_em);

async function sucesso(empresas: Empresa[], a: Acesso, p: Periodo): Promise<Conteudo> {
  const [entrando, clientes, setor] = await Promise.all([
    emImplantacao(),
    Promise.all(
      empresas.map(async (e) =>
        (await lerClientes(e.id)).map((c): ClienteDoCs => ({ ...c, empresa: e.nome })),
      ),
    ).then((l) => l.flat()),
    doSetor("sucesso", empresas, a, p),
  ]);
  const itens = (l: ClienteDoCs[], quando: "primeira_compra" | "ultimo_contato") =>
    l.map((c) => ({
      titulo: c.nome,
      detalhe: empresas.length > 1 ? c.empresa : "",
      quando: fmtData(c[quando]),
    }));
  const novos = clientes
    .filter((c) => noPeriodo(c.primeira_compra, p.de, p.ate))
    .sort((x, y) => y.primeira_compra.localeCompare(x.primeira_compra));
  const calados = clientes
    .filter((c) => semContato(c, p.ate))
    .sort((x, y) => x.ultimo_contato.localeCompare(y.ultimo_contato));
  return {
    numeros: [
      numero(
        "clientes_novos",
        "Clientes novos",
        novos.length,
        "primeira compra no período",
        itens(novos, "primeira_compra"),
      ),
      numero(
        "sem_contato",
        "Clientes sem contato",
        calados.length,
        "sem anotação, tarefa feita nem reunião há 30 dias",
        itens(calados, "ultimo_contato"),
      ),
      setor.reunioes,
      setor.tarefas,
      numero(
        "entrada",
        "Clientes em entrada",
        entrando.length,
        "implantação do CRM por concluir",
        entrando.map(itemDaImplantacao),
      ),
    ],
    barras: [],
  };
}

async function treinamento(empresas: Empresa[], a: Acesso, p: Periodo): Promise<Conteudo> {
  const [{ reunioes, tarefas }, entrando] = await Promise.all([
    doSetor("treinamento", empresas, a, p),
    emImplantacao(),
  ]);
  const treinos = entrando.filter(emTreinamento);
  return {
    numeros: [
      reunioes,
      tarefas,
      numero(
        "treinos",
        "Treinamentos em andamento",
        treinos.length,
        "clientes na etapa de treinamento da implantação",
        treinos.map(itemDaImplantacao),
      ),
    ],
    barras: [],
  };
}

const DO_ASAAS = "depende da conexão com o Asaas";
interface Pacote {
  preco_total: number;
  status: string;
  pago_em: string | null;
  criado_em: string;
  contato: Nome | null;
}
interface Repasse {
  valor: number;
  status: string;
  segunda: string;
  instrutor: Nome | null;
}

async function financeiro(empresas: Empresa[], p: Periodo): Promise<Conteudo> {
  const [pacotes, repasses] = await Promise.all([
    lerTudo<Pacote>(
      (de, ate) =>
        banco
          .from("pacotes")
          .select("preco_total,status,pago_em,criado_em,contato:contatos(nome)")
          .in("empresa_id", idsDe(empresas))
          .or(`status.eq.aguardando,pago_em.gte."${p.de.toISOString()}"`)
          .order("id")
          .range(de, ate) as never,
    ),
    lerTudo<Repasse>(
      (de, ate) =>
        banco
          .from("repasses")
          .select("valor,status,segunda,instrutor:instrutores(nome)")
          .in("empresa_id", idsDe(empresas))
          .in("status", ["aberto", "aprovado"])
          .order("id")
          .range(de, ate) as never,
    ),
  ]);
  const pagos = pacotes.filter(
    (v) => v.status === "pago" && v.pago_em && noPeriodo(v.pago_em, p.de, p.ate),
  );
  const aguardando = pacotes.filter((v) => v.status === "aguardando");
  const itens = (l: Pacote[]) =>
    l.map((v) => ({
      titulo: v.contato?.nome ?? "Sem nome",
      detalhe: fmtReais(Number(v.preco_total)),
      quando: fmtData(v.pago_em ?? v.criado_em),
    }));
  const valor = (l: Pacote[]) => fmtReais(somaDe(l.map((v) => Number(v.preco_total))));
  return {
    numeros: [
      numero("recebido", "Recebido", valor(pagos), "pacotes pagos no período", itens(pagos)),
      numero(
        "a_receber",
        "A receber",
        valor(aguardando),
        "agora, aguardando pagamento",
        itens(aguardando),
      ),
      numero(
        "repasses",
        "Repasses a pagar",
        fmtReais(somaDe(repasses.map((r) => Number(r.valor)))),
        "agora, aos instrutores",
        repasses.map((r) => ({
          titulo: r.instrutor?.nome ?? "Instrutor",
          detalhe: juntos(fmtReais(Number(r.valor)), rotulo(ROTULO_REPASSE, r.status)),
          quando: `Semana de ${fmtData(r.segunda)}`,
        })),
      ),
      desligado("atraso", "Cobranças em atraso", DO_ASAAS),
      desligado("a_pagar", "Contas a pagar", DO_ASAAS),
    ],
    barras: [],
  };
}

interface Aula {
  status: string;
  inicio: string;
  fim: string;
  contato: Nome | null;
  instrutor: Nome | null;
}

async function operacao(empresas: Empresa[], p: Periodo): Promise<Conteudo> {
  // shortcut: só a Via Direta tem aulas. Com uma segunda, filtrar aulas e pendências por empresa.
  const aulasEm = (status: string[], desde?: string) =>
    lerTudo<Aula>((de, ate) => {
      const q = banco
        .from("aulas")
        .select("status,inicio,fim,contato:contatos(nome),instrutor:instrutores(nome)")
        .in("status", status)
        .order("inicio")
        .order("id");
      return (desde ? q.gte("inicio", desde) : q).range(de, ate) as never;
    });
  const [dadas, abertas, instrutores, pendencias] = await Promise.all([
    aulasEm(["concluida"], p.de.toISOString()),
    aulasEm(["agendada", "confirmada", "aguardando_validacao", "divergente"]),
    lerTudo<{ id: string; nome: string; etapa: string; cidade: string | null }>(
      (de, ate) =>
        banco
          .from("instrutores")
          .select("id,nome,etapa,cidade")
          .in("empresa_id", idsDe(empresas))
          .order("nome")
          .order("id")
          .range(de, ate) as never,
    ),
    banco.rpc("instrutores_com_pendencia"),
  ]);
  if (pendencias.error) throw pendencias.error;
  const doPeriodo = dadas.filter((a) => noPeriodo(a.inicio, p.de, p.ate));
  const resolver = abertas.filter((a) => grupoDaAula(a, p.ate) === "resolver");
  const ativos = instrutores.filter((i) => ["aprovado", "ativo"].includes(i.etapa));
  const comPendencia = (pendencias.data ?? []) as { instrutor_id: string }[];
  const daAula = (a: Aula): Item => ({
    titulo: a.contato?.nome ?? "Aluno",
    detalhe: `com ${a.instrutor?.nome ?? "instrutor"}`,
    quando: fmtDataHora(a.inicio),
  });
  return {
    numeros: [
      numero(
        "aulas",
        "Aulas dadas",
        doPeriodo.length,
        "concluídas no período",
        doPeriodo.map(daAula),
      ),
      numero("resolver", "Aulas para resolver", resolver.length, "agora", resolver.map(daAula)),
      numero(
        "ativos",
        "Instrutores ativos",
        ativos.length,
        "agora",
        ativos.map((i) => ({ titulo: i.nome, detalhe: i.cidade ?? "", quando: "" })),
      ),
      numero(
        "pendencias",
        "Cadastros com pendência",
        comPendencia.length,
        "agora",
        comPendencia.map((c) => ({
          titulo: instrutores.find((i) => i.id === c.instrutor_id)?.nome ?? "Instrutor",
          detalhe: "Falta completar o cadastro",
          quando: "",
        })),
      ),
    ],
    barras: [],
  };
}

interface Conversa {
  situacao: string;
  atendente: string | null;
  criado_em: string;
  contato: Nome | null;
  entrada: { criado_em: string }[];
  saida: { criado_em: string }[];
}

async function atendimento(empresas: Empresa[], p: Periodo): Promise<Conteudo> {
  const conversas = await lerTudo<Conversa>(
    (de, ate) =>
      banco
        .from("conversas")
        .select(
          `situacao,atendente,criado_em,contato:contatos(nome),
           entrada:mensagens(criado_em),saida:mensagens(criado_em)`,
        )
        .in("empresa_id", idsDe(empresas))
        .or(`situacao.neq.encerrada,criado_em.gte."${p.de.toISOString()}"`)
        .eq("entrada.direcao", "entrada")
        .eq("saida.direcao", "saida")
        .order("id")
        .order("criado_em", { referencedTable: "entrada" })
        .order("criado_em", { referencedTable: "saida" })
        .limit(1, { referencedTable: "entrada" })
        // shortcut: olha as 20 primeiras mensagens nossas. Se todas vierem antes do contato, não conta.
        .limit(20, { referencedTable: "saida" })
        .range(de, ate) as never,
  );
  const abertas = conversas.filter((c) => c.situacao !== "encerrada");
  const semDono = abertas.filter((c) => !c.atendente);
  const respostas = conversas
    .filter((c) => noPeriodo(c.criado_em, p.de, p.ate))
    .flatMap((c) => {
      const de = c.entrada[0]?.criado_em;
      // Mensagem nossa antes da primeira do contato não é resposta.
      const ate = de && c.saida.find((m) => new Date(m.criado_em) >= new Date(de))?.criado_em;
      if (!de || !ate) return [];
      const min = (new Date(ate).getTime() - new Date(de).getTime()) / 60_000;
      return [{ c, min }];
    })
    .sort((a, b) => b.min - a.min);
  const daConversa = (c: Conversa): Item => ({
    titulo: c.contato?.nome ?? "Sem nome",
    detalhe: c.atendente ?? "Sem responsável",
    quando: fmtDataHora(c.criado_em),
  });
  return {
    numeros: [
      numero("abertas", "Conversas abertas", abertas.length, "agora", abertas.map(daConversa)),
      numero("sem_dono", "Sem responsável", semDono.length, "agora", semDono.map(daConversa)),
      numero(
        "resposta",
        "Primeira resposta",
        respostas.length ? fmtDuracao(somaDe(respostas.map((r) => r.min)) / respostas.length) : "—",
        "tempo médio, nas conversas do período",
        respostas.map(({ c, min }) => ({ ...daConversa(c), detalhe: fmtDuracao(min) })),
      ),
    ],
    barras: [],
  };
}

interface Cliente {
  id: string;
  nome: string;
  empresa_modulos: { ativo: boolean }[];
  funis: { ativo: boolean }[];
  acessos: { perfil: string; ativo: boolean }[];
  setores: { ativo: boolean; setor_membros: { setor_id: string }[] }[];
  canais: { tipo: string; situacao: string }[];
  acessos_suporte: { motivo: string; pedido_em: string; liberado_em: string | null }[];
}

async function implantacao(a: Acesso): Promise<Conteudo> {
  const entrando = await emImplantacao();
  const linhas = await lerTudo<Cliente>(
    (de, ate) =>
      banco
        .from("empresas")
        .select(
          `id,nome,empresa_modulos(ativo),funis(ativo),acessos(perfil,ativo),
           setores(ativo,setor_membros(setor_id)),canais(tipo,situacao),
           acessos_suporte(motivo,pedido_em,liberado_em)`,
        )
        .eq("tipo", "cliente")
        .eq("ativa", true)
        .order("nome")
        .order("id")
        .range(de, ate) as never,
  );
  const comZap = (c: Cliente) =>
    c.canais.some((k) => k.tipo.startsWith("whatsapp") && k.situacao === "ligado");
  const clientes = linhas
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      passos: passosDe({
        modulos: c.empresa_modulos.some((m) => m.ativo),
        funil: c.funis.some((f) => f.ativo),
        diretor: c.acessos.some((x) => x.perfil === "admin" && x.ativo),
        equipe: c.setores.some((s) => s.ativo && s.setor_membros.length > 0),
        whatsapp: comZap(c),
      }),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const falta = (c: ClienteNovo) => c.passos.filter((x) => !x.feito).map((x) => x.nome);
  const item = (c: ClienteNovo): Item => ({
    titulo: c.nome,
    detalhe: falta(c).length ? `Falta: ${falta(c).join(", ")}` : "Tudo feito",
    quando: "",
  });
  const prontos = clientes.filter((c) => !falta(c).length);
  const implantando = clientes.filter((c) => falta(c).length);
  const semZap = linhas.filter((c) => !comZap(c));
  const pedidos = linhas.flatMap((c) =>
    c.acessos_suporte
      .filter((s) => !s.liberado_em)
      .map((s) => ({ titulo: c.nome, detalhe: s.motivo, quando: fmtData(s.pedido_em) })),
  );
  return {
    numeros: [
      numero("implantando", "Em implantação", implantando.length, "agora", implantando.map(item)),
      numero("prontos", "Prontos", prontos.length, "com os cinco passos feitos", prontos.map(item)),
      numero(
        "sem_whatsapp",
        "Sem WhatsApp",
        semZap.length,
        "agora",
        semZap.map((c) => ({ titulo: c.nome, detalhe: "WhatsApp não ligado", quando: "" })),
      ),
      numero(
        "liberacao",
        "Esperando liberação",
        pedidos.length,
        a.souSuper ? "pedidos de acesso ao cliente" : "seus pedidos de acesso ao cliente",
        pedidos,
      ),
      numero(
        "etapas",
        "As 16 etapas",
        entrando.length,
        `clientes em implantação, com ${entrando.reduce((t, i) => t + resolvidas(i.etapas), 0)} de ${entrando.length * 16} etapas resolvidas`,
        entrando.map(itemDaImplantacao),
      ),
    ],
    barras: [],
    clientes,
  };
}

/** Nenhuma empresa alimenta o departamento: os mesmos cartões, sem número inventado. */
const apagar = (q: Conteudo): Conteudo => ({
  numeros: q.numeros.map((n) => ({ ...n, valor: null, nota: "", itens: null })),
  barras: [],
});

export async function lerQuadro(
  depto: Depto,
  a: Acesso,
  escolhida: string | null,
  dias: number,
  agora: Date,
): Promise<Quadro> {
  if (depto === "implantacao") return { ...(await implantacao(a)), fora: [] };
  const p = periodo(dias, agora);
  const todas = empresasDo(depto, a, escolhida);
  const empresas = todas.filter((e) => ligada(depto, e));
  const fora = todas.filter((e) => !ligada(depto, e)).map((e) => e.nome);
  let q: Conteudo;
  if (depto === "comercial" || depto === "marketing") {
    const doMarketing = empresas.filter((e) => a.ve(e.id, "admin", "trafego", "social_media"));
    const [partes, tarefas] = await Promise.all([
      Promise.all(empresas.map((e) => lerVendas(depto, e, a, p))),
      depto === "marketing" && doMarketing.length
        ? doSetor("marketing", doMarketing, a, p).then((x) => [x.tarefas])
        : [],
    ]);
    q = depto === "comercial" ? comercial(partes, a, p) : marketing(partes, tarefas);
  } else if (depto === "sucesso") q = await sucesso(empresas, a, p);
  else if (depto === "treinamento") q = await treinamento(empresas, a, p);
  else {
    q = await { financeiro, operacao, atendimento }[depto](empresas, p);
  }
  return { ...(empresas.length ? q : apagar(q)), fora };
}

/** Uma consulta por departamento: se um falha, os outros continuam. */
export function useQuadro(depto: Depto, escolhida: string | null, dias: number) {
  const a = useAcesso();
  return useQuery({
    queryKey: ["inicio", a.email, depto, escolhida, dias],
    queryFn: () => lerQuadro(depto, a, escolhida, dias, new Date()),
  });
}
