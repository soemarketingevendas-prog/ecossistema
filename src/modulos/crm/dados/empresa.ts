import { FunctionsHttpError, type SupabaseClient } from "@supabase/supabase-js";
import { queryOptions, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAcesso, type Perfil } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { lerTudo } from "@/lib/ler-tudo";
import type { LinhaDoQuadro, RespostaRapida } from "@/modulos/crm/regras/conversas";
import type { Etapa as EtapaBase } from "@/modulos/crm/regras/etapas";
import type { ParteDaVenda, PessoaQueCuida } from "@/modulos/crm/regras/responsaveis";

// shortcut: os tipos gerados são do banco antigo, então os daqui são escritos à mão.
// Trocar pelos gerados quando o banco novo estiver no ar.
export const banco = supabase as unknown as SupabaseClient;

export interface Etapa extends EtapaBase {
  exige_data: boolean;
}
export interface Funil {
  id: string;
  nome: string;
  ordem: number;
  /** "venda", "prospeccao" ou nulo, no criado do zero. */
  modelo: string | null;
  etapas: Etapa[];
  checklist: ItemDoChecklist[];
}
export interface ItemDoChecklist {
  id: string;
  texto: string;
  ordem: number;
}
export interface Produto {
  id: string;
  nome: string;
  preco: number;
  ativo: boolean;
}
/** Campo que a empresa criou para a ficha da oportunidade. */
export interface CampoProprio {
  id: string;
  chave: string;
  nome: string;
  tipo: "texto" | "numero" | "data" | "sim_nao" | "lista";
  opcoes: string[] | null;
}
export interface Contato {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  cidade: string | null;
  origem: string | null;
  observacao: string | null;
  responsavel: string | null;
  /** Outro contato com o mesmo e-mail: a equipe confere e junta. */
  repetido_de: string | null;
  contato_etiquetas: { etiqueta_id: string }[];
}
/** Uma parte vendida e quem cuida dela. */
export interface ParteDoCliente {
  parte: string;
  nome: string;
  negocio: string;
  responsavel: string;
  feita_em: string | null;
}
/** Quem já comprou, sem valor nem observação. O banco escolhe quais cada cargo recebe. */
export interface Cliente extends Pick<Contato, "id" | "nome" | "telefone" | "email" | "cidade"> {
  primeira_compra: string;
  ultimo_contato: string;
  /** Só vem do banco que já recebeu o 28. */
  partes?: ParteDoCliente[];
}
export interface Negocio {
  id: string;
  contato_id: string;
  funil_id: string;
  etapa_id: string;
  titulo: string;
  valor: number;
  prioridade: string;
  campos: Record<string, unknown>;
  responsavel: string | null;
  situacao: string;
  motivo_perda: string | null;
  proximo_contato: string | null;
  etapa_desde: string;
  criado_em: string;
  etapa: Etapa;
  contato: Contato;
  negocio_historico: { tipo: string; texto: string; autor: string | null; criado_em: string }[];
  negocio_produtos: {
    produto_id: string;
    quantidade: number;
    preco: number;
    produto: { nome: string } | null;
  }[];
  negocio_checklist: { item_id: string }[];
}
export interface Etiqueta {
  id: string;
  nome: string;
  grupo: string | null;
  cor: string | null;
}
export interface Tarefa {
  id: string;
  empresa_id: string;
  titulo: string;
  vence_em: string | null;
  responsavel: string;
  feita_em: string | null;
  contato_id: string | null;
  negocio_id: string | null;
  /** Preenchida quando a tarefa é a parte de uma venda. */
  parte_id: string | null;
  /** Do quadro de atividades (banco/69). O banco de antes não devolve. */
  situacao?: string;
  descricao?: string | null;
  criada_por?: string | null;
  contato: { nome: string } | null;
}
export interface Canal {
  id: string;
  nome: string;
  numero: string | null;
  situacao: "desligado" | "conectando" | "ligado" | "erro";
  usa_mensagens: boolean;
  usa_ligacoes: boolean;
}
export interface Conversa {
  id: string;
  canal_id: string;
  contato_id: string;
  atendente: string | null;
  situacao: "aberta" | "pendente" | "encerrada";
  nao_lidas: number;
  ultima_mensagem_em: string | null;
  /** Desde quando o cliente espera resposta. */
  esperando_desde?: string | null;
  /** O agente de IA nesta conversa: atendendo, ou já passou para uma pessoa. */
  ia?: "atendendo" | "passou" | null;
  contato: Contato;
  canal: { nome: string; situacao: Canal["situacao"]; tipo?: string };
  /** Só a última, para a lista. */
  mensagens: Mensagem[];
}
export interface Mensagem {
  id: string;
  direcao: "entrada" | "saida" | "interna";
  tipo: string;
  texto: string | null;
  arquivo?: string | null;
  arquivo_nome?: string | null;
  situacao: string;
  autor: string | null;
  /** Por que não saiu, quando há o que explicar. */
  erro?: string | null;
  /** Escrita pelo agente de IA. */
  ia?: boolean;
  criado_em: string;
}
export interface Ligacao {
  id: string;
  contato_id: string;
  canal_id: string;
  direcao: "entrada" | "saida";
  situacao: "chamando" | "tocando" | "em_ligacao" | "encerrada" | "perdida" | "recusada";
  inicio: string;
  atendida_em: string | null;
  fim: string | null;
  autor: string | null;
  contato: { nome: string; telefone: string | null };
}

