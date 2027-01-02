import { useState } from "react";

import { Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { fmtData } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import { mexeValores } from "@/modulos/base/regras/crms";
import { useAcoesDoFinanceiro } from "@/modulos/financeiro/dados/financeiro";
import { mexeDinheiro } from "@/modulos/financeiro/regras/acesso";
import {
  FORMAS_DE_PAGAR,
  situacaoDaCobranca,
  type Recebivel,
  type SituacaoDaCobranca,
} from "@/modulos/financeiro/regras/financeiro";

const FILTROS = [
  { v: "todas", l: "Todas" },
  { v: "aberta", l: "Em aberto" },
  { v: "vencida", l: "Vencidas" },
  { v: "paga", l: "Pagas" },
];

const ROTULO_SITUACAO: Record<SituacaoDaCobranca, string> = {
  paga: "Paga",
  cancelada: "Cancelada",
  vencida: "Vencida",
  aberta: "Aberta",
};

const COR_SITUACAO: Record<SituacaoDaCobranca, "secondary" | "destructive" | "outline"> = {
  paga: "secondary",
  cancelada: "outline",
  vencida: "destructive",
  aberta: "outline",
};

export function Receber({
  recebiveis,
  isPending,
  error,
  hoje,
  nomeEmpresa,
}: {
  recebiveis: Recebivel[];
  isPending: boolean;
  error: unknown;
  hoje: string;
  nomeEmpresa: (id: string) => string;
}) {
  const acesso = useAcesso();
  const acoes = useAcoesDoFinanceiro();
  const [situacao, setSituacao] = useState("todas");
  const [acao, setAcao] = useState<{ tipo: "pagar" | "cancelar" | "reabrir"; r: Recebivel } | null>(
    null,
  );
  const [data, setData] = useState(hoje);
  const [forma, setForma] = useState("pix");

  const podeMexer = (r: Recebivel) =>
    r.origem === "crm" ? mexeValores(acesso) : mexeDinheiro(r.empresa_id, acesso);

  const lista = recebiveis.filter((r) => {
    const s = situacaoDaCobranca(r, hoje);
    if (situacao === "todas") return true;
    if (situacao === "aberta") return s === "aberta" || s === "vencida";
    return s === situacao;
  });

  if (isPending) return <Carregando />;
  if (error) return <Falha erro={error} />;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Marcar como paga libera a parte da equipe.
        </p>
        <Escolha
          rotulo="Situação"
          className="w-full sm:w-48"
          value={situacao}
          onChange={setSituacao}
          opcoes={FILTROS}
        />
      </div>
      {lista.length === 0 ? (
        <Vazio>Nenhuma cobrança.</Vazio>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {lista.map((r) => {
            const s = situacaoDaCobranca(r, hoje);
            const titulo = `${r.cliente}: ${r.descricao}`;
            const formaLabel = FORMAS_DE_PAGAR.find((f) => f.v === r.forma)?.l;
            const aberta = s === "aberta" || s === "vencida";
            return (
              <li
                key={`${r.origem}-${r.id}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
              >
                <div className="min-w-0 break-words">
                  <p className="font-medium">{titulo}</p>
                  <p className="text-xs text-muted-foreground">
                    {nomeEmpresa(r.empresa_id)} · {fmtReais(r.valor)}, vence em{" "}
                    {fmtData(r.vence_em)}
                    {r.paga_em &&
                      `, paga em ${fmtData(r.paga_em)}${formaLabel ? ` (${formaLabel})` : ""}`}
                    {r.motivo && `. Motivo: ${r.motivo}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={COR_SITUACAO[s]}>{ROTULO_SITUACAO[s]}</Badge>
                  {podeMexer(r) &&
                    (aberta ? (
                      <>
                        <Button
                          size="sm"
                          aria-label={`Marcar como paga ${titulo}`}
                          onClick={() => {
                            setData(hoje);
                            setForma("pix");
                            setAcao({ tipo: "pagar", r });
                          }}
                        >
                          Marcar como paga
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Cancelar ${titulo}`}
                          onClick={() => setAcao({ tipo: "cancelar", r })}
                        >
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Reabrir ${titulo}`}
                        onClick={() => setAcao({ tipo: "reabrir", r })}
                      >
                        Reabrir
                      </Button>
                    ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {acao?.tipo === "pagar" && (
        <Confirmar
          titulo="Marcar como paga"
          descricao={`${acao.r.cliente}: ${acao.r.descricao}, ${fmtReais(acao.r.valor)}. Marcar como paga libera a parte da equipe.`}
          botao="Confirmar pagamento"
          bloqueado={!data}
          fechar={() => setAcao(null)}
          aoConfirmar={() => acoes.receber(acao.r, data, forma)}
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
              <Escolha
                rotulo="Forma"
                value={forma}
                onChange={setForma}
                opcoes={FORMAS_DE_PAGAR}
              />
            </Campo>
          </div>
        </Confirmar>
      )}
      {acao?.tipo === "cancelar" && (
        <Confirmar
          titulo="Cancelar cobrança"
          descricao={`${acao.r.cliente}: ${acao.r.descricao}, ${fmtReais(acao.r.valor)}. Ela fica no histórico e não é gerada de novo.`}
          botao="Cancelar cobrança"
          campo="Motivo"
          fechar={() => setAcao(null)}
          aoConfirmar={(motivo) => acoes.cancelar(acao.r, motivo)}
        />
      )}
      {acao?.tipo === "reabrir" && (
        <Confirmar
          titulo="Reabrir cobrança"
          descricao={`${acao.r.cliente}: ${acao.r.descricao}, ${fmtReais(acao.r.valor)}. Ela volta a contar como não paga.`}
          botao="Reabrir cobrança"
          fechar={() => setAcao(null)}
          aoConfirmar={() => acoes.reabrir(acao.r)}
        />
      )}
    </div>
  );
}
