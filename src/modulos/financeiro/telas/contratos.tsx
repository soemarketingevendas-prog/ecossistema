import { useState, type FormEvent } from "react";

import {
  Campo,
  Carregando,
  Cartao,
  Escolha,
  Falha,
  Vazio,
  type Opcao,
} from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAcesso, type Empresa } from "@/lib/acesso";
import { fmtData } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import { usePainelCrms } from "@/modulos/base/dados/crms";
import { emTexto, veValores } from "@/modulos/base/regras/crms";
import { lerReais } from "@/modulos/crm/regras/oportunidade";
import {
  useAcoesDoFinanceiro,
  useContratos,
  useEquipeDaEmpresa,
  useVendasGanhas,
} from "@/modulos/financeiro/dados/financeiro";
import { mexeDinheiro } from "@/modulos/financeiro/regras/acesso";
import {
  ROTULO_PAPEL,
  faltaNoContrato,
  nomeDoCliente,
  paraContrato,
  type Contrato,
  type ContratoDigitado,
  type Papel,
  type PessoaDoContrato,
} from "@/modulos/financeiro/regras/financeiro";

const PAPEIS: Opcao[] = (Object.keys(ROTULO_PAPEL) as Papel[]).map((v) => ({
  v,
  l: ROTULO_PAPEL[v],
}));

function formatarCombinado(p: PessoaDoContrato): string {
  if (p.valor == null) return "forma padrão";
  return p.papel === "vendeu" ? `${p.valor.toLocaleString("pt-BR")}%` : fmtReais(p.valor);
}