const CONTATO =
  "id,nome,telefone,email,cidade,origem,observacao,responsavel,repetido_de,contato_etiquetas(etiqueta_id)";
const MENSAGEM = "id,direcao,tipo,texto,arquivo,arquivo_nome,situacao,autor,erro,ia,criado_em";

type Resposta = PromiseLike<{ data: unknown; error: unknown }>;

const lista = <T>(empresa: string, nome: string, consulta: () => Resposta, ligado = true) =>
  queryOptions({
    queryKey: ["crm", empresa, nome],
    enabled: ligado,
    queryFn: async () => {
      const { data, error } = await consulta();
      if (error) throw error;
      return data as T[];
    },
  });
const useLista = <T>(...p: Parameters<typeof lista<T>>) => useQuery(lista<T>(...p));

const da = (tabela: string, colunas: string, empresa: string) =>
  banco.from(tabela).select(colunas).eq("empresa_id", empresa);

export function useFunisDa(empresa: string) {
  return useQuery({
    queryKey: ["crm", empresa, "funis"],
    queryFn: async () => {
      const { data, error } = await da(
        "funis",
        "id,nome,ordem,modelo,funil_etapas(id,chave,nome,ordem,tipo,automatica,exige_data),funil_checklist(id,texto,ordem)",
        empresa,
      )
        .eq("ativo", true)
        .order("ordem")
        .order("nome");
      if (error) throw error;
      const linhas = data as unknown as (Pick<Funil, "id" | "nome" | "ordem" | "modelo"> & {
        funil_etapas: Etapa[];
        funil_checklist: ItemDoChecklist[];
      })[];
      return linhas.map(({ funil_etapas, funil_checklist, ...f }): Funil => ({
        ...f,
        etapas: [...funil_etapas].sort((a, b) => a.ordem - b.ordem),
        checklist: [...funil_checklist].sort((a, b) => a.ordem - b.ordem),
      }));
    },
  });
}

/** Quem perdeu o contato para um colega ainda recebe a venda antiga, e o banco manda o contato vazio. */
const contatoEscondido = (id: string): Contato => ({
  id,
  nome: "Contato de outra pessoa",
  telefone: null,
  email: null,
  cidade: null,
  origem: null,
  observacao: null,
  responsavel: null,
  repetido_de: null,
  contato_etiquetas: [],
});

export const useNegociosDa = (e: string) =>
  useLista<Negocio>(e, "negocios", () =>
    da(
      "negocios",
      `id,contato_id,funil_id,etapa_id,titulo,valor,prioridade,campos,responsavel,situacao,motivo_perda,proximo_contato,etapa_desde,criado_em,
       etapa:funil_etapas(id,chave,nome,ordem,tipo,automatica,exige_data),contato:contatos(${CONTATO}),negocio_historico(tipo,texto,autor,criado_em),
       negocio_produtos(produto_id,quantidade,preco,produto:produtos(nome)),negocio_checklist(item_id)`,
      e,
    )
      .order("etapa_desde", { ascending: false })
      .limit(1000)
      .then(({ data, error }) => ({
        error,
        data: (data as unknown as Negocio[] | null)?.map((n) => ({
          ...n,
          contato: n.contato ?? contatoEscondido(n.contato_id),
        })),
      })),
  );

export const useProdutosDa = (e: string) =>
  useLista<Produto>(e, "produtos", () => da("produtos", "id,nome,preco,ativo", e).order("nome"));

