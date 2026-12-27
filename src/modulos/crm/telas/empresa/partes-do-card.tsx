import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Campo, Escolha } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { fmtDataHora } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import {
  banco,
  useFunisDa,
  useGravar,
  useNegociosDa,
  useProdutosDa,
  useTarefasDa,
  useVendedoresDa,
  type CampoProprio,
  type Funil,
  type Negocio,
} from "@/modulos/crm/dados/empresa";
import { entrada } from "@/modulos/crm/regras/etapas";
import { faltaNoChecklist, lerReais, somaDosProdutos } from "@/modulos/crm/regras/oportunidade";

import { LinhaDaTarefa, NovaTarefa } from "./tarefas";

interface Parte {
  empresa: string;
  negocio: Negocio;
  podeMudar: boolean;
}

export function ChecklistDoCard({
  empresa,
  negocio: n,
  podeMudar,
  itens,
}: Parte & { itens: Funil["checklist"] }) {
  const gravar = useGravar(empresa);
  if (itens.length === 0) return null;
  const falta = faltaNoChecklist(itens, n.negocio_checklist);
  return (
    <fieldset className="grid gap-1.5 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">
        Checklist: {itens.length - falta.length} de {itens.length}
      </legend>
      {itens.map((i) => {
        const feito = !falta.includes(i);
        return (
          <label key={i.id} className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-foreground"
              disabled={!podeMudar}
              checked={feito}
              onChange={() =>
                void gravar(() =>
                  feito
                    ? banco
                        .from("negocio_checklist")
                        .delete()
                        .eq("negocio_id", n.id)
                        .eq("item_id", i.id)
                        .select("item_id")
                    : banco
                        .from("negocio_checklist")
                        .insert({ negocio_id: n.id, funil_id: n.funil_id, item_id: i.id })
                        .select("item_id"),
                )
              }
            />
            {i.texto}
          </label>
        );
      })}
      {falta.length > 0 && n.situacao === "aberto" && (
        <p className="text-xs text-muted-foreground">A venda só pode ser ganha com tudo marcado.</p>
      )}
    </fieldset>
  );
}

/** O banco guarda duas casas. Arredondar aqui faz a lista e o total baterem. */
const centesimos = (texto: string) => Math.round(lerReais(texto) * 100) / 100;

