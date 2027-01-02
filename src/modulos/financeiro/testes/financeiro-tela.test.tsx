import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { dataSP, somarDias } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import type { PainelCrms } from "@/modulos/base/regras/crms";
import type { VendaGanha } from "@/modulos/financeiro/dados/financeiro";
import type {
  Contrato,
  Fechamento,
  FormaDeGanho,
  Ganho,
  Recebivel,
} from "@/modulos/financeiro/regras/financeiro";
import { Financeiro } from "@/modulos/financeiro/telas/financeiro";

if (!HTMLElement.prototype.hasPointerCapture) {
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => {};
  HTMLElement.prototype.scrollIntoView = () => {};
}
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const dados = vi.hoisted(() => ({
  recebiveis: [] as Recebivel[],
  contratos: [] as Contrato[],
  ganhos: [] as Ganho[],
  formas: [] as FormaDeGanho[],
  fechamentos: [] as Fechamento[],
  equipe: [] as string[],
  vendas: [] as VendaGanha[],
  painelCrms: { crms: [], planos: [], padroes: [], modulos: [] } as PainelCrms,
  acoes: {
    receber: vi.fn(async () => true),
    cancelar: vi.fn(async () => true),
    reabrir: vi.fn(async () => true),
    cobrarAvulsa: vi.fn(async () => true),
    criarContrato: vi.fn(async () => true),
    mudarContrato: vi.fn(async () => true),
    incluirPessoa: vi.fn(async () => true),
    combinarValor: vi.fn(async () => true),
    tirarPessoa: vi.fn(async () => true),
    criarForma: vi.fn(async () => true),
    mudarForma: vi.fn(async () => true),
    prepararMes: vi.fn(async () => true),
    mudarDatas: vi.fn(async () => true),
    fecharMes: vi.fn(async () => true),
    decidir: vi.fn(async () => true),
    pagarEquipe: vi.fn(async () => true),
  },
}));

vi.mock("@/modulos/financeiro/dados/financeiro", () => {
  const ok = <T,>(data: T) => ({ data, isPending: false, isError: false, error: null });
  return {
    useRecebiveis: () => ({ data: dados.recebiveis, isPending: false, error: null }),
    useContratos: () => ok(dados.contratos),
    useGanhos: () => ok(dados.ganhos),
    useFormasDeGanho: () => ok(dados.formas),
    useFechamentos: () => ok(dados.fechamentos),
    useEquipeDaEmpresa: () => ok(dados.equipe),
    useVendasGanhas: () => ok(dados.vendas),
    useAcoesDoFinanceiro: () => dados.acoes,
  };
});

vi.mock("@/modulos/base/dados/crms", () => ({
  usePainelCrms: () => ({ data: dados.painelCrms, isPending: false, isError: false, error: null }),
}));

const hoje = dataSP(new Date());
const mes = hoje.slice(0, 7);
const ontem = somarDias(hoje, -1);

const linha = (
  empresa_id: string,
  nome: string,
  perfil: Perfil,
  departamentos: Record<string, "ver" | "mexer"> = {},
) =>
  ({
    empresa_id,
    nome,
    tipo: "propria",
    perfil,
    marca: { id: empresa_id },
    modulos: ["crm"],
    setores: [],
    departamentos,
  }) as unknown as LinhaAcesso;

function renderCom(
  tela: React.ReactNode,
  linhas: LinhaAcesso[] = [linha("soe", "SOE", "financeiro")],
  email = "eu@exemplo.com",
) {
  return render(<AcessoProvider value={montarAcesso(email, linhas)}>{tela}</AcessoProvider>);
}

function abrirAba(nome: string) {
  const tab = screen.getByRole("tab", { name: nome });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
}

function escolher(rotulo: string, opcao: string) {
  const combo = screen.getByRole("combobox", { name: rotulo });
  fireEvent.keyDown(combo, { key: "ArrowDown" });
  fireEvent.click(screen.getByRole("option", { name: opcao }));
}

const recebivel = (x: Partial<Recebivel> = {}): Recebivel => ({
  id: "r1",
  origem: "contrato",
  empresa_id: "soe",
  cliente: "Clínica Luz",
  descricao: "Mensalidade",
  valor: 800,
  vence_em: hoje,
  paga_em: null,
  forma: null,
  cancelada_em: null,
  motivo: null,
  ...x,
});

const ganho = (x: Partial<Ganho> = {}): Ganho => ({
  id: "g1",
  empresa_id: "soe",
  email: "ana@exemplo.com",
  descricao: "Comissão: Clínica Luz",
  valor: 200,
  vence_em: hoje,
  situacao: "previsto",
  adiantado: false,
  competencia: `${mes}-01`,
  pagar_ate: null,
  pago_em: null,
  decidido_por: null,
  observacao: null,
  forma: { atraso: "espera" },
  ...x,
});