export const useCamposDa = (e: string) =>
  useLista<CampoProprio>(e, "campos", () =>
    da("campos", "id,chave,nome,tipo,opcoes", e).eq("alvo", "negocio").order("ordem").order("nome"),
  );

/** Quem pode receber uma oportunidade. O banco só entrega a lista à direção e aos gestores. */
export function useVendedoresDa(empresa: string, ligado: boolean) {
  return useQuery({
    queryKey: ["crm", empresa, "vendedores"],
    enabled: ligado,
    queryFn: async () => {
      const { data, error } = await da("acessos", "email", empresa)
        .in("perfil", ["comercial", "gestor_comercial"])
        .eq("ativo", true)
        .order("email");
      if (error) throw error;
      return [...new Set((data as unknown as { email: string }[]).map((a) => a.email))];
    },
  });
}

export const useContatosDa = (e: string, ligado = true) =>
  useLista<Contato>(
    e,
    "contatos",
    () => da("contatos", CONTATO, e).order("nome").limit(1000),
    ligado,
  );

export const lerClientes = (empresa: string) =>
  lerTudo<Cliente>(
    (de, ate) => banco.rpc("clientes_da_empresa", { p_empresa: empresa }).range(de, ate) as never,
  );

/** Endereço do gerenciador de anúncios dos clientes que a pessoa enxerga, por id do cliente. */
export const useGerenciadoresDa = (e: string) =>
  useQuery({
    queryKey: ["crm", e, "gerenciadores"],
    queryFn: async () => {
      const { data, error } = await banco.rpc("gerenciadores_da", { p_empresa: e });
      if (error) throw error;
      return new Map(
        (data as { contato_id: string; endereco: string }[]).map((g) => [g.contato_id, g.endereco]),
      );
    },
  });

export const useClientesDa = (e: string, ligado = true) =>
  useQuery({
    queryKey: ["crm", e, "clientes"],
    queryFn: () => lerClientes(e),
    enabled: ligado,
  });

const LE_CONTATOS: Perfil[] = ["admin", "gestor_comercial", "comercial", "suporte", "financeiro"];

/** Quem a pessoa pode ligar a uma tarefa. null: o cargo não liga a ninguém, e o campo some. */
export function useEscolhaDeContato(empresa: string): { id: string; nome: string }[] | null {
  const { ve } = useAcesso();
  const vendas = ve(empresa, ...LE_CONTATOS);
  const soCs = ve(empresa, "cs") && !ve(empresa, "admin");
  const contatos = useContatosDa(empresa, vendas).data ?? [];
  const clientes = useClientesDa(empresa, soCs).data ?? [];
  if (!vendas && !soCs) return null;
  const vistos = new Set(contatos.map((c) => c.id));
  return [...contatos, ...clientes.filter((c) => !vistos.has(c.id))].map(({ id, nome }) => ({
    id,
    nome,
  }));
}

export const usePartesDa = (e: string) =>
  useLista<ParteDaVenda>(e, "partes", () =>
    da("partes_da_venda", "id,nome,sugerido,prazo_dias,ativo", e).order("nome"),
  );

/** Quem pode receber uma parte da venda. */
export const useQuemCuida = (e: string) =>
  useLista<PessoaQueCuida>(e, "quem-cuida", () => banco.rpc("quem_pode_cuidar", { p_empresa: e }));

/** Quem não vende não abre os contatos: o nome do cliente vem da lista de clientes dele. */
export async function comNomes<
  T extends { contato_id: string | null; contato: { nome: string } | null },
>(empresa: string, linhas: T[], semContatos: boolean): Promise<T[]> {
  if (!semContatos || !linhas.some((l) => l.contato_id && !l.contato)) return linhas;
  const clientes = new Map((await lerClientes(empresa)).map((c) => [c.id, { nome: c.nome }]));
  return linhas.map((l) => ({
    ...l,
    contato: l.contato ?? clientes.get(l.contato_id ?? "") ?? null,
  }));
}

export const useSetoresDa = (e: string) =>
  useLista<{ id: string; nome: string }>(e, "setores", () =>
    da("setores", "id,nome", e).eq("ativo", true).order("nome"),
  );

export const useEtiquetasDa = (e: string) =>
  useLista<Etiqueta>(e, "etiquetas", () =>
    da("etiquetas", "id,nome,grupo,cor", e).order("grupo").order("nome"),
  );

