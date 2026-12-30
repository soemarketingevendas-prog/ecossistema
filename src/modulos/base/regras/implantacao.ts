import type { Acesso } from "@/lib/acesso";

import { GESTORA, gereCrms } from "./crms";

// Espelho de banco/61-implantacao.sql. Quem decide é o banco.
export type SituacaoDaEtapa = "pendente" | "feita" | "nao_se_aplica";
export interface Etapa {
  n: number;
  /** O sistema confere e marca: ninguém marca à mão. */
  sozinha: boolean;
  situacao: SituacaoDaEtapa;
  nota?: string | null;
  por?: string | null;
  em?: string | null;
}
export interface Implantacao {
  empresa: string;
  nome: string;
  responsavel: string | null;
  responsavel_cs: string | null;
  iniciada_em: string;
  concluida_em: string | null;
  parada_motivo: string | null;
  /** Grupo liberado antes da hora pelo Diretor do grupo ou pelo Implantador. 1 = nenhum. */
  liberado_ate: number;
  liberado_motivo: string | null;
  etapas: Etapa[];
  formulario?: FormularioDaFicha | null;
  parada_em?: string | null;
  /** Quando a última etapa foi resolvida. */
  avancou_em?: string | null;
  treinamento?: Treinamento | null;
  historico?: FatoDoHistorico[];
}
export interface PainelDeImplantacao {
  implantacoes: Implantacao[];
  /** Quem pode ser responsável. Vazio para quem não troca responsável. */
  pessoas: string[];
  libera: boolean;
}
/** O que a direção do cliente lê: sem observação nem responsável. */
export interface MinhaImplantacao {
  concluida_em: string | null;
  etapas: Etapa[];
  formulario?: FormularioDaFicha | null;
}

export const GRUPOS = [
  "Cadastro Base",
  "Operação",
  "Atendimento",
  "Integrações e Personalização",
] as const;
/** Na ordem: a etapa 1 é a primeira. Quatro por grupo. */
export const ETAPAS = [
  "Dados do cliente recebidos",
  "Plano e módulos ligados",
  "Direção do cliente com acesso",
  "Equipe do cliente cadastrada",
  "Funil e etapas configurados",
  "Campos do card e motivos de perda",
  "Distribuição de leads (rodízio)",
  "Contatos antigos importados",
  "Número de WhatsApp conectado",
  "Regra de quando ninguém responde",
  "Boas-vindas automática",
  "Agente de IA",
  "Formulário ou página de captação",
  "Conexão de anúncios",
  "Treinamento da equipe",
  "Entrega: cliente confirma que está usando",
] as const;
export const ROTULO_ETAPA: Record<SituacaoDaEtapa, string> = {
  pendente: "Pendente",
  feita: "Feita",
  nao_se_aplica: "Não se aplica",
};

export const nomeDaEtapa = (n: number) => `${n}. ${ETAPAS[n - 1] ?? ""}`;
export const grupoDa = (n: number) => Math.floor((n - 1) / 4) + 1;
const resolvida = (e: Etapa) => e.situacao !== "pendente";
export const resolvidas = (etapas: Etapa[]) => etapas.filter(resolvida).length;
/** A primeira que falta; null quando não falta nenhuma. */
export const etapaAtual = (etapas: Etapa[]) => etapas.find((e) => !resolvida(e)) ?? null;

/** Por que a etapa ainda não abre; null quando abre. */
export function travaDa(i: Pick<Implantacao, "etapas" | "liberado_ate">, n: number) {
  const prontasAte = (ate: number) => i.etapas.filter((e) => e.n <= ate).every(resolvida);
  if (grupoDa(n) > i.liberado_ate && !prontasAte((grupoDa(n) - 1) * 4))
    return "Abre quando o grupo anterior terminar";
  if (n === 16 && !prontasAte(15)) return "Abre com as outras etapas resolvidas";
  return null;
}

export type Andamento = "andando" | "parada" | "concluida";
export const ROTULO_ANDAMENTO: Record<Andamento, string> = {
  andando: "Em andamento",
  parada: "Parada",
  concluida: "Concluída",
};
export const andamentoDa = (i: Pick<Implantacao, "concluida_em" | "parada_motivo">): Andamento =>
  i.concluida_em ? "concluida" : i.parada_motivo ? "parada" : "andando";