const forma = (x: Partial<FormaDeGanho> = {}): FormaDeGanho => ({
  id: "f1",
  empresa_id: "soe",
  email: "ana@exemplo.com",
  tipo: "percentual",
  valor: 10,
  repete: "uma_vez",
  base: "proprias",
  atraso: "espera",
  observacao: null,
  desde: "2026-01-01",
  ate: null,
  ...x,
});

const contrato = (x: Partial<Contrato> = {}): Contrato => ({
  id: "c1",
  empresa_id: "soe",
  contato_id: "ct1",
  crm_id: null,
  negocio_id: "n1",
  servico: "Tráfego pago",
  valor_fechamento: 1000,
  fechamento_vence_em: hoje,
  mensalidade: 500,
  primeira_mensalidade: hoje,
  abre_em: "2026-01-01",
  corta_em: null,
  observacao: null,
  contato: { nome: "Clínica Luz" },
  crm: null,
  contrato_pessoas: [],
  ...x,
});

beforeEach(() => {
  dados.recebiveis = [];
  dados.contratos = [];
  dados.ganhos = [];
  dados.formas = [];
  dados.fechamentos = [];
  dados.equipe = ["ana@exemplo.com", "eu@exemplo.com"];
  dados.vendas = [];
  dados.painelCrms = { crms: [], planos: [], padroes: [], modulos: [] };
  for (const fn of Object.values(dados.acoes)) fn.mockClear();
});

