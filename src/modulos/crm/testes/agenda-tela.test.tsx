import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { dataSP, fmtData, instanteSP, somarDias } from "@/lib/formato";
import { segundaDe } from "@/lib/semana";
import type { ItemDaAgenda, Reuniao } from "@/modulos/crm/regras/agenda";
import { Agenda } from "@/modulos/crm/telas/empresa/agenda";

const estadoAgenda = vi.hoisted(() => ({
  itens: [] as ItemDaAgenda[],
  veTodos: false,
  vendedores: [] as string[],
  carregando: false,
  erro: null as unknown,
}));

const escolha = vi.hoisted(() => ({
  contatos: [{ id: "c1", nome: "Escola Demo" }] as { id: string; nome: string }[] | null,
}));

const acoes = vi.hoisted(() => ({
  salvarReuniao: vi.fn<() => Promise<boolean>>(),
  salvarTarefa: vi.fn<() => Promise<boolean>>(),
  mudarContato: vi.fn<() => Promise<boolean>>(),
  concluir: vi.fn<() => Promise<boolean>>(),
}));

vi.mock("@/modulos/crm/dados/agenda", () => ({
  useAgendaDa: () => estadoAgenda,
  useAgendaDoGrupo: () => estadoAgenda,
  useEquipeDaReuniao: () => ({ data: [] }),
  useAcoesDaAgenda: () => acoes,
}));

vi.mock("@/modulos/crm/dados/google", () => ({
  useGoogleAgenda: () => ({ configurado: false, conta: null }),
  useEspelhoDoGoogle: () => [],
  useOcupados: () => ({}),
}));
vi.mock("@/modulos/crm/dados/empresa", () => ({
  useEscolhaDeContato: () => escolha.contatos,
}));