const SEM_CONTATOS: Perfil[] = ["cs", "trafego", "social_media", "treinador"];
const tarefasDa = (e: string, semContatos: boolean) =>
  lista<Tarefa>(e, "tarefas", async () => {
    const r = await da(
      "tarefas",
      // "*": as colunas do quadro (banco/69) vêm quando o banco já as tem.
      "*,contato:contatos(nome)",
      e,
    )
      .order("vence_em")
      .limit(1000);
    if (r.error) return r;
    return { data: await comNomes(e, r.data as unknown as Tarefa[], semContatos), error: null };
  });

export function useTarefasDa(e: string) {
  const { ve } = useAcesso();
  return useQuery(tarefasDa(e, ve(e, ...SEM_CONTATOS)));
}

/** As de várias empresas juntas, por prazo. Cada empresa usa a mesma leitura das telas dela. */
export function useTarefasDe(empresas: string[]) {
  const { ve } = useAcesso();
  const q = useQueries({ queries: empresas.map((e) => tarefasDa(e, ve(e, ...SEM_CONTATOS))) });
  return {
    isPending: q.some((x) => x.isPending),
    error: q.find((x) => x.error)?.error ?? null,
    data: q
      .flatMap((x) => x.data ?? [])
      .sort((a, b) => (a.vence_em ?? "9").localeCompare(b.vence_em ?? "9")),
  };
}

export const useRespostasDa = (e: string, ligado = true) =>
  useLista<RespostaRapida>(
    e,
    "respostas",
    () => da("respostas_rapidas", "id,titulo,texto", e).order("titulo"),
    ligado,
  );

/** O limite de espera da empresa, em minutos. Sem linha, a tela usa o padrão. */
export const useLimiteDa = (e: string) =>
  useLista<{ espera_min: number }>(e, "limite-de-espera", () =>
    da("conversas_limites", "espera_min", e),
  );

/** O quadro da supervisão. O banco só entrega à direção e ao gestor comercial. */
export const useQuadroDa = (e: string) =>
  useQuery({
    queryKey: ["crm", e, "quadro-das-conversas"],
    queryFn: async () => {
      const { data, error } = await banco.rpc("quadro_das_conversas", { p_empresa: e });
      if (error) throw error;
      return data as LinhaDoQuadro[];
    },
  });

/** Quem pode receber uma conversa. O banco só entrega a lista a quem atende. */
export const useAtendentesDa = (e: string) =>
  useQuery({
    queryKey: ["crm", e, "atendentes"],
    queryFn: async () => {
      const { data, error } = await banco.rpc("atendentes_da", { p_empresa: e });
      if (error) throw error;
      return (data as unknown[]).map((x) =>
        typeof x === "string" ? x : (x as { atendentes_da: string }).atendentes_da,
      );
    },
  });

export const useCanaisDa = (e: string) =>
  useLista<Canal>(e, "canais", () =>
    da("canais", "id,nome,numero,situacao,usa_mensagens,usa_ligacoes", e).order("nome"),
  );

export function useConversasDa(e: string, ligado = true) {
  const ehCs = useAcesso().ve(e, "cs");
  return useLista<Conversa>(
    e,
    "conversas",
    async () => {
      const r = await da(
        "conversas",
        `id,canal_id,contato_id,atendente,situacao,nao_lidas,ultima_mensagem_em,esperando_desde,ia,
         contato:contatos(${CONTATO}),canal:canais(nome,situacao,tipo),mensagens(${MENSAGEM})`,
        e,
      )
        .order("ultima_mensagem_em", { ascending: false })
        .order("criado_em", { referencedTable: "mensagens", ascending: false })
        .limit(1, { referencedTable: "mensagens" })
        .limit(300);
      if (r.error) return r;
      const linhas = await comNomes(e, r.data as unknown as Conversa[], ehCs);
      return {
        error: null,
        data: linhas.map((c) => ({
          ...c,
          contato: { ...contatoEscondido(c.contato_id), ...c.contato },
        })),
      };
    },
    ligado,
  );
}

/** As 200 mais novas, da mais antiga para a mais nova. */
export const useMensagens = (e: string, conversa: string) =>
  useLista<Mensagem>(e, `mensagens-${conversa}`, async () => {
    const r = await banco
      .from("mensagens")
      .select(MENSAGEM)
      .eq("conversa_id", conversa)
      .order("criado_em", { ascending: false })
      .limit(200);
    return { ...r, data: r.data ? [...r.data].reverse() : null };
  });

