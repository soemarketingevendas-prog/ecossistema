import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { dataSP, fmtData } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import { useCobrancas, useGravarCrm } from "@/modulos/base/dados/crms";
import {
  aberta,
  mexeValores,
  somarMeses,
  type Cobranca,
  type Crm,
} from "@/modulos/base/regras/crms";

const FORMAS = [
  { v: "pix", l: "Pix" },
  { v: "boleto", l: "Boleto" },
  { v: "cartao", l: "Cartão" },
  { v: "transferencia", l: "Transferência" },
  { v: "dinheiro", l: "Dinheiro" },
];

export function Cobrancas({ crms }: { crms: Crm[] }) {
  const atual = dataSP(new Date()).slice(0, 7);
  const [mes, setMes] = useState(atual);
  const q = useCobrancas(mes, null, true);
  const editar = mexeValores(useAcesso());
  const gravar = useGravarCrm();
  const [gerando, setGerando] = useState(false);
  const nomeDoMes = `${mes.slice(5)}/${mes.slice(0, 4)}`;
  async function gerar() {
    setGerando(true);
    await gravar(
      "gerar_mensalidades",
      { p_mes: `${mes}-01` },
      `Mensalidades de ${nomeDoMes} em dia. Quem já tinha não foi cobrado de novo.`,
    );
    setGerando(false);
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Mês anterior"
          onClick={() => setMes(somarMeses(mes, -1))}
        >
          <ChevronLeft />
        </Button>
        <span className="w-20 text-center font-medium">{nomeDoMes}</span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Próximo mês"
          disabled={mes > atual}
          onClick={() => setMes(somarMeses(mes, 1))}
        >
          <ChevronRight />
        </Button>
        {editar && (
          <Button disabled={gerando} onClick={() => void gerar()}>
            Gerar mensalidades de {nomeDoMes}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        Aparecem as do mês e as abertas de meses anteriores. O pagamento é marcado à mão: o sistema
        ainda não envia cobrança ao cliente.
      </p>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <ListaDeCobrancas
          cobrancas={q.data}
          editar={editar}
          nomeDe={(id) => crms.find((c) => c.id === id)?.nome}
        />
      )}
    </div>
  );
}

export function ListaDeCobrancas({
  cobrancas,
  editar,
  nomeDe,
}: {
  cobrancas: Cobranca[];
  editar: boolean;
  nomeDe?: (empresa: string) => string | undefined;
}) {
  const hoje = dataSP(new Date());
  const gravar = useGravarCrm();
  const [acao, setAcao] = useState<{ tipo: "pagar" | "cancelar" | "reabrir"; c: Cobranca } | null>(
    null,
  );
  const [data, setData] = useState(hoje);
  const [forma, setForma] = useState("pix");
  const mudar = (c: Cobranca, p_acao: string, aviso: string, extra: object = {}) =>
    gravar("mudar_cobranca", { p_id: c.id, p_acao, ...extra }, aviso);
  if (cobrancas.length === 0) return <Vazio>Nenhuma cobrança.</Vazio>;
  return (
    <>
      <ul className="divide-y rounded-lg border bg-card">
        {cobrancas.map((c) => {
          const vencida = aberta(c) && c.vence_em < hoje;
          const titulo = [nomeDe?.(c.empresa_id), c.descricao].filter(Boolean).join(": ");
          return (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
            >
              <span className="min-w-0 break-words">
                {titulo}
                <span className="block text-xs text-muted-foreground">
                  {fmtReais(c.valor)}, vence em {fmtData(c.vence_em)}
                  {c.paga_em &&
                    `, paga em ${fmtData(c.paga_em)} (${FORMAS.find((f) => f.v === c.forma)?.l})`}
                  {c.motivo && `. Motivo: ${c.motivo}`}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <Badge variant={vencida ? "destructive" : c.paga_em ? "secondary" : "outline"}>
                  {c.paga_em
                    ? "Paga"
                    : c.cancelada_em
                      ? "Cancelada"
                      : vencida
                        ? "Vencida"
                        : "Aberta"}
                </Badge>
                {editar &&
                  (aberta(c) ? (
                    <>
                      <Button
                        size="sm"
                        aria-label={`Marcar como paga ${titulo}`}
                        onClick={() => {
                          setData(hoje);
                          setAcao({ tipo: "pagar", c });
                        }}
                      >
                        Marcar como paga
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Cancelar ${titulo}`}
                        onClick={() => setAcao({ tipo: "cancelar", c })}
                      >
                        Cancelar
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Reabrir ${titulo}`}
                      onClick={() => setAcao({ tipo: "reabrir", c })}
                    >
                      Reabrir
                    </Button>
                  ))}
              </span>
            </li>
          );
        })}
      </ul>
      {acao?.tipo === "pagar" && (
        <Confirmar
          titulo="Marcar como paga"
          descricao={`${acao.c.descricao}, ${fmtReais(acao.c.valor)}. Marque só depois de conferir o dinheiro na conta.`}
          botao="Confirmar pagamento"
          fechar={() => setAcao(null)}
          aoConfirmar={() =>
            mudar(acao.c, "pagar", "Pagamento marcado.", { p_data: data, p_forma: forma })
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Data do pagamento">
              <Input
                aria-label="Data do pagamento"
                type="date"
                required
                max={hoje}
                value={data}
                onChange={(e) => setData(e.target.value)}
              />
            </Campo>
            <Campo rotulo="Forma">
              <Escolha rotulo="Forma" value={forma} onChange={setForma} opcoes={FORMAS} />
            </Campo>
          </div>
        </Confirmar>
      )}
      {acao?.tipo === "reabrir" && (
        <Confirmar
          titulo="Reabrir cobrança"
          descricao={`${acao.c.descricao}, ${fmtReais(acao.c.valor)}. Ela volta a contar como não paga. O que estava marcado fica nos Registros.`}
          botao="Reabrir cobrança"
          fechar={() => setAcao(null)}
          aoConfirmar={() => mudar(acao.c, "reabrir", "Cobrança reaberta.")}
        />
      )}
      {acao?.tipo === "cancelar" && (
        <Confirmar
          titulo="Cancelar cobrança"
          descricao={`${acao.c.descricao}, ${fmtReais(acao.c.valor)}. Ela fica no histórico e não é gerada de novo.`}
          botao="Cancelar cobrança"
          campo="Motivo"
          fechar={() => setAcao(null)}
          aoConfirmar={(p_motivo) => mudar(acao.c, "cancelar", "Cobrança cancelada.", { p_motivo })}
        />
      )}
    </>
  );
}