describe("tela Financeiro", () => {
  it("filtro por empresa muda os números", () => {
    dados.recebiveis = [
      recebivel({ id: "r1", empresa_id: "soe", valor: 1000, paga_em: hoje, forma: "pix" }),
      recebivel({ id: "r2", empresa_id: "b2b", valor: 500, paga_em: hoje, forma: "pix" }),
    ];
    dados.ganhos = [
      ganho({ id: "g1", empresa_id: "soe", valor: 200, situacao: "liberado" }),
      ganho({ id: "g2", empresa_id: "b2b", valor: 100, situacao: "liberado" }),
    ];
    renderCom(<Financeiro />, [linha("soe", "SOE", "super"), linha("b2b", "B2B", "super")]);

    const numeros = screen.getByRole("region", { name: "Números do mês" });
    expect(numeros.textContent).toContain(fmtReais(1500));
    expect(numeros.textContent).toContain(fmtReais(300));

    escolher("Empresa", "SOE");
    expect(numeros.textContent).toContain(fmtReais(1000));
    expect(numeros.textContent).toContain(fmtReais(200));
    expect(numeros.textContent).not.toContain(fmtReais(1500));

    escolher("Empresa", "B2B");
    expect(numeros.textContent).toContain(fmtReais(500));
    expect(numeros.textContent).toContain(fmtReais(100));
  });

  it("marcar como paga chama receber com data e forma", async () => {
    const r = recebivel();
    dados.recebiveis = [r];
    renderCom(<Financeiro empresa="soe" />);

    fireEvent.click(
      screen.getByRole("button", { name: "Marcar como paga Clínica Luz: Mensalidade" }),
    );
    fireEvent.change(screen.getByLabelText("Data do pagamento"), { target: { value: ontem } });
    escolher("Forma", "Boleto");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pagamento" }));

    await vi.waitFor(() => expect(dados.acoes.receber).toHaveBeenCalledWith(r, ontem, "boleto"));
    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: "Confirmar pagamento" })).toBeNull(),
    );
  });

  it("quem só vê (departamentos {financeiro:'ver'}) não tem botões", () => {
    dados.recebiveis = [recebivel()];
    dados.contratos = [contrato()];
    dados.formas = [forma()];
    dados.ganhos = [
      ganho({ situacao: "liberado" }),
      ganho({ id: "g2", situacao: "pago", pago_em: hoje }),
    ];
    dados.fechamentos = [
      {
        empresa_id: "soe",
        mes: `${mes}-01`,
        abre_em: "2020-01-01",
        corta_em: "2020-01-15",
        pagar_ate: "2020-01-20",
        observacao: null,
        fechado_em: null,
        fechado_por: null,
      },
    ];
    renderCom(<Financeiro empresa="soe" />, [
      linha("soe", "SOE", "trafego", { financeiro: "ver" }),
    ]);

    expect(screen.queryByRole("button", { name: "Preparar mês" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Marcar como paga/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Cancelar/ })).toBeNull();

    abrirAba("Contratos");
    expect(screen.queryByRole("button", { name: "Novo contrato" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Editar contrato/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Pessoas do contrato/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Cobrança avulsa/ })).toBeNull();

    abrirAba("A pagar à equipe");
    expect(screen.queryByRole("button", { name: /Mudar datas/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Fechar mês/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Marcar repasse/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Desfazer repasse/ })).toBeNull();

    abrirAba("Formas de pagamento");
    expect(screen.queryByRole("button", { name: "Nova forma" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Editar forma/ })).toBeNull();
  });

  it("o financeiro não edita a própria forma", () => {
    dados.formas = [
      forma({ id: "f1", email: "eu@exemplo.com" }),
      forma({ id: "f2", email: "ana@exemplo.com" }),
    ];
    renderCom(<Financeiro empresa="soe" />);

    abrirAba("Formas de pagamento");
    expect(screen.getByText("eu@exemplo.com")).toBeTruthy();
    expect(screen.getByText("ana@exemplo.com")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Editar forma de eu@exemplo\.com/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Editar forma de ana@exemplo\.com/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Nova forma" }));
    const pessoa = screen.getByRole("combobox", { name: "Pessoa" });
    fireEvent.keyDown(pessoa, { key: "ArrowDown" });
    expect(screen.getByRole("option", { name: "ana@exemplo.com" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "eu@exemplo.com" })).toBeNull();
  });

  it("só o diretor vê Liberar/Segurar", async () => {
    const g = ganho({
      id: "g-decide",
      vence_em: "2020-01-10",
      situacao: "previsto",
      forma: { atraso: "decide" },
    });
    dados.ganhos = [g];

    const { unmount } = renderCom(<Financeiro empresa="soe" />);
    abrirAba("A pagar à equipe");
    fireEvent.click(screen.getByRole("button", { name: "Ver ganhos de ana@exemplo.com" }));
    expect(screen.getByText("Diretoria decide")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Liberar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Segurar/ })).toBeNull();
    unmount();

    renderCom(<Financeiro empresa="soe" />, [linha("soe", "SOE", "super")]);
    abrirAba("A pagar à equipe");
    fireEvent.click(screen.getByRole("button", { name: "Ver ganhos de ana@exemplo.com" }));
    const btnLiberar = screen.getByRole("button", {
      name: "Liberar Comissão: Clínica Luz de ana@exemplo.com",
    });
    expect(
      screen.getByRole("button", { name: "Segurar Comissão: Clínica Luz de ana@exemplo.com" }),
    ).toBeTruthy();

    fireEvent.click(btnLiberar);
    fireEvent.change(screen.getByLabelText("Observação"), { target: { value: "Aprovado" } });
    fireEvent.click(screen.getByRole("button", { name: "Liberar" }));

    await vi.waitFor(() =>
      expect(dados.acoes.decidir).toHaveBeenCalledWith(g, "liberar", "Aprovado"),
    );
  });

  it("criar forma grava o que foi digitado", async () => {
    renderCom(<Financeiro empresa="soe" />);
    abrirAba("Formas de pagamento");
    fireEvent.click(screen.getByRole("button", { name: "Nova forma" }));

    escolher("Pessoa", "ana@exemplo.com");
    escolher("Tipo", "Fixo");
    fireEvent.change(screen.getByLabelText("Valor (R$)"), { target: { value: "2.500,00" } });
    fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2027-01-01" } });
    fireEvent.change(screen.getByLabelText("Observação"), { target: { value: "Salário base" } });

    expect(screen.getByText(/Resumo:/)).toBeTruthy();
    const salvar = screen.getByRole("button", { name: "Salvar forma" });
    expect(salvar).not.toBeDisabled();
    fireEvent.click(salvar);

    await vi.waitFor(() =>
      expect(dados.acoes.criarForma).toHaveBeenCalledWith({
        empresa_id: "soe",
        email: "ana@exemplo.com",
        tipo: "fixo",
        valor: 2500,
        repete: "todo_mes",
        base: null,
        atraso: "espera",
        observacao: "Salário base",
        desde: "2027-01-01",
        ate: null,
      }),
    );
  });

  it("repasse manda só os ids liberados", async () => {
    dados.ganhos = [
      ganho({ id: "g-lib-1", situacao: "liberado", valor: 300, competencia: `${mes}-01` }),
      ganho({ id: "g-lib-2", situacao: "liberado", valor: 150, competencia: `${mes}-01` }),
      ganho({ id: "g-lib-outro", situacao: "liberado", valor: 90, competencia: "2020-01-01" }),
      ganho({ id: "g-prev", situacao: "previsto", valor: 400, competencia: `${mes}-01` }),
      ganho({ id: "g-seg", situacao: "segurado", valor: 50, competencia: `${mes}-01` }),
      ganho({
        id: "g-pago",
        situacao: "pago",
        valor: 200,
        competencia: `${mes}-01`,
        pago_em: hoje,
      }),
    ];
    renderCom(<Financeiro empresa="soe" />);
    abrirAba("A pagar à equipe");

    fireEvent.click(screen.getByRole("button", { name: "Marcar repasse de ana@exemplo.com" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(new RegExp("450,00"))).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar repasse" }));

    await vi.waitFor(() =>
      expect(dados.acoes.pagarEquipe).toHaveBeenCalledWith(["g-lib-1", "g-lib-2"], hoje),
    );
  });
});