export const useLigacoesDa = (e: string, ligado = true) =>
  useLista<Ligacao>(
    e,
    "ligacoes",
    () =>
      da(
        "ligacoes",
        "id,contato_id,canal_id,direcao,situacao,inicio,atendida_em,fim,autor,contato:contatos(nome,telefone)",
        e,
      )
        .order("inicio", { ascending: false })
        .limit(200),
    ligado,
  );

/** Grava, avisa e atualiza as telas da empresa. */
export function useGravar(empresa: string) {
  const qc = useQueryClient();
  return async (acao: Parameters<typeof executar>[0], ok?: string): Promise<boolean> => {
    const deu = await executar(acao, ok);
    await qc.invalidateQueries({ queryKey: ["crm", empresa] });
    return deu;
  };
}

/** Muda a etapa. O cartão troca de coluna na hora e volta se o banco recusar. */
export function useMoverDa(empresa: string) {
  const qc = useQueryClient();
  const gravar = useGravar(empresa);
  return (id: string, destino: Etapa, extra: Record<string, string> = {}): Promise<boolean> => {
    qc.setQueryData<Negocio[]>(["crm", empresa, "negocios"], (lista) =>
      lista?.map((n) => (n.id === id ? { ...n, etapa_id: destino.id, etapa: destino } : n)),
    );
    return gravar(
      () =>
        banco
          .from("negocios")
          .update({ etapa_id: destino.id, ...extra })
          .eq("id", id)
          .select("id"),
      `Movido para ${destino.nome}.`,
    );
  };
}

export type AcaoWhatsapp =
  | { acao: "conectar" | "consultar" | "desconectar"; canal: string }
  | { acao: "enviar" | "arquivo"; mensagem: string }
  | { acao: "anexar"; conversa: string }
  | { acao: "ligar"; canal: string; contato: string }
  | { acao: "atender" | "recusar" | "desligar"; ligacao: string }
  // Só existem na demonstração.
  | { acao: "simular_leitura"; canal: string }
  | { acao: "simular_chamada"; canal: string; contato: string };

export interface EstadoWhatsapp {
  situacao?: string;
  qr?: string;
  motivo?: string;
  url?: string;
  caminho?: string;
  token?: string;
}

/** Sobe um arquivo da conversa e devolve onde ficou. O servidor escolhe o lugar. */
export async function subirArquivo(conversa: string, arquivo: File) {
  const r = await whatsapp({ acao: "anexar", conversa });
  const { caminho, token } = r.data ?? {};
  const falha = { message: "O arquivo não subiu. Tente de novo." };
  if (r.error || !caminho || !token) return { caminho: "", error: r.error ?? falha };
  const { error } = await banco.storage
    .from("whatsapp")
    .uploadToSignedUrl(caminho, token, arquivo, {
      contentType: arquivo.type || "application/octet-stream",
    });
  return { caminho, error: error ? falha : null };
}

/**
 * Única porta para o Orkesio. A chave fica nos segredos do servidor:
 * o navegador só pede a ação e nunca a vê.
 */
export async function whatsapp(corpo: AcaoWhatsapp) {
  const { data, error } = await banco.functions.invoke("whatsapp", { body: corpo });
  let falha: { message: string } | null = null;
  if (error) {
    // A explicação em português vem no corpo da resposta, não na mensagem do erro.
    const lido =
      error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    falha = { message: lido?.mensagem ?? "O serviço do WhatsApp não respondeu. Tente de novo." };
  }
  return { data: data as EstadoWhatsapp | null, error: falha };
}

const TABELAS = [
  "negocios",
  "contatos",
  "conversas",
  "mensagens",
  "ligacoes",
  "canais",
  "tarefas",
  "reunioes",
];

/** Atualiza as telas quando algo muda no banco, sem recarregar a página. */
export function useTempoReal(empresa: string, ligado: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!ligado) return;
    let espera = 0;
    const canal = banco.channel(`crm-${empresa}`);
    for (const table of TABELAS)
      canal.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        // Várias mudanças juntas viram uma leitura só.
        window.clearTimeout(espera);
        espera = window.setTimeout(
          () => void qc.invalidateQueries({ queryKey: ["crm", empresa] }),
          150,
        );
      });
    canal.subscribe();
    return () => {
      window.clearTimeout(espera);
      void banco.removeChannel(canal);
    };
  }, [empresa, ligado, qc]);
}
