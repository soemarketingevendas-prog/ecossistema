import type { Setor } from "@/lib/acesso";

/** Tabela da auditoria: como se chama na tela e de que departamento é. */
const TABELAS: Record<string, [string, Setor]> = {
  contatos: ["contato", "comercial"],
  negocios: ["negócio", "comercial"],
  campanhas: ["campanha", "comercial"],
  captacao_lgpd: ["autorização e privacidade", "tecnologia"],
  alunos: ["aluno", "operacao"],
  aulas: ["aula", "operacao"],
  agendamentos: ["agendamento", "operacao"],
  instrutores: ["instrutor", "operacao"],
  instrutor_documentos: ["documento do instrutor", "operacao"],
  veiculos: ["veículo", "operacao"],
  regras_aula: ["regra das aulas", "operacao"],
  pacotes: ["venda de pacote", "financeiro"],
  tabela_pacotes: ["tabela de preços", "financeiro"],
  repasses: ["repasse", "financeiro"],
  regras_repasse: ["regra de repasse", "financeiro"],
  instrutor_pagamento: ["dados de pagamento do instrutor", "financeiro"],
  licencas: ["contrato de CRM", "financeiro"],
  cobrancas: ["cobrança de CRM", "financeiro"],
  acessos: ["acesso", "tecnologia"],
  acessos_suporte: ["pedido de acesso ao cliente", "tecnologia"],
  cargos: ["cargo", "tecnologia"],
  canais: ["canal de atendimento", "tecnologia"],
  integracoes: ["integração", "tecnologia"],
  funis: ["funil", "tecnologia"],
  funil_etapas: ["etapa do funil", "tecnologia"],
  empresas: ["empresa", "tecnologia"],
  empresa_modulos: ["módulo da empresa", "tecnologia"],
  marcas: ["marca", "tecnologia"],
};
const ACOES: Record<string, string> = { INSERT: "Criou", UPDATE: "Mudou", DELETE: "Apagou" };

export const tabelasDo = (d: Setor) => Object.keys(TABELAS).filter((t) => TABELAS[t]?.[1] === d);
export const departamentoDa = (tabela: string): Setor | null => TABELAS[tabela]?.[1] ?? null;
/** "Mudou: repasse". Com dois-pontos não é preciso acertar o gênero. */
export const fraseDe = (acao: string, tabela: string) =>
  `${ACOES[acao] ?? acao}: ${TABELAS[tabela]?.[0] ?? tabela}`;

export interface Mudanca {
  campo: string;
  antes: string;
  depois: string;
}
type Linha = Record<string, unknown> | null;
/** Mudam sozinhos ou só servem ao banco. */
const DE_DENTRO = [
  "id",
  "criado_em",
  "alterado_em",
  "alterado_por",
  "telefone_chave",
  "etapa_desde",
];
const escrito = (v: unknown) =>
  v === null || v === undefined || v === ""
    ? "vazio"
    : typeof v === "boolean"
      ? v
        ? "sim"
        : "não"
      : typeof v === "object"
        ? JSON.stringify(v)
        : String(v);

/** O que mudou, campo a campo. Criar e apagar mostram só o que estava preenchido. */
export function mudancasDe(antes: Linha, depois: Linha): Mudanca[] {
  const campos = [...new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})])];
  return campos
    .filter((c) => !DE_DENTRO.includes(c))
    .map((campo) => ({
      campo: campo.replaceAll("_", " "),
      antes: escrito(antes?.[campo]),
      depois: escrito(depois?.[campo]),
    }))
    .filter((m) => m.antes !== m.depois);
}

export const ROTULO_TIPO_ERRO: Record<string, string> = {
  tela: "A tela parou",
  leitura: "Não carregou",
  gravacao: "Não salvou",
};
