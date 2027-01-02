import { useState, type FormEvent } from "react";

import { Campo, Carregando, Cartao, Escolha, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAcesso, type Empresa } from "@/lib/acesso";
import { fmtData } from "@/lib/formato";
import { emTexto } from "@/modulos/base/regras/crms";
import { lerReais } from "@/modulos/crm/regras/oportunidade";
import {
  useAcoesDoFinanceiro,
  useEquipeDaEmpresa,
  useFormasDeGanho,
} from "@/modulos/financeiro/dados/financeiro";
import { mexeDinheiro } from "@/modulos/financeiro/regras/acesso";
import {
  ROTULO_ATRASO,
  ROTULO_TIPO,
  faltaNaForma,
  paraForma,
  resumoDaForma,
  type FormaDeGanho,
  type FormaDigitada,
  type TipoDeForma,
} from "@/modulos/financeiro/regras/financeiro";

const TIPOS = (Object.keys(ROTULO_TIPO) as TipoDeForma[]).map((v) => ({
  v,
  l: ROTULO_TIPO[v],
}));

const ATRASOS = (Object.keys(ROTULO_ATRASO) as FormaDeGanho["atraso"][]).map((v) => ({
  v,
  l: ROTULO_ATRASO[v],
}));

const BASES = [
  { v: "proprias", l: "Vendas que a pessoa fecha" },
  { v: "empresa", l: "Todas as vendas da empresa" },
];