export function Contratos({
  empresaId,
  minhas,
  hoje,
  nomeEmpresa,
}: {
  empresaId: string | null;
  minhas: Empresa[];
  hoje: string;
  nomeEmpresa: (id: string) => string;
}) {
  const acesso = useAcesso();
  const q = useContratos();
  const [novo, setNovo] = useState(false);
  const [editando, setEditando] = useState<Contrato | null>(null);
  const [pessoasDe, setPessoasDe] = useState<string | null>(null);
  const [avulsaDe, setAvulsaDe] = useState<Contrato | null>(null);

  const empresasElegiveis = minhas.filter(
    (e) => mexeDinheiro(e.id, acesso) && !e.modulos.includes("aulas"),
  );
  const elegiveisNoFiltro = empresaId
    ? empresasElegiveis.filter((e) => e.id === empresaId)
    : empresasElegiveis;

  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;

  const todos = q.data;
  const lista = empresaId ? todos.filter((c) => c.empresa_id === empresaId) : todos;
  const contratoPessoas = pessoasDe ? todos.find((c) => c.id === pessoasDe) : undefined;

  return (
    <div className="grid gap-3">
      {elegiveisNoFiltro.length > 0 && (
        <div className="flex justify-end">
          <Button onClick={() => setNovo(true)}>Novo contrato</Button>
        </div>
      )}
      {lista.length === 0 ? (
        <Vazio>Nenhum contrato.</Vazio>
      ) : (
        <ul className="grid gap-3">
          {lista.map((c) => {
            const cliente = nomeDoCliente(c);
            const encerrado = c.corta_em !== null && c.corta_em < hoje;
            const podeEditar = mexeDinheiro(c.empresa_id, acesso);
            return (
              <li key={c.id}>
                <Cartao className="grid gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 break-words">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">
                          {cliente} — {c.servico}
                        </p>
                        {encerrado && <Badge variant="outline">Encerrado</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">{nomeEmpresa(c.empresa_id)}</p>
                    </div>
                    {podeEditar && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Editar contrato de ${cliente}`}
                          onClick={() => setEditando(c)}
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Pessoas do contrato de ${cliente}`}
                          onClick={() => setPessoasDe(c.id)}
                        >
                          Pessoas
                        </Button>
                        {!c.crm_id && (
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Cobrança avulsa de ${cliente}`}
                            onClick={() => setAvulsaDe(c)}
                          >
                            Cobrança avulsa
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="grid gap-1 text-sm text-muted-foreground">
                    {c.crm_id ? (
                      <p>Valores em Clientes e CRMs</p>
                    ) : (
                      <p>
                        Fechamento:{" "}
                        {c.valor_fechamento > 0
                          ? `${fmtReais(c.valor_fechamento)}${c.fechamento_vence_em ? ` (vence ${fmtData(c.fechamento_vence_em)})` : ""}`
                          : "—"}{" "}
                        · Mensalidade:{" "}
                        {c.mensalidade > 0
                          ? `${fmtReais(c.mensalidade)}${c.primeira_mensalidade ? ` (a partir de ${fmtData(c.primeira_mensalidade)})` : ""}`
                          : "—"}
                      </p>
                    )}
                    <p>
                      Abertura: {fmtData(c.abre_em)}
                      {c.corta_em ? ` · Corte: ${fmtData(c.corta_em)}` : ""}
                    </p>
                    {c.observacao && <p className="break-words">{c.observacao}</p>}
                  </div>
                  {c.contrato_pessoas.length > 0 && (
                    <ul className="flex flex-wrap gap-2 pt-1">
                      {c.contrato_pessoas.map((p) => (
                        <li
                          key={p.id}
                          className="rounded-md border bg-muted/50 px-2 py-1 text-xs break-words"
                        >
                          {p.email} · {ROTULO_PAPEL[p.papel]}
                          {p.valor != null && ` (${formatarCombinado(p)})`}
                        </li>
                      ))}
                    </ul>
                  )}
                </Cartao>
              </li>
            );
          })}
        </ul>
      )}
      {novo && (
        <FormContrato
          todos={todos}
          empresas={empresasElegiveis}
          empresaInicial={elegiveisNoFiltro[0]?.id ?? empresasElegiveis[0]?.id ?? ""}
          hoje={hoje}
          fechar={() => setNovo(false)}
        />
      )}
      {editando && (
        <FormContrato
          contrato={editando}
          todos={todos}
          empresas={empresasElegiveis}
          empresaInicial={editando.empresa_id}
          hoje={hoje}
          fechar={() => setEditando(null)}
        />
      )}
      {contratoPessoas && (
        <JanelaPessoas contrato={contratoPessoas} fechar={() => setPessoasDe(null)} />
      )}
      {avulsaDe && <JanelaAvulsa contrato={avulsaDe} hoje={hoje} fechar={() => setAvulsaDe(null)} />}
    </div>
  );
}

function FormContrato({
  contrato,
  todos,
  empresas,
  empresaInicial,
  hoje,
  fechar,
}: {
  contrato?: Contrato;
  todos: Contrato[];
  empresas: Empresa[];
  empresaInicial: string;
  hoje: string;
  fechar: () => void;
}) {
  const acesso = useAcesso();
  const acoes = useAcoesDoFinanceiro();
  const editando = contrato !== undefined;
  const comCrms = !editando && veValores(acesso);

  const [empresa, setEmpresa] = useState(empresaInicial);
  const [origemKey, setOrigemKey] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [form, setForm] = useState<ContratoDigitado>(() =>
    contrato
      ? {
          servico: contrato.servico,
          valor_fechamento: contrato.valor_fechamento > 0 ? emTexto(contrato.valor_fechamento) : "",
          fechamento_vence_em: contrato.fechamento_vence_em ?? "",
          mensalidade: contrato.mensalidade > 0 ? emTexto(contrato.mensalidade) : "",
          primeira_mensalidade: contrato.primeira_mensalidade ?? "",
          abre_em: contrato.abre_em,
          corta_em: contrato.corta_em ?? "",
          observacao: contrato.observacao ?? "",
        }
      : {
          servico: "",
          valor_fechamento: "",
          fechamento_vence_em: "",
          mensalidade: "",
          primeira_mensalidade: "",
          abre_em: hoje,
          corta_em: "",
          observacao: "",
        },
  );

  const vendasQ = useVendasGanhas(editando ? "" : empresa);
  const painelQ = usePainelCrms(comCrms);

  const negociosUsados = new Set(todos.map((c) => c.negocio_id).filter(Boolean));
  const crmsUsados = new Set(todos.map((c) => c.crm_id).filter(Boolean));

  const vendasDisponiveis = (vendasQ.data ?? []).filter((v) => !negociosUsados.has(v.id));
  const crmsDisponiveis = comCrms
    ? (painelQ.data?.crms ?? []).filter(
        (c) => c.tipo === "cliente" && c.marca === empresa && !crmsUsados.has(c.id),
      )
    : [];

  const opcoesOrigem: Opcao[] = [
    ...vendasDisponiveis.map((v) => ({
      v: `venda:${v.id}`,
      l: `${v.contato?.nome ?? "Cliente"} — ${v.titulo} (${fmtReais(v.valor)})`,
      grupo: "Vendas",
    })),
    ...crmsDisponiveis.map((c) => ({
      v: `crm:${c.id}`,
      l: c.nome,
      grupo: "CRMs vendidos",
    })),
  ];

  const isCrm = editando ? contrato.crm_id !== null : origemKey.startsWith("crm:");
  const erro =
    !editando && !origemKey ? "Escolha de onde vem o contrato." : faltaNoContrato(form, isCrm);

  function escolherOrigem(v: string) {
    setOrigemKey(v);
    if (v.startsWith("venda:")) {
      const id = v.slice(6);
      const venda = vendasDisponiveis.find((x) => x.id === id);
      if (venda) {
        setForm((prev) => ({
          ...prev,
          servico: venda.titulo,
          valor_fechamento: venda.valor > 0 ? emTexto(venda.valor) : "",
        }));
      }
    }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (erro) return;
    setEnviando(true);
    let ok = false;
    if (editando) {
      ok = await acoes.mudarContrato(contrato.id, paraContrato(form, isCrm));
    } else if (origemKey.startsWith("venda:")) {
      const venda = vendasDisponiveis.find((x) => x.id === origemKey.slice(6));
      if (venda) {
        ok = await acoes.criarContrato(
          { empresa_id: empresa, contato_id: venda.contato_id, negocio_id: venda.id },
          paraContrato(form, false),
        );
      }
    } else if (origemKey.startsWith("crm:")) {
      const crm = crmsDisponiveis.find((x) => x.id === origemKey.slice(4));
      if (crm) {
        ok = await acoes.criarContrato(
          { empresa_id: empresa, crm_id: crm.id },
          paraContrato(form, true),
        );
      }
    }
    setEnviando(false);
    if (ok) fechar();
  }

  const carregandoOrigens = !editando && (vendasQ.isPending || (comCrms && painelQ.isPending));

  return (
    <Janela
      larga
      titulo={editando ? `Editar contrato — ${nomeDoCliente(contrato)}` : "Novo contrato"}
      descricao={
        editando
          ? "Informar o corte cancela as mensalidades depois dele."
          : "As pessoas escolhidas na venda entram sozinhas."
      }
      fechar={fechar}
    >
      <form onSubmit={(e) => void salvar(e)} className="grid gap-3">
        {!editando && (
          <>
            <Campo rotulo="Empresa">
              <Escolha
                rotulo="Empresa"
                value={empresa}
                onChange={(v) => {
                  setEmpresa(v);
                  setOrigemKey("");
                }}
                opcoes={empresas.map((e) => ({ v: e.id, l: e.nome }))}
              />
            </Campo>
            <Campo rotulo="De onde vem">
              {carregandoOrigens ? (
                <Carregando />
              ) : opcoesOrigem.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma venda sem contrato nesta empresa. O contrato nasce de uma venda fechada no
                  Pipeline.
                </p>
              ) : (
                <Escolha
                  rotulo="De onde vem"
                  placeholder="Escolha a venda ou CRM"
                  value={origemKey}
                  onChange={escolherOrigem}
                  opcoes={opcoesOrigem}
                />
              )}
            </Campo>
          </>
        )}
        <Campo rotulo="Serviço">
          <Input
            aria-label="Serviço"
            value={form.servico}
            onChange={(e) => setForm((p) => ({ ...p, servico: e.target.value }))}
          />
        </Campo>
        {isCrm ? (
          <p className="text-sm text-muted-foreground">Valores em Clientes e CRMs.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Valor do fechamento (R$)">
              <Input
                aria-label="Valor do fechamento (R$)"
                placeholder="0,00"
                value={form.valor_fechamento}
                onChange={(e) => setForm((p) => ({ ...p, valor_fechamento: e.target.value }))}
              />
            </Campo>
            <Campo rotulo="Vencimento do fechamento">
              <Input
                aria-label="Vencimento do fechamento"
                type="date"
                value={form.fechamento_vence_em}
                onChange={(e) => setForm((p) => ({ ...p, fechamento_vence_em: e.target.value }))}
              />
            </Campo>
            <Campo rotulo="Mensalidade (R$)">
              <Input
                aria-label="Mensalidade (R$)"
                placeholder="0,00"
                value={form.mensalidade}
                onChange={(e) => setForm((p) => ({ ...p, mensalidade: e.target.value }))}
              />
            </Campo>
            <Campo rotulo="Primeira mensalidade">
              <Input
                aria-label="Primeira mensalidade"
                type="date"
                value={form.primeira_mensalidade}
                onChange={(e) => setForm((p) => ({ ...p, primeira_mensalidade: e.target.value }))}
              />
            </Campo>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Abertura">
            <Input
              aria-label="Abertura"
              type="date"
              value={form.abre_em}
              onChange={(e) => setForm((p) => ({ ...p, abre_em: e.target.value }))}
            />
          </Campo>
          <Campo rotulo="Corte (opcional)">
            <Input
              aria-label="Corte (opcional)"
              type="date"
              value={form.corta_em}
              onChange={(e) => setForm((p) => ({ ...p, corta_em: e.target.value }))}
            />
          </Campo>
        </div>
        <Campo rotulo="Observação">
          <Textarea
            aria-label="Observação"
            value={form.observacao}
            onChange={(e) => setForm((p) => ({ ...p, observacao: e.target.value }))}
          />
        </Campo>
        {erro && <p className="text-sm text-muted-foreground">{erro}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button type="submit" disabled={enviando || erro !== null}>
            {editando ? "Salvar contrato" : "Criar contrato"}
          </Button>
        </div>
      </form>
    </Janela>
  );
}

function JanelaPessoas({ contrato, fechar }: { contrato: Contrato; fechar: () => void }) {
  const acesso = useAcesso();
  const acoes = useAcoesDoFinanceiro();
  const equipeQ = useEquipeDaEmpresa(contrato.empresa_id);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [valorEditado, setValorEditado] = useState("");
  const [tirando, setTirando] = useState<PessoaDoContrato | null>(null);
  const [email, setEmail] = useState("");
  const [papel, setPapel] = useState<Papel>("atende");
  const [valorNovo, setValorNovo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const podeIncluir = (equipeQ.data ?? []).filter((e) => acesso.souSuper || e !== acesso.email);

  const valorValido = (texto: string, p: Papel) => {
    if (!texto.trim()) return true;
    const n = lerReais(texto);
    return n > 0 && (p !== "vendeu" || n <= 100);
  };

  async function salvarValor(p: PessoaDoContrato) {
    if (!valorValido(valorEditado, p.papel)) return;
    setEnviando(true);
    const v = valorEditado.trim() ? lerReais(valorEditado) : null;
    const ok = await acoes.combinarValor(p.id, v);
    setEnviando(false);
    if (ok) setEditandoId(null);
  }

  async function incluir(e: FormEvent) {
    e.preventDefault();
    if (!email || !valorValido(valorNovo, papel)) return;
    setEnviando(true);
    const v = valorNovo.trim() ? lerReais(valorNovo) : null;
    const ok = await acoes.incluirPessoa(contrato, { email, papel, valor: v });
    setEnviando(false);
    if (ok) {
      setEmail("");
      setValorNovo("");
    }
  }

  return (
    <Janela
      titulo={`Pessoas — ${nomeDoCliente(contrato)}`}
      descricao="Quem participa deste contrato. Valor vazio usa a forma padrão da pessoa."
      fechar={fechar}
    >
      <div className="grid gap-4">
        {contrato.contrato_pessoas.length === 0 ? (
          <Vazio>Nenhuma pessoa vinculada.</Vazio>
        ) : (
          <ul className="divide-y rounded-lg border">
            {contrato.contrato_pessoas.map((p) => {
              const bloqueado = !acesso.souSuper && p.email === acesso.email;
              const emEdicao = editandoId === p.id;
              return (
                <li key={p.id} className="grid gap-2 px-3 py-2.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 break-words">
                      <p className="font-medium">{p.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {ROTULO_PAPEL[p.papel]} · {formatarCombinado(p)}
                      </p>
                    </div>
                    {!bloqueado && !emEdicao && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Editar valor de ${p.email} (${ROTULO_PAPEL[p.papel]})`}
                          onClick={() => {
                            setEditandoId(p.id);
                            setValorEditado(emTexto(p.valor));
                          }}
                        >
                          Editar valor
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Tirar ${p.email} (${ROTULO_PAPEL[p.papel]})`}
                          onClick={() => setTirando(p)}
                        >
                          Tirar
                        </Button>
                      </div>
                    )}
                  </div>
                  {emEdicao && (
                    <div className="flex flex-wrap items-end gap-2">
                      <Campo
                        rotulo={p.papel === "vendeu" ? "Valor combinado (%)" : "Valor combinado (R$)"}
                        className="min-w-0 flex-1"
                      >
                        <Input
                          aria-label={`Valor combinado de ${p.email}`}
                          placeholder="Vazio usa a forma padrão"
                          value={valorEditado}
                          onChange={(e) => setValorEditado(e.target.value)}
                        />
                      </Campo>
                      <Button
                        size="sm"
                        disabled={enviando || !valorValido(valorEditado, p.papel)}
                        onClick={() => void salvarValor(p)}
                      >
                        Salvar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditandoId(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <form onSubmit={(e) => void incluir(e)} className="grid gap-3 border-t pt-3">
          <p className="text-sm font-medium">Incluir pessoa</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Pessoa">
              <Escolha
                rotulo="Pessoa"
                placeholder="Escolha a pessoa"
                value={email}
                onChange={setEmail}
                opcoes={podeIncluir.map((e) => ({ v: e, l: e }))}
              />
            </Campo>
            <Campo rotulo="Papel">
              <Escolha
                rotulo="Papel"
                value={papel}
                onChange={(v) => setPapel(v as Papel)}
                opcoes={PAPEIS}
              />
            </Campo>
          </div>
          <Campo
            rotulo={papel === "vendeu" ? "Valor combinado (%) — opcional" : "Valor combinado (R$) — opcional"}
          >
            <Input
              aria-label={papel === "vendeu" ? "Valor combinado (%)" : "Valor combinado (R$)"}
              placeholder="Vazio usa a forma padrão"
              value={valorNovo}
              onChange={(e) => setValorNovo(e.target.value)}
            />
          </Campo>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={fechar}>
              Fechar
            </Button>
            <Button
              type="submit"
              disabled={enviando || !email || !valorValido(valorNovo, papel)}
            >
              Incluir
            </Button>
          </div>
        </form>
      </div>
      {tirando && (
        <Confirmar
          titulo="Tirar pessoa"
          descricao={`Tirar ${tirando.email} (${ROTULO_PAPEL[tirando.papel]}) deste contrato?`}
          botao="Tirar"
          fechar={() => setTirando(null)}
          aoConfirmar={() => acoes.tirarPessoa(tirando.id)}
        />
      )}
    </Janela>
  );
}

function JanelaAvulsa({
  contrato,
  hoje,
  fechar,
}: {
  contrato: Contrato;
  hoje: string;
  fechar: () => void;
}) {
  const acoes = useAcoesDoFinanceiro();
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [venceEm, setVenceEm] = useState(hoje);
  const [enviando, setEnviando] = useState(false);

  const valorNum = lerReais(valor);
  const invalido = !descricao.trim() || !(valorNum > 0) || !venceEm;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (invalido) return;
    setEnviando(true);
    const ok = await acoes.cobrarAvulsa(contrato, {
      descricao: descricao.trim(),
      valor: valorNum,
      vence_em: venceEm,
    });
    setEnviando(false);
    if (ok) fechar();
  }

  return (
    <Janela
      titulo={`Cobrança avulsa — ${nomeDoCliente(contrato)}`}
      descricao="Não gera ganho para a equipe."
      fechar={fechar}
    >
      <form onSubmit={(e) => void salvar(e)} className="grid gap-3">
        <Campo rotulo="Descrição">
          <Input
            aria-label="Descrição"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
          />
        </Campo>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Valor (R$)">
            <Input
              aria-label="Valor (R$)"
              placeholder="0,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Vencimento">
            <Input
              aria-label="Vencimento"
              type="date"
              value={venceEm}
              onChange={(e) => setVenceEm(e.target.value)}
            />
          </Campo>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button type="submit" disabled={enviando || invalido}>
            Criar cobrança
          </Button>
        </div>
      </form>
    </Janela>
  );
}