beforeAll(() => {
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = () => {};
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = () => {};
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

function criarReuniao(
  id: string,
  titulo: string,
  dia: string,
  horaInicio: string,
  horaFim: string,
  responsavel: string,
  local: string | null = null,
): ItemDaAgenda {
  const inicio = instanteSP(dia, horaInicio).toISOString();
  const fim = instanteSP(dia, horaFim).toISOString();
  const reuniao: Reuniao = {
    id,
    titulo,
    contato_id: "c1",
    contato: { nome: "Escola Demo" },
    inicio,
    fim,
    responsavel,
    local,
    observacao: null,
    realizada_em: null,
  };
  return {
    chave: `reuniao-${id}`,
    tipo: "reuniao",
    id,
    titulo,
    contato_id: "c1",
    contato: "Escola Demo",
    inicio,
    responsavel,
    concluido: false,
    atrasado: false,
    reuniao,
  };
}

function criarTarefa(
  id: string,
  titulo: string,
  dia: string,
  hora: string,
  responsavel: string | null,
  atrasado = false,
): ItemDaAgenda {
  return {
    chave: `tarefa-${id}`,
    tipo: "tarefa",
    id,
    titulo,
    contato_id: null,
    contato: null,
    inicio: instanteSP(dia, hora).toISOString(),
    responsavel,
    concluido: false,
    atrasado,
    reuniao: null,
  };
}

function abrir(email: string, perfil: Perfil) {
  const linhas = [
    {
      empresa_id: "soe-sales",
      nome: "SOE Sales",
      tipo: "propria",
      perfil,
      modulos: ["crm"],
    },
  ];
  return render(
    <AcessoProvider value={montarAcesso(email, linhas as unknown as LinhaAcesso[])}>
      <Agenda empresa="soe-sales" />
    </AcessoProvider>,
  );
}

describe("tela da agenda do CRM", () => {
  const hoje = dataSP(new Date());
  const segunda = segundaDe(hoje);

  beforeEach(() => {
    vi.clearAllMocks();
    estadoAgenda.itens = [];
    estadoAgenda.veTodos = false;
    estadoAgenda.vendedores = [];
    estadoAgenda.carregando = false;
    estadoAgenda.erro = null;
    acoes.salvarReuniao.mockResolvedValue(true);
    acoes.salvarTarefa.mockResolvedValue(true);
    acoes.mudarContato.mockResolvedValue(true);
    acoes.concluir.mockResolvedValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  it("vendedor não vê o filtro de vendedor", () => {
    estadoAgenda.veTodos = false;
    estadoAgenda.vendedores = ["ana@exemplo.com"];
    estadoAgenda.itens = [
      criarReuniao("r1", "Diagnóstico da Ana", segunda, "09:00", "10:00", "ana@exemplo.com"),
    ];

    abrir("ana@exemplo.com", "comercial");

    expect(screen.queryByRole("combobox", { name: "Vendedor" })).not.toBeInTheDocument();
    expect(screen.getByText("Diagnóstico da Ana")).toBeInTheDocument();
  });

  it("administrador vê o filtro e filtra por vendedor", () => {
    estadoAgenda.veTodos = true;
    estadoAgenda.vendedores = ["admin@exemplo.com", "ana@exemplo.com", "bia@exemplo.com"];
    estadoAgenda.itens = [
      criarReuniao("r1", "Reunião da Ana", segunda, "09:00", "10:00", "ana@exemplo.com"),
      criarReuniao("r2", "Reunião da Bia", segunda, "11:00", "12:00", "bia@exemplo.com"),
      criarTarefa("t1", "Retorno sem responsável", segunda, "14:00", null),
    ];

    abrir("admin@exemplo.com", "admin");

    const filtro = screen.getByRole("combobox", { name: "Vendedor" });
    expect(filtro).toBeInTheDocument();
    expect(screen.getByText("Reunião da Ana")).toBeInTheDocument();
    expect(screen.getByText("Reunião da Bia")).toBeInTheDocument();
    expect(screen.getByText("Retorno sem responsável")).toBeInTheDocument();

    fireEvent.keyDown(filtro, { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: "bia@exemplo.com" }));

    expect(screen.getByText("Reunião da Bia")).toBeInTheDocument();
    expect(screen.queryByText("Reunião da Ana")).not.toBeInTheDocument();
    expect(screen.queryByText("Retorno sem responsável")).not.toBeInTheDocument();
  });

  it("atrasado de semana anterior aparece na faixa acima da semana com a data", () => {
    const semanaPassada = somarDias(segunda, -3);
    estadoAgenda.veTodos = false;
    estadoAgenda.vendedores = ["ana@exemplo.com"];
    estadoAgenda.itens = [
      criarTarefa("t-antiga", "Enviar proposta", semanaPassada, "09:00", "ana@exemplo.com", true),
    ];

    abrir("ana@exemplo.com", "comercial");

    const faixa = screen.getByRole("region", { name: "Atrasados de semanas anteriores" });
    expect(within(faixa).getByText("Enviar proposta")).toBeInTheDocument();
    expect(within(faixa).getByText("Atrasada")).toBeInTheDocument();
    expect(within(faixa).getByText(new RegExp(fmtData(semanaPassada)))).toBeInTheDocument();
  });

  it("reunião com fim antes do início mostra o motivo e não é salva", () => {
    estadoAgenda.veTodos = false;
    estadoAgenda.vendedores = ["ana@exemplo.com"];

    abrir("ana@exemplo.com", "comercial");

    fireEvent.click(screen.getByRole("button", { name: "Novo compromisso" }));
    const janela = screen.getByRole("dialog");

    fireEvent.change(within(janela).getByLabelText("Título"), {
      target: { value: "Apresentação" },
    });
    fireEvent.change(within(janela).getByLabelText("Início"), {
      target: { value: `${segunda}T14:00` },
    });
    expect(within(janela).getByLabelText("Fim")).toHaveValue(`${segunda}T15:00`);

    fireEvent.change(within(janela).getByLabelText("Fim"), {
      target: { value: `${segunda}T13:00` },
    });
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));

    expect(within(janela).getByRole("alert")).toHaveTextContent(
      "O fim precisa ser depois do início.",
    );
    expect(acoes.salvarReuniao).not.toHaveBeenCalled();
  });

  it("conflito avisa com status e ainda permite salvar", async () => {
    estadoAgenda.veTodos = false;
    estadoAgenda.vendedores = ["ana@exemplo.com"];
    estadoAgenda.itens = [
      criarReuniao("r1", "Reunião marcada antes", segunda, "14:00", "15:00", "ana@exemplo.com"),
    ];

    abrir("ana@exemplo.com", "comercial");

    fireEvent.click(screen.getByRole("button", { name: "Novo compromisso" }));
    const janela = screen.getByRole("dialog");

    fireEvent.change(within(janela).getByLabelText("Título"), {
      target: { value: "Nova reunião" },
    });
    fireEvent.change(within(janela).getByLabelText("Início"), {
      target: { value: `${segunda}T14:30` },
    });

    expect(within(janela).getByRole("status")).toHaveTextContent("Reunião marcada antes");

    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(acoes.salvarReuniao).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("mudar o início da reunião desloca o fim mantendo a duração", () => {
    const amanha = somarDias(segunda, 1);
    estadoAgenda.veTodos = false;
    estadoAgenda.vendedores = ["ana@exemplo.com"];
    estadoAgenda.itens = [
      criarReuniao("r1", "Diagnóstico", segunda, "09:00", "10:30", "ana@exemplo.com"),
    ];

    abrir("ana@exemplo.com", "comercial");

    fireEvent.click(screen.getByRole("button", { name: /Diagnóstico/ }));
    const janela = screen.getByRole("dialog");

    fireEvent.change(within(janela).getByLabelText("Início"), {
      target: { value: `${amanha}T14:00` },
    });

    expect(within(janela).getByLabelText("Fim")).toHaveValue(`${amanha}T15:30`);
  });
});
