import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Cabecalho, Campo, Carregando, Cartao, Escolha, Falha, Vazio } from "@/components/base";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { ROTULO_FORMA, VIA } from "@/lib/rotulos";
import { fmtReais } from "@/lib/semana";
import { useBuscaInstrutores } from "@/modulos/aulas/dados/busca";
import { useRecarregarOperacao } from "@/modulos/aulas/dados/pacotes";
import { useRegrasAula } from "@/modulos/aulas/dados/remarcacao";
import { textoDaRegra } from "@/modulos/aulas/regras/aulas";
import { useNegocios } from "@/modulos/crm/dados/negocios";

import { CartaoInstrutor } from "./cartao-instrutor";

export function NovaVenda({
  negocioInicial,
  instrutorInicial,
}: {
  negocioInicial: string;
  instrutorInicial: string;
}) {
  const { email, pode, ve } = useAcesso();
  const navigate = useNavigate();
  const recarregar = useRecarregarOperacao();
  const [negocioId, setNegocioId] = useState(negocioInicial);
  const [instrutorId, setInstrutorId] = useState(instrutorInicial);
  const [tabelaId, setTabelaId] = useState("");
  const [forma, setForma] = useState("pix");
  const [enviando, setEnviando] = useState(false);

  const regras = useRegrasAula();
  const alunos = useNegocios();
  const vendaveis = (alunos.data ?? [])
    .filter(
      (n) =>
        n.situacao === "aberto" &&
        !n.etapa.automatica &&
        (pode(VIA, "admin") || n.responsavel === email),
    )
    .sort((a, b) => a.contato.nome.localeCompare(b.contato.nome));
  const negocio = vendaveis.find((n) => n.id === negocioId);
  const c = negocio?.contato;
  const completo = Boolean(c?.cidade?.trim() && c.aluno?.categoria);
  const instrutores = useBuscaInstrutores(
    c && completo
      ? {
          cidade: c.cidade ?? "",
          categoria: c.aluno?.categoria ?? "",
          cambio: c.aluno?.cambio ?? "tanto_faz",
          bairro: c.bairro ?? "",
        }
      : null,
  );
  const instrutor = instrutores.data?.find((i) => i.id === instrutorId);
  const verDivisao = ve(VIA, "admin", "financeiro");
  const tabela = useQuery({
    queryKey: ["tabela-pacotes", verDivisao],
    queryFn: async () => {
      const t = await supabase
        .from("tabela_pacotes")
        .select("id,nome,aulas,preco,validade_meses")
        .eq("empresa_id", VIA)
        .eq("ativo", true)
        .order("aulas");
      if (t.error) throw t.error;
      if (!verDivisao) return { pacotes: t.data, percentual: null };
      const r = await supabase
        .from("regras_repasse")
        .select("percentual_instrutor")
        .eq("empresa_id", VIA)
        .lte("vigente_desde", new Date().toISOString())
        .order("vigente_desde", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (r.error) throw r.error;
      return { pacotes: t.data, percentual: r.data?.percentual_instrutor ?? null };
    },
  });
  const pacote = tabela.data?.pacotes.find((t) => t.id === tabelaId);

  async function vender() {
    if (!negocio || !instrutor || !pacote) return;
    setEnviando(true);
    const ok = await executar(
      () =>
        supabase.rpc("vender_pacote", {
          p_negocio: negocio.id,
          p_instrutor: instrutor.id,
          p_tabela: pacote.id,
          p_forma: forma,
        }),
      "Venda registrada. Aguardando o pagamento.",
    );
    setEnviando(false);
    if (ok) {
      await recarregar();
      await navigate({ to: "/vendas", search: {} });
    }
  }

  return (
    <div>
      <Link to="/vendas" search={{}} className="text-sm text-muted-foreground underline">
        Voltar para as vendas
      </Link>
      <div className="mt-2">
        <Cabecalho
          titulo="Nova venda"
          descricao="O aluno precisa saber quem é o instrutor antes de pagar."
        />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-4">
          <Cartao>
            <Campo rotulo="Aluno">
              {alunos.isPending ? (
                <Carregando />
              ) : alunos.isError ? (
                <Falha erro={alunos.error} />
              ) : (
                <Escolha
                  rotulo="Aluno"
                  value={negocio ? negocioId : ""}
                  onChange={(v) => {
                    setNegocioId(v);
                    setInstrutorId("");
                  }}
                  placeholder={
                    vendaveis.length === 0 ? "Nenhum aluno seu em atendimento" : "Escolha o aluno"
                  }
                  disabled={vendaveis.length === 0}
                  opcoes={vendaveis.map((n) => ({ v: n.id, l: n.contato.nome }))}
                />
              )}
            </Campo>
            {c && (
              <p className="mt-2 text-sm text-muted-foreground">
                {[
                  c.cidade,
                  c.bairro,
                  c.aluno?.categoria && `categoria ${c.aluno.categoria}`,
                  !c.aluno?.licenca_aprendizagem && "ainda sem a licença de aprendizagem",
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
          </Cartao>

          <section>
            <h2 className="mb-2 text-base font-semibold">Instrutor</h2>
            {!c ? (
              <Vazio>Escolha o aluno para ver os instrutores da cidade dele.</Vazio>
            ) : !completo ? (
              <Vazio>Falta a cidade ou a categoria. Complete o cadastro no Funil comercial.</Vazio>
            ) : instrutores.isPending ? (
              <Carregando />
            ) : instrutores.isError ? (
              <Falha erro={instrutores.error} />
            ) : instrutores.data.length === 0 ? (
              <Vazio>
                Nenhum instrutor credenciado em {c.cidade} para este pedido. Registre a procura em
                Encontrar instrutor.
              </Vazio>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {(instrutor ? [instrutor] : instrutores.data).map((i) => (
                  <CartaoInstrutor key={i.id} i={i}>
                    {instrutor ? (
                      <Button variant="outline" onClick={() => setInstrutorId("")}>
                        Trocar instrutor
                      </Button>
                    ) : (
                      <Button onClick={() => setInstrutorId(i.id)}>Selecionar</Button>
                    )}
                  </CartaoInstrutor>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold">Pacote</h2>
            {tabela.isPending ? (
              <Carregando />
            ) : tabela.isError ? (
              <Falha erro={tabela.error} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {tabela.data.pacotes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={t.id === tabelaId}
                    onClick={() => setTabelaId(t.id)}
                    className="rounded-lg border bg-card p-4 text-left hover:border-ring aria-pressed:border-foreground aria-pressed:bg-accent"
                  >
                    <span className="block text-sm font-medium">{t.nome}</span>
                    <span className="block text-2xl font-semibold tracking-tight">
                      {fmtReais(t.preco)}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {t.aulas} aulas, vale {t.validade_meses} meses
                    </span>
                  </button>
                ))}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Preço da tabela da central, igual para todos os instrutores.
            </p>
          </section>
        </div>

        <aside className="rounded-lg bg-sidebar p-5 text-sm text-sidebar-foreground">
          <h2 className="text-base font-semibold">Resumo</h2>
          <p className="mt-3 text-4xl font-semibold tracking-tight">
            {fmtReais(pacote?.preco ?? 0)}
          </p>
          <dl className="mt-4 grid gap-2">
            <Linha nome="Aluno" valor={c?.nome ?? "A escolher"} />
            <Linha nome="Instrutor" valor={instrutor?.nome ?? "A escolher"} />
            <Linha
              nome="Pacote"
              valor={
                pacote ? `${pacote.aulas} aulas, vale ${pacote.validade_meses} meses` : "A escolher"
              }
            />
            {pacote && tabela.data?.percentual != null && (
              <>
                <Linha
                  nome={`Instrutor, ${tabela.data.percentual}%`}
                  valor={fmtReais((pacote.preco * tabela.data.percentual) / 100)}
                />
                <Linha
                  nome={`Via Direta, ${100 - tabela.data.percentual}%`}
                  valor={fmtReais((pacote.preco * (100 - tabela.data.percentual)) / 100)}
                />
              </>
            )}
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Forma de pagamento">
            {Object.entries(ROTULO_FORMA).map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={forma === v}
                onClick={() => setForma(v)}
                className="rounded-md border border-sidebar-border px-3 py-2 font-medium aria-pressed:bg-sidebar-accent aria-pressed:ring-1 aria-pressed:ring-sidebar-primary"
              >
                {l}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-2 border-t border-sidebar-border pt-4">
            <p className="font-medium">Diga ao aluno antes de cobrar</p>
            <p>A aula é dada pelo instrutor escolhido, não pela Via Direta.</p>
            {regras.data && <p>{textoDaRegra(regras.data)}</p>}
            <p>A primeira aula só é marcada com a licença de aprendizagem.</p>
          </div>
          <Button
            className="mt-5 w-full"
            disabled={enviando || !negocio || !instrutor || !pacote}
            onClick={() => void vender()}
          >
            Registrar venda
          </Button>
        </aside>
      </div>
    </div>
  );
}

function Linha({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{nome}</dt>
      <dd className="text-right font-medium">{valor}</dd>
    </div>
  );
}