/** Chegou a vez do treinamento (etapa 15) e ele ainda não foi dado. */
export const emTreinamento = (i: Implantacao) =>
  !i.concluida_em && i.etapas[14]?.situacao === "pendente" && travaDa(i, 15) === null;
export const diasDesde = (iso: string, agora: Date) =>
  Math.max(0, Math.floor((agora.getTime() - new Date(iso).getTime()) / 86_400_000));

/**
 * Na SOE Sales, o painel de todas: quem administra os CRMs e quem pode ser responsável por uma.
 * Na empresa cliente, a direção lê a dela.
 */
export function telaDeImplantacao(empresa: string, a: Acesso): "painel" | "cliente" | null {
  if (empresa === GESTORA)
    return gereCrms(a) || a.ve(GESTORA, "cs", "treinador", "suporte") ? "painel" : null;
  const cliente = a.empresas.find((e) => e.id === empresa)?.tipo === "cliente";
  return cliente && a.pode(empresa, "admin") ? "cliente" : null;
}
export const veImplantacaoDa = (empresa: string, a: Acesso) =>
  telaDeImplantacao(empresa, a) !== null;

// Formulário de implantação (banco/62): o cliente preenche por um link e a etapa 1 é marcada sozinha.
export interface PessoaDaEquipe {
  nome: string;
  email: string;
  funcao: string | null;
}
export interface RespostasDeImplantacao {
  razao: string;
  cnpj: string;
  cidade: string;
  uf: string;
  admin_nome: string;
  admin_whatsapp: string;
  admin_email: string;
  equipe: PessoaDaEquipe[];
  whatsapp_crm: string;
  horario: string;
  caminho: string | null;
  contatos_antigos: boolean;
  anuncia: string[];
  treinamento: string | null;
}
export interface FormularioDaFicha {
  respostas: RespostasDeImplantacao | null;
  enviado_em: string | null;
  /** Quem da equipe preencheu; null quando veio pelo link. A direção do cliente não recebe. */
  preenchido_por?: string | null;
  vence_em?: string | null;
  /** Só vem enquanto o link está aberto. */
  codigo?: string | null;
}
/** O que a página aberta pelo link recebe: nada além do nome da empresa. */
export interface FormularioDeImplantacao {
  empresa: string;
  gestora: string | null;
  marca: string | null;
  cor: string | null;
  logo: string | null;
  texto: string;
  politica: string | null;
  situacao: "aberto" | "recebido";
}
export const ANUNCIOS: Record<string, string> = {
  meta: "Meta (Facebook e Instagram)",
  google: "Google",
  tiktok: "TikTok",
  outro: "Outro",
  nao: "Não anuncia",
};
export const linkDaImplantacao = (site: string, codigo: string) => `${site}/i/${codigo}`;
export const fmtCnpj = (c: string) =>
  c.length === 14
    ? `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`
    : c;
/** Marcar "Não anuncia" tira as outras, e marcar outra tira o "Não anuncia". */
export const marcarAnuncio = (atuais: string[], qual: string, marcar: boolean) =>
  !marcar
    ? atuais.filter((a) => a !== qual)
    : qual === "nao"
      ? ["nao"]
      : [...atuais.filter((a) => a !== "nao" && a !== qual), qual];

// Avisos da implantação (banco/64): histórico da ficha, treinamento na agenda e quem está sem andar.
export interface FatoDoHistorico {
  tipo: string;
  texto: string;
  autor: string | null;
  em: string;
}
export interface Treinamento {
  inicio: string;
  fim: string;
  responsavel: string;
  realizada_em: string | null;
}
/** O mesmo prazo dos lembretes do banco. */
export const DIAS_SEM_AVANCO = 7;
/** Dias desde a última etapa resolvida. Concluída ou parada não conta. */
export const diasSemAvanco = (
  i: Pick<Implantacao, "concluida_em" | "parada_motivo" | "avancou_em">,
  agora: Date,
) => (i.concluida_em || i.parada_motivo || !i.avancou_em ? 0 : diasDesde(i.avancou_em, agora));
export const precisaDeAtencao = (
  i: Pick<Implantacao, "concluida_em" | "parada_motivo" | "avancou_em">,
  agora: Date,
) => !i.concluida_em && (!!i.parada_motivo || diasSemAvanco(i, agora) >= DIAS_SEM_AVANCO);