export function Formas({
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
  const q = useFormasDeGanho();
  const [nova, setNova] = useState(false);
  const [editando, setEditando] = useState<FormaDeGanho | null>(null);

  const empresasEditaveis = minhas.filter((e) => mexeDinheiro(e.id, acesso));
  const editaveisNoFiltro = empresaId
    ? empresasEditaveis.filter((e) => e.id === empresaId)
    : empresasEditaveis;

  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;

  const lista = empresaId ? q.data.filter((f) => f.empresa_id === empresaId) : q.data;
  const grupos = new Map<string, FormaDeGanho[]>();
  for (const f of lista) {
    const itens = grupos.get(f.email);
    if (itens) itens.push(f);
    else grupos.set(f.email, [f]);
  }
  const pessoas = [...grupos].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="grid gap-3">
      {editaveisNoFiltro.length > 0 && (
        <div className="flex justify-end">
          <Button onClick={() => setNova(true)}>Nova forma</Button>
        </div>
      )}
      {pessoas.length === 0 ? (
        <Vazio>Nenhuma forma de pagamento.</Vazio>
      ) : (
        <ul className="grid gap-3">
          {pessoas.map(([email, itens]) => (
            <li key={email}>
              <Cartao className="grid gap-2">
                <p className="font-medium break-words">{email}</p>
                <ul className="divide-y">
                  {itens.map((f) => {
                    const encerrada = f.ate !== null && f.ate < hoje;
                    // Quem não é super não mexe na própria forma de pagamento.
                    const podeEditar =
                      mexeDinheiro(f.empresa_id, acesso) &&
                      (acesso.souSuper || f.email !== acesso.email);
                    const resumo = resumoDaForma(f);
                    return (
                      <li
                        key={f.id}
                        className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 break-words">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{resumo}</span>
                            {encerrada && <Badge variant="outline">Encerrada</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {nomeEmpresa(f.empresa_id)}
                            {f.tipo !== "fixo" && ` · ${ROTULO_ATRASO[f.atraso]}`} · Desde{" "}
                            {fmtData(f.desde)}
                            {f.ate ? ` até ${fmtData(f.ate)}` : ""}
                          </p>
                          {f.observacao && (
                            <p className="text-xs text-muted-foreground">{f.observacao}</p>
                          )}
                        </div>
                        {podeEditar && (
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Editar forma de ${email}: ${resumo}`}
                            onClick={() => setEditando(f)}
                          >
                            Editar
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Cartao>
            </li>
          ))}
        </ul>
      )}
      {nova && (
        <FormForma
          empresas={empresasEditaveis}
          empresaInicial={editaveisNoFiltro[0]?.id ?? empresasEditaveis[0]?.id ?? ""}
          hoje={hoje}
          fechar={() => setNova(false)}
        />
      )}
      {editando && (
        <FormForma
          forma={editando}
          empresas={minhas}
          empresaInicial={editando.empresa_id}
          hoje={hoje}
          fechar={() => setEditando(null)}
        />
      )}
    </div>
  );
}

function FormForma({
  forma,
  empresas,
  empresaInicial,
  hoje,
  fechar,
}: {
  forma?: FormaDeGanho;
  empresas: Empresa[];
  empresaInicial: string;
  hoje: string;
  fechar: () => void;
}) {
  const acesso = useAcesso();
  const acoes = useAcoesDoFinanceiro();
  const editando = forma !== undefined;
  const [enviando, setEnviando] = useState(false);

  const [form, setForm] = useState<FormaDigitada>(() =>
    forma
      ? {
          empresa_id: forma.empresa_id,
          email: forma.email,
          tipo: forma.tipo,
          valor: emTexto(forma.valor),
          repete: forma.repete,
          base: forma.base ?? "proprias",
          atraso: forma.atraso,
          observacao: forma.observacao ?? "",
          desde: forma.desde,
          ate: forma.ate ?? "",
        }
      : {
          empresa_id: empresaInicial,
          email: "",
          tipo: "percentual",
          valor: "",
          repete: "uma_vez",
          base: "proprias",
          atraso: "espera",
          observacao: "",
          desde: hoje,
          ate: "",
        },
  );

  const equipeQ = useEquipeDaEmpresa(editando ? "" : form.empresa_id);
  const pessoas = editando
    ? [form.email]
    : (equipeQ.data ?? []).filter((e) => acesso.souSuper || e !== acesso.email);

  function trocarTipo(tipo: TipoDeForma) {
    const repete = tipo === "fixo" || tipo === "por_cliente" ? "todo_mes" : "uma_vez";
    setForm((prev) => ({ ...prev, tipo, repete }));
  }

  const erro =
    !acesso.souSuper && form.email === acesso.email
      ? "Você não pode mexer na própria forma de pagamento."
      : faltaNaForma(form);

  const valorNum = lerReais(form.valor);
  const valorValido = valorNum > 0 && (form.tipo !== "percentual" || valorNum <= 100);
  const opcoesQuando = [
    { v: "uma_vez", l: form.tipo === "fixo" ? "Uma vez" : "Só no primeiro pagamento" },
    { v: "todo_mes", l: "Todo mês" },
  ];

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (erro) return;
    setEnviando(true);
    const ok = editando
      ? await acoes.mudarForma(forma.id, paraForma(form))
      : await acoes.criarForma({
          empresa_id: form.empresa_id,
          email: form.email,
          tipo: form.tipo,
          ...paraForma(form),
        });
    setEnviando(false);
    if (ok) fechar();
  }

  return (
    <Janela
      titulo={editando ? "Editar forma de pagamento" : "Nova forma de pagamento"}
      descricao="Defina como a pessoa ganha nesta empresa."
      fechar={fechar}
    >
      <form onSubmit={(e) => void salvar(e)} className="grid gap-3">
        <Campo rotulo="Empresa">
          <Escolha
            rotulo="Empresa"
            disabled={editando}
            value={form.empresa_id}
            onChange={(v) => setForm((p) => ({ ...p, empresa_id: v, email: "" }))}
            opcoes={empresas.map((e) => ({ v: e.id, l: e.nome }))}
          />
        </Campo>
        <Campo rotulo="Pessoa">
          <Escolha
            rotulo="Pessoa"
            placeholder="Escolha a pessoa"
            disabled={editando}
            value={form.email}
            onChange={(v) => setForm((p) => ({ ...p, email: v }))}
            opcoes={pessoas.map((e) => ({ v: e, l: e }))}
          />
        </Campo>
        <Campo rotulo="Tipo">
          <Escolha
            rotulo="Tipo"
            disabled={editando}
            value={form.tipo}
            onChange={(v) => trocarTipo(v as TipoDeForma)}
            opcoes={TIPOS}
          />
        </Campo>
        <Campo rotulo={form.tipo === "percentual" ? "Percentual (%)" : "Valor (R$)"}>
          <Input
            aria-label={form.tipo === "percentual" ? "Percentual (%)" : "Valor (R$)"}
            placeholder={form.tipo === "percentual" ? "10" : "0,00"}
            value={form.valor}
            onChange={(e) => setForm((p) => ({ ...p, valor: e.target.value }))}
          />
        </Campo>
        {form.tipo !== "por_implantacao" && (
          <Campo rotulo="Quando">
            <Escolha
              rotulo="Quando"
              value={form.repete}
              onChange={(v) => setForm((p) => ({ ...p, repete: v as FormaDeGanho["repete"] }))}
              opcoes={opcoesQuando}
            />
          </Campo>
        )}
        {form.tipo === "percentual" && (
          <Campo rotulo="Sobre o quê">
            <Escolha
              rotulo="Sobre o quê"
              value={form.base}
              onChange={(v) => setForm((p) => ({ ...p, base: v as "proprias" | "empresa" }))}
              opcoes={BASES}
            />
          </Campo>
        )}
        {form.tipo !== "fixo" && (
          <Campo rotulo="Se o cliente atrasar">
            <Escolha
              rotulo="Se o cliente atrasar"
              value={form.atraso}
              onChange={(v) => setForm((p) => ({ ...p, atraso: v as FormaDeGanho["atraso"] }))}
              opcoes={ATRASOS}
            />
          </Campo>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Desde">
            <Input
              aria-label="Desde"
              type="date"
              value={form.desde}
              onChange={(e) => setForm((p) => ({ ...p, desde: e.target.value }))}
            />
          </Campo>
          <Campo rotulo="Até (opcional)">
            <Input
              aria-label="Até (opcional)"
              type="date"
              value={form.ate}
              onChange={(e) => setForm((p) => ({ ...p, ate: e.target.value }))}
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
        {valorValido && (
          <p className="rounded-md bg-muted px-3 py-2 text-sm break-words">
            Resumo:{" "}
            {resumoDaForma({
              tipo: form.tipo,
              valor: valorNum,
              repete: form.tipo === "por_implantacao" ? "uma_vez" : form.repete,
              base: form.tipo === "percentual" ? form.base : null,
            })}
          </p>
        )}
        {erro && <p className="text-sm text-muted-foreground">{erro}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button type="submit" disabled={enviando || erro !== null}>
            Salvar forma
          </Button>
        </div>
      </form>
    </Janela>
  );
}