export function ProdutosDoCard({ empresa, negocio: n, podeMudar }: Parte) {
  const catalogo = useProdutosDa(empresa);
  const gravar = useGravar(empresa);
  const [produto, setProduto] = useState("");
  const [quantidade, setQuantidade] = useState("1");
  const [preco, setPreco] = useState("");
  const [salvando, setSalvando] = useState(false);
  const itens = n.negocio_produtos;
  const livres = (catalogo.data ?? []).filter(
    (p) => p.ativo && !itens.some((i) => i.produto_id === p.id),
  );

  // O valor do card acompanha os produtos. Ver a regra no desenho: o banco não soma sozinho.
  // Soma o que está gravado: a lista da tela pode estar atrás de outro clique ou de um colega.
  async function salvar(acao: Parameters<typeof gravar>[0]) {
    setSalvando(true);
    const ok =
      (await gravar(acao)) &&
      (await gravar(async () => {
        const { data, error } = await banco
          .from("negocio_produtos")
          .select("quantidade,preco")
          .eq("negocio_id", n.id);
        if (error) return { data: null, error };
        const valor = somaDosProdutos(data as unknown as { quantidade: number; preco: number }[]);
        return banco.from("negocios").update({ valor }).eq("id", n.id).select("id");
      }, "Produtos salvos."));
    setSalvando(false);
    return ok;
  }
  async function incluir(e: FormEvent) {
    e.preventDefault();
    const novo = {
      empresa_id: empresa,
      negocio_id: n.id,
      produto_id: produto,
      quantidade: centesimos(quantidade),
      preco: centesimos(preco),
    };
    const ok = await salvar(() => banco.from("negocio_produtos").insert(novo).select("produto_id"));
    if (!ok) return;
    setProduto("");
    setQuantidade("1");
    setPreco("");
  }
  return (
    <div className="grid gap-3">
      {itens.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum produto. O valor é o que está escrito em Dados.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border text-sm">
          {itens.map((i) => (
            <li key={i.produto_id} className="flex items-center gap-2 px-3 py-1.5">
              <span className="min-w-0 flex-1">
                <span className="block break-words">{i.produto?.nome ?? "Produto"}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {i.quantidade.toLocaleString("pt-BR")} x {fmtReais(i.preco)}
                </span>
              </span>
              <span className="tabular-nums">{fmtReais(somaDosProdutos([i]))}</span>
              {podeMudar && (
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={salvando}
                  aria-label={`Tirar ${i.produto?.nome ?? "produto"}`}
                  onClick={() =>
                    void salvar(() =>
                      banco
                        .from("negocio_produtos")
                        .delete()
                        .eq("negocio_id", n.id)
                        .eq("produto_id", i.produto_id)
                        .select("produto_id"),
                    )
                  }
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
          <li className="flex justify-between px-3 py-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{fmtReais(somaDosProdutos(itens))}</span>
          </li>
        </ul>
      )}
      {podeMudar && livres.length > 0 && (
        <form onSubmit={incluir} className="grid gap-3">
          <Campo rotulo="Produto">
            <Escolha
              rotulo="Produto"
              placeholder="Escolha o produto"
              value={produto}
              onChange={(id) => {
                setProduto(id);
                setPreco(String(livres.find((p) => p.id === id)?.preco ?? "").replace(".", ","));
              }}
              opcoes={livres.map((p) => ({ v: p.id, l: p.nome }))}
            />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Quantidade">
              <Input
                aria-label="Quantidade"
                inputMode="decimal"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
              />
            </Campo>
            <Campo rotulo="Preço de cada (R$)">
              <Input
                aria-label="Preço de cada (R$)"
                inputMode="decimal"
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
              />
            </Campo>
          </div>
          <Button
            type="submit"
            variant="outline"
            disabled={
              salvando || !produto || !(centesimos(quantidade) > 0) || !(lerReais(preco) >= 0)
            }
          >
            Adicionar produto
          </Button>
        </form>
      )}
      {podeMudar && catalogo.data?.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Os produtos são cadastrados em Pipeline, Configurar, Produtos.
        </p>
      )}
    </div>
  );
}

export function TarefasDoCard({
  empresa,
  negocio: n,
  podeCriar,
}: {
  empresa: string;
  negocio: Negocio;
  podeCriar: boolean;
}) {
  const q = useTarefasDa(empresa);
  const [nova, setNova] = useState(false);
  const minhas = (q.data ?? [])
    .filter((t) => t.negocio_id === n.id)
    .sort((a, b) => Number(!!a.feita_em) - Number(!!b.feita_em));
  return (
    <div className="grid gap-3">
      {minhas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma tarefa nesta oportunidade.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {minhas.map((t) => (
            <li key={t.id}>
              <LinhaDaTarefa
                empresa={empresa}
                tarefa={{ ...t, contato: null }}
                podeMexer={podeCriar}
              />
            </li>
          ))}
        </ul>
      )}
      {podeCriar && (
        <Button type="button" variant="outline" onClick={() => setNova(true)}>
          Nova tarefa
        </Button>
      )}
      {nova && (
        <NovaTarefa
          empresa={empresa}
          contato={n.contato_id}
          negocio={n.id}
          fechar={() => setNova(false)}
        />
      )}
    </div>
  );
}

export function HistoricoDoCard({ empresa, negocio, podeMudar }: Parte) {
  const { email } = useAcesso();
  const gravar = useGravar(empresa);
  const [nota, setNota] = useState("");
  async function anotar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () =>
        banco
          .from("negocio_historico")
          .insert({ negocio_id: negocio.id, tipo: "nota", texto: nota.trim(), autor: email })
          .select("id"),
      "Anotação salva.",
    );
    if (ok) setNota("");
  }
  const passos = [...negocio.negocio_historico].sort((a, b) =>
    b.criado_em.localeCompare(a.criado_em),
  );
  return (
    <div className="grid gap-3">
      {podeMudar && (
        <form onSubmit={anotar} className="flex gap-2">
          <Input
            aria-label="Anotação"
            placeholder="Escreva uma anotação"
            maxLength={500}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
          <Button type="submit" variant="outline" disabled={!nota.trim()}>
            Anotar
          </Button>
        </form>
      )}
      {passos.length === 0 && <p className="text-sm text-muted-foreground">Nada anotado ainda.</p>}
      <ul className="grid gap-2 text-sm">
        {passos.map((h, i) => (
          <li key={i} className="border-l-2 pl-2">
            <span className="block break-words whitespace-pre-wrap">
              {h.tipo === "etapa" ? `Mudou de ${h.texto}` : h.texto}
            </span>
            <span className="block text-xs text-muted-foreground">
              {h.autor ?? "Sistema"}, {fmtDataHora(h.criado_em)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Quem não vê a lista da equipe só assume o que está sem dono. */
export function ResponsavelDoCard({ empresa, negocio: n }: Omit<Parte, "podeMudar">) {
  const { email, pode } = useAcesso();
  const gravar = useGravar(empresa);
  const troca = pode(empresa, "admin", "gestor_comercial");
  const vendedores = useVendedoresDa(empresa, troca);
  const negocios = useNegociosDa(empresa);
  // Este card e os outros abertos do contato. Venda ganha ou perdida fica com quem a fez.
  const juntos = [
    n.id,
    ...(negocios.data ?? [])
      .filter((x) => x.contato_id === n.contato_id && x.situacao === "aberto" && x.id !== n.id)
      .map((x) => x.id),
  ];
  // O contato vai junto: sem ele, o novo responsável não conseguiria abrir a ficha.
  const trocar = async (responsavel: string) =>
    (await gravar(() =>
      banco.from("contatos").update({ responsavel }).eq("id", n.contato_id).select("id"),
    )) &&
    gravar(
      () => banco.from("negocios").update({ responsavel }).in("id", juntos).select("id"),
      "Responsável alterado.",
    );
  if (troca) {
    const opcoes = [
      ...new Set([...(vendedores.data ?? []), email, ...(n.responsavel ? [n.responsavel] : [])]),
    ].sort();
    return (
      <Campo rotulo="Responsável">
        <Escolha
          rotulo="Responsável"
          placeholder="Sem responsável"
          value={n.responsavel ?? ""}
          onChange={(v) => {
            if (v && v !== n.responsavel) void trocar(v);
          }}
          opcoes={opcoes.map((v) => ({ v, l: v }))}
        />
      </Campo>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>
        <span className="block text-xs text-muted-foreground">Responsável</span>
        {n.responsavel ?? "Sem responsável"}
      </span>
      {n.responsavel === null && pode(empresa, "comercial", "suporte") && (
        <Button type="button" variant="outline" onClick={() => void trocar(email)}>
          Assumir
        </Button>
      )}
    </div>
  );
}

/** Aberto: passa. Ganho: fica ganho aqui e abre outro lá, para a venda não sumir dos indicadores. */
export function OutroFunil({ empresa, negocio: n }: Omit<Parte, "podeMudar">) {
  const { email } = useAcesso();
  const funis = useFunisDa(empresa);
  const gravar = useGravar(empresa);
  const [destino, setDestino] = useState<Funil | null>(null);
  const atual = funis.data?.find((f) => f.id === n.funil_id);
  const outros = (funis.data ?? []).filter((f) => f.id !== n.funil_id && entrada(f.etapas));
  const ganho = n.situacao === "ganho";
  if (outros.length === 0 || n.situacao === "perdido" || (n.etapa.automatica && !ganho))
    return null;

  async function passar(para: Funil): Promise<boolean> {
    if (ganho)
      return gravar(
        () =>
          banco.rpc("abrir_negocio", {
            p_contato: n.contato_id,
            p_funil: para.id,
            p_titulo: n.titulo,
            p_valor: n.valor,
          }),
        `Oportunidade aberta no funil ${para.nome}.`,
      );
    const marcas = n.negocio_checklist;
    // O banco não deixa trocar de funil com itens marcados do checklist antigo.
    if (
      marcas.length > 0 &&
      !(await gravar(() =>
        banco.from("negocio_checklist").delete().eq("negocio_id", n.id).select("item_id"),
      ))
    )
      return false;
    const ok = await gravar(
      () =>
        banco
          .from("negocios")
          .update({ funil_id: para.id, etapa_id: entrada(para.etapas)!.id })
          .eq("id", n.id)
          .select("id"),
      `Passou para o funil ${para.nome}.`,
    );
    if (!ok) {
      if (marcas.length > 0)
        await gravar(() =>
          banco
            .from("negocio_checklist")
            .insert(
              marcas.map((m) => ({ negocio_id: n.id, funil_id: n.funil_id, item_id: m.item_id })),
            )
            .select("item_id"),
        );
      return false;
    }
    await gravar(() =>
      banco
        .from("negocio_historico")
        .insert({
          negocio_id: n.id,
          tipo: "nota",
          texto: `Passou do funil ${atual?.nome ?? "anterior"} para ${para.nome}.`,
          autor: email,
        })
        .select("id"),
    );
    return true;
  }
  const rotulo = ganho ? "Abrir também em outro funil" : "Passar para outro funil";
  return (
    <>
      <Campo rotulo={rotulo}>
        <Escolha
          rotulo={rotulo}
          placeholder="Escolha o funil"
          value=""
          onChange={(id) => setDestino(outros.find((f) => f.id === id) ?? null)}
          opcoes={outros.map((f) => ({ v: f.id, l: f.nome }))}
        />
      </Campo>
      {destino && (
        <Confirmar
          titulo={`${rotulo}: ${destino.nome}`}
          descricao={
            ganho
              ? "Esta venda continua ganha aqui. Uma oportunidade nova começa no outro funil."
              : `Entra em "${entrada(destino.etapas)?.nome}", com o histórico.${
                  n.negocio_checklist.length > 0
                    ? " O checklist marcado deste funil é desmarcado."
                    : ""
                }`
          }
          botao={ganho ? "Abrir" : "Passar"}
          fechar={() => setDestino(null)}
          aoConfirmar={() => passar(destino)}
        />
      )}
    </>
  );
}

export function EntradaDoCampo({
  campo: c,
  valor,
  mudar,
  disabled,
}: {
  campo: CampoProprio;
  valor: string;
  mudar: (v: string) => void;
  disabled: boolean;
}) {
  if (c.tipo === "lista" || c.tipo === "sim_nao") {
    const opcoes =
      c.tipo === "lista"
        ? (c.opcoes ?? []).map((o) => ({ v: o, l: o }))
        : [
            { v: "sim", l: "Sim" },
            { v: "nao", l: "Não" },
          ];
    return (
      <Campo rotulo={c.nome}>
        <Escolha
          rotulo={c.nome}
          disabled={disabled}
          value={valor || "vazio"}
          onChange={(v) => mudar(v === "vazio" ? "" : v)}
          opcoes={[{ v: "vazio", l: "Não informado" }, ...opcoes]}
        />
      </Campo>
    );
  }
  return (
    <Campo rotulo={c.nome}>
      <Input
        aria-label={c.nome}
        type={c.tipo === "data" ? "date" : "text"}
        inputMode={c.tipo === "numero" ? "decimal" : "text"}
        maxLength={300}
        disabled={disabled}
        value={valor}
        onChange={(e) => mudar(e.target.value)}
      />
    </Campo>
  );
}
