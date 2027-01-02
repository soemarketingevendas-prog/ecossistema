import { ChevronDown, ChevronRight } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Campo, Carregando, Cartao, Falha, Vazio } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAcesso, type Empresa } from "@/lib/acesso";
import { fmtData } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import { useAcoesDoFinanceiro, useFechamentos } from "@/modulos/financeiro/dados/financeiro";
import { mexeDinheiro } from "@/modulos/financeiro/regras/acesso";
import {
  ROTULO_GANHO,
  esperaDecisao,
  porPessoa,
  somar,
  type Fechamento,
  type Ganho,
} from "@/modulos/financeiro/regras/financeiro";

const COR_GANHO: Record<Ganho["situacao"], "default" | "secondary" | "destructive" | "outline"> = {
  liberado: "default",
  pago: "secondary",
  segurado: "destructive",
  previsto: "outline",
};

export function Equipe({
  mes,
  hoje,
  empresaId,
  minhas,
  ganhos,
  ganhosPending,
  ganhosError,
  nomeEmpresa,
}: {
  mes: string;
  hoje: string;
  empresaId: string | null;
  minhas: Empresa[];
  ganhos: Ganho[];
  ganhosPending: boolean;
  ganhosError: unknown;
  nomeEmpresa: (id: string) => string;
}) {
  const acesso = useAcesso();
  const acoes = useAcoesDoFinanceiro();
  const fechamentosQ = useFechamentos(mes);

  const [abertas, setAbertas] = useState<Record<string, boolean>>({});
  const [datasDe, setDatasDe] = useState<Fechamento | null>(null);
  const [fechando, setFechando] = useState<{ f: Fechamento; fechar: boolean } | null>(null);
  const [repasse, setRepasse] = useState<{
    email: string;
    ids: string[];
    total: number;
    desfazer: boolean;
  } | null>(null);
  const [dataRepasse, setDataRepasse] = useState(hoje);
  const [decisao, setDecisao] = useState<{ g: Ganho; acao: "liberar" | "segurar" } | null>(null);

  const empresasVisiveis = empresaId ? minhas.filter((e) => e.id === empresaId) : minhas;
  const fechamentos = fechamentosQ.data ?? [];
  const contas = porPessoa(ganhos);

  function alternar(email: string) {
    setAbertas((prev) => ({ ...prev, [email]: !prev[email] }));
  }

  return (
    <div className="grid gap-4">
      <section aria-label="Fechamento do mês" className="grid gap-3">
        {fechamentosQ.isPending ? (
          <Carregando />
        ) : fechamentosQ.isError ? (
          <Falha erro={fechamentosQ.error} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {empresasVisiveis.map((e) => {
              const f = fechamentos.find((x) => x.empresa_id === e.id);
              const podeMexer = mexeDinheiro(e.id, acesso);
              return (
                <Cartao key={e.id} className="grid gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium break-words">{e.nome}</p>
                    <Badge variant={f?.fechado_em ? "secondary" : "outline"}>
                      {f ? (f.fechado_em ? "Fechado" : "Aberto") : "Sem fechamento"}
                    </Badge>
                  </div>
                  {!f ? (
                    <p className="text-sm text-muted-foreground">Use Preparar mês.</p>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        Abertura: {fmtData(f.abre_em)} · Corte: {fmtData(f.corta_em)} · Pagar até:{" "}
                        {fmtData(f.pagar_ate)}
                      </p>
                      {f.observacao && (
                        <p className="text-xs break-words text-muted-foreground">{f.observacao}</p>
                      )}
                      {podeMexer && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {!f.fechado_em && (
                            <Button
                              size="sm"
                              variant="outline"
                              aria-label={`Mudar datas de ${e.nome}`}
                              onClick={() => setDatasDe(f)}
                            >
                              Mudar datas
                            </Button>
                          )}
                          {!f.fechado_em && hoje > f.corta_em && (
                            <Button
                              size="sm"
                              aria-label={`Fechar mês de ${e.nome}`}
                              onClick={() => setFechando({ f, fechar: true })}
                            >
                              Fechar mês
                            </Button>
                          )}
                          {f.fechado_em && acesso.souSuper && (
                            <Button
                              size="sm"
                              variant="outline"
                              aria-label={`Reabrir mês de ${e.nome}`}
                              onClick={() => setFechando({ f, fechar: false })}
                            >
                              Reabrir
                            </Button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </Cartao>
              );
            })}
          </div>
        )}
      </section>

      <section aria-label="Repasses por pessoa" className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          O sistema só registra. A transferência é feita no banco.
        </p>
        {ganhosPending ? (
          <Carregando />
        ) : ganhosError ? (
          <Falha erro={ganhosError} />
        ) : contas.length === 0 ? (
          <Vazio>Nenhum ganho neste filtro.</Vazio>
        ) : (
          <ul className="grid gap-3">
            {contas.map((c) => {
              const aberta = abertas[c.email] ?? false;
              const liberadosDoMes = c.itens.filter(
                (g) =>
                  g.situacao === "liberado" &&
                  g.competencia?.startsWith(mes) &&
                  mexeDinheiro(g.empresa_id, acesso),
              );
              const pagosEditaveis = c.itens.filter(
                (g) => g.situacao === "pago" && mexeDinheiro(g.empresa_id, acesso),
              );
              return (
                <li key={c.email}>
                  <Cartao className="grid gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <button
                        type="button"
                        aria-expanded={aberta}
                        aria-label={`Ver ganhos de ${c.email}`}
                        onClick={() => alternar(c.email)}
                        className="flex min-w-0 items-center gap-1.5 text-left font-medium break-words hover:underline"
                      >
                        {aberta ? (
                          <ChevronDown className="h-4 w-4 shrink-0" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0" />
                        )}
                        <span className="min-w-0 break-all">{c.email}</span>
                      </button>
                      <div className="flex flex-wrap gap-2">
                        {liberadosDoMes.length > 0 && (
                          <Button
                            size="sm"
                            aria-label={`Marcar repasse de ${c.email}`}
                            onClick={() => {
                              setDataRepasse(hoje);
                              setRepasse({
                                email: c.email,
                                ids: liberadosDoMes.map((g) => g.id),
                                total: somar(liberadosDoMes.map((g) => g.valor)),
                                desfazer: false,
                              });
                            }}
                          >
                            Marcar repasse
                          </Button>
                        )}
                        {pagosEditaveis.length > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Desfazer repasse de ${c.email}`}
                            onClick={() =>
                              setRepasse({
                                email: c.email,
                                ids: pagosEditaveis.map((g) => g.id),
                                total: somar(pagosEditaveis.map((g) => g.valor)),
                                desfazer: true,
                              })
                            }
                          >
                            Desfazer repasse
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                      <span>Liberado: {fmtReais(c.liberado)}</span>
                      <span>Previsto: {fmtReais(c.previsto)}</span>
                      <span>Segurado: {fmtReais(c.segurado)}</span>
                      <span>Pago: {fmtReais(c.pago)}</span>
                    </div>
                    {aberta && (
                      <ul className="divide-y border-t pt-2">
                        {c.itens.map((g) => {
                          const decide = esperaDecisao(g, hoje);
                          const podeLiberar =
                            acesso.souSuper &&
                            (g.situacao === "previsto" || g.situacao === "segurado");
                          const podeSegurar =
                            acesso.souSuper &&
                            (g.situacao === "previsto" || g.situacao === "liberado");
                          return (
                            <li
                              key={g.id}
                              className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm last:pb-0"
                            >
                              <div className="min-w-0 break-words">
                                <p className="font-medium">{g.descricao}</p>
                                <p className="text-xs text-muted-foreground">
                                  {nomeEmpresa(g.empresa_id)} · {fmtReais(g.valor)} · vence em{" "}
                                  {fmtData(g.vence_em)}
                                  {g.pago_em && ` · pago em ${fmtData(g.pago_em)}`}
                                </p>
                                {g.observacao && (
                                  <p className="text-xs text-muted-foreground">{g.observacao}</p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={COR_GANHO[g.situacao]}>
                                  {ROTULO_GANHO[g.situacao]}
                                </Badge>
                                {decide && <Badge variant="destructive">Diretoria decide</Badge>}
                                {podeLiberar && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    aria-label={`Liberar ${g.descricao} de ${g.email}`}
                                    onClick={() => setDecisao({ g, acao: "liberar" })}
                                  >
                                    Liberar
                                  </Button>
                                )}
                                {podeSegurar && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    aria-label={`Segurar ${g.descricao} de ${g.email}`}
                                    onClick={() => setDecisao({ g, acao: "segurar" })}
                                  >
                                    Segurar
                                  </Button>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </Cartao>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {datasDe && (
        <JanelaDatas
          fechamento={datasDe}
          nome={nomeEmpresa(datasDe.empresa_id)}
          fechar={() => setDatasDe(null)}
        />
      )}
      {fechando && (
        <Confirmar
          titulo={fechando.fechar ? "Fechar mês" : "Reabrir mês"}
          descricao={
            fechando.fechar
              ? `Fechar o mês de ${nomeEmpresa(fechando.f.empresa_id)}?`
              : `Reabrir o mês de ${nomeEmpresa(fechando.f.empresa_id)}?`
          }
          botao={fechando.fechar ? "Fechar mês" : "Reabrir"}
          fechar={() => setFechando(null)}
          aoConfirmar={() => acoes.fecharMes(fechando.f, fechando.fechar)}
        />
      )}
      {repasse && !repasse.desfazer && (
        <Confirmar
          titulo="Marcar repasse"
          descricao={`${repasse.email}: ${fmtReais(repasse.total)} (${repasse.ids.length} ${repasse.ids.length === 1 ? "item" : "itens"}). O sistema só registra. A transferência é feita no banco.`}
          botao="Confirmar repasse"
          bloqueado={!dataRepasse}
          fechar={() => setRepasse(null)}
          aoConfirmar={() => acoes.pagarEquipe(repasse.ids, dataRepasse)}
        >
          <Campo rotulo="Data do repasse">
            <Input
              aria-label="Data do repasse"
              type="date"
              required
              max={hoje}
              value={dataRepasse}
              onChange={(e) => setDataRepasse(e.target.value)}
            />
          </Campo>
        </Confirmar>
      )}
      {repasse && repasse.desfazer && (
        <Confirmar
          titulo="Desfazer repasse"
          descricao={`${repasse.email}: ${fmtReais(repasse.total)}. Os itens voltam para liberado.`}
          botao="Desfazer repasse"
          fechar={() => setRepasse(null)}
          aoConfirmar={() => acoes.pagarEquipe(repasse.ids, null)}
        />
      )}
      {decisao && (
        <Confirmar
          titulo={decisao.acao === "liberar" ? "Liberar ganho" : "Segurar ganho"}
          descricao={`${decisao.g.email} — ${decisao.g.descricao}, ${fmtReais(decisao.g.valor)}.`}
          botao={decisao.acao === "liberar" ? "Liberar" : "Segurar"}
          campo="Observação"
          fechar={() => setDecisao(null)}
          aoConfirmar={(obs) => acoes.decidir(decisao.g, decisao.acao, obs)}
        />
      )}
    </div>
  );
}

function JanelaDatas({
  fechamento,
  nome,
  fechar,
}: {
  fechamento: Fechamento;
  nome: string;
  fechar: () => void;
}) {
  const acoes = useAcoesDoFinanceiro();
  const [abreEm, setAbreEm] = useState(fechamento.abre_em);
  const [cortaEm, setCortaEm] = useState(fechamento.corta_em);
  const [pagarAte, setPagarAte] = useState(fechamento.pagar_ate);
  const [observacao, setObservacao] = useState(fechamento.observacao ?? "");
  const [enviando, setEnviando] = useState(false);

  const invalido = !abreEm || !cortaEm || !pagarAte;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (invalido) return;
    setEnviando(true);
    const ok = await acoes.mudarDatas(fechamento, {
      abre_em: abreEm,
      corta_em: cortaEm,
      pagar_ate: pagarAte,
      observacao: observacao.trim() || null,
    });
    setEnviando(false);
    if (ok) fechar();
  }

  return (
    <Janela
      titulo={`Datas do mês — ${nome}`}
      descricao="Ajuste as datas deste fechamento."
      fechar={fechar}
    >
      <form onSubmit={(e) => void salvar(e)} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Campo rotulo="Abertura">
            <Input
              aria-label="Abertura"
              type="date"
              required
              value={abreEm}
              onChange={(e) => setAbreEm(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Corte">
            <Input
              aria-label="Corte"
              type="date"
              required
              value={cortaEm}
              onChange={(e) => setCortaEm(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Pagar até">
            <Input
              aria-label="Pagar até"
              type="date"
              required
              value={pagarAte}
              onChange={(e) => setPagarAte(e.target.value)}
            />
          </Campo>
        </div>
        <Campo rotulo="Observação">
          <Textarea
            aria-label="Observação"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
        </Campo>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button type="submit" disabled={enviando || invalido}>
            Salvar datas
          </Button>
        </div>
      </form>
    </Janela>
  );
}
