import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Cabecalho, Carregando, Cartao, Falha, SemPermissao, Vazio } from "@/components/base";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAcesso } from "@/lib/acesso";
import { dataSP, fmtData } from "@/lib/formato";
import { fmtReais } from "@/lib/semana";
import { somarMeses } from "@/modulos/base/regras/crms";
import { useGanhos } from "@/modulos/financeiro/dados/financeiro";
import { noGrupo, veMeusGanhos } from "@/modulos/financeiro/regras/acesso";
import {
  ROTULO_GANHO,
  porPessoa,
  somar,
  type Ganho,
} from "@/modulos/financeiro/regras/financeiro";

const COR_GANHO: Record<Ganho["situacao"], "default" | "secondary" | "destructive" | "outline"> = {
  liberado: "default",
  pago: "secondary",
  previsto: "outline",
  segurado: "destructive",
};

export function MeusGanhos() {
  const acesso = useAcesso();
  if (!noGrupo(veMeusGanhos, acesso)) return <SemPermissao />;
  return <MeusGanhosConteudo />;
}

function MeusGanhosConteudo() {
  const acesso = useAcesso();
  const atual = dataSP(new Date()).slice(0, 7);
  const [mes, setMes] = useState(atual);
  const q = useGanhos(mes, acesso.email);
  const nomeDoMes = `${mes.slice(5)}/${mes.slice(0, 4)}`;
  const ganhos = q.data ?? [];
  const conta = porPessoa(ganhos)[0];
  const liberado = conta?.liberado ?? 0;
  const previsto = somar([conta?.previsto ?? 0, conta?.segurado ?? 0]);
  const pago = conta?.pago ?? 0;
  const pagarAte = ganhos
    .flatMap((g) => (g.situacao === "liberado" && g.pagar_ate ? [g.pagar_ate] : []))
    .sort()
    .at(-1);
  const nomeEmpresa = (id: string) => acesso.empresas.find((e) => e.id === id)?.nome;

  return (
    <div className="min-w-0">
      <Cabecalho
        titulo="Meus ganhos"
        descricao="O que você tem a receber. Só você e a direção financeira veem."
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Mês anterior"
          onClick={() => setMes(somarMeses(mes, -1))}
        >
          <ChevronLeft />
        </Button>
        <span className="w-20 text-center font-medium tabular-nums">{nomeDoMes}</span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Próximo mês"
          disabled={mes > atual}
          onClick={() => setMes(somarMeses(mes, 1))}
        >
          <ChevronRight />
        </Button>
      </div>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Cartao className="min-w-0">
              <p className="text-sm text-muted-foreground">Liberado</p>
              <p className="mt-1 text-xl font-semibold tabular-nums break-words">
                {fmtReais(liberado)}
              </p>
            </Cartao>
            <Cartao className="min-w-0">
              <p className="text-sm text-muted-foreground">Previsto</p>
              <p className="mt-1 text-xl font-semibold tabular-nums break-words">
                {fmtReais(previsto)}
              </p>
              <p className="text-xs text-muted-foreground">O cliente ainda não pagou</p>
            </Cartao>
            <Cartao className="min-w-0">
              <p className="text-sm text-muted-foreground">Já recebido</p>
              <p className="mt-1 text-xl font-semibold tabular-nums break-words">
                {fmtReais(pago)}
              </p>
            </Cartao>
          </div>
          {pagarAte && (
            <p className="mb-4 text-sm text-muted-foreground">
              Você recebe até {fmtData(pagarAte)}.
            </p>
          )}
          {ganhos.length === 0 ? (
            <Vazio>Nada neste mês.</Vazio>
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {ganhos.map((g) => {
                const detalhes = [
                  nomeEmpresa(g.empresa_id),
                  g.situacao === "previsto" ? `vence em ${fmtData(g.vence_em)}` : null,
                  g.situacao === "pago" && g.pago_em ? `pago em ${fmtData(g.pago_em)}` : null,
                ]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <li
                    key={g.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium break-words">{g.descricao}</p>
                      {detalhes && (
                        <p className="text-xs break-words text-muted-foreground">{detalhes}</p>
                      )}
                      {g.observacao && (
                        <p className="mt-1 text-xs break-words text-muted-foreground">
                          {g.observacao}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span className="font-semibold tabular-nums">{fmtReais(g.valor)}</span>
                      <Badge variant={COR_GANHO[g.situacao]}>{ROTULO_GANHO[g.situacao]}</Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
