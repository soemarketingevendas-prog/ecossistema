import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Cabecalho, Carregando, Falha, SemPermissao, Vazio } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { fmtData } from "@/lib/formato";
import { ROTULO_FORMA, ROTULO_PACOTE, VIA, rotulo } from "@/lib/rotulos";
import { fmtReais } from "@/lib/semana";
import { usePacotes, useRecarregarOperacao, type Pacote } from "@/modulos/aulas/dados/pacotes";

import { Indicadores } from "./indicadores";
import { MarcarAula } from "./marcar-aula";
import { NovaVenda } from "./nova-venda";

type Acao = { tipo: "pagar" | "desfazer" | "marcar"; pacote: Pacote };

export function Vendas({
  nova = false,
  negocio,
  instrutor,
}: {
  nova?: boolean;
  negocio?: string;
  instrutor?: string;
}) {
  const { pode, ve } = useAcesso();
  const navigate = useNavigate();
  if (!ve(VIA, "admin", "comercial", "suporte", "financeiro")) return <SemPermissao />;
  const podeVender = pode(VIA, "admin", "comercial");
  if (nova && podeVender) {
    return (
      <NovaVenda
        key={`${negocio ?? ""}-${instrutor ?? ""}`}
        negocioInicial={negocio ?? ""}
        instrutorInicial={instrutor ?? ""}
      />
    );
  }
  return (
    <div>
      <Cabecalho titulo="Vendas" descricao="Pacotes vendidos, pagamento e aulas que restam.">
        {podeVender && (
          <Button onClick={() => void navigate({ to: "/vendas", search: { nova: true } })}>
            Nova venda
          </Button>
        )}
      </Cabecalho>
      <Indicadores />
      <h2 className="mb-3 text-base font-semibold">Pacotes vendidos</h2>
      <Lista />
    </div>
  );
}

function Lista() {
  const { email, pode } = useAcesso();
  const recarregar = useRecarregarOperacao();
  const [acao, setAcao] = useState<Acao | null>(null);
  const q = usePacotes();
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  if (q.data.length === 0) return <Vazio>Nenhum pacote vendido ainda.</Vazio>;

  return (
    <>
      <ul className="grid gap-2">
        {q.data.map((p) => {
          const minha = p.vendido_por === email;
          return (
            <li
              key={p.id}
              className="grid gap-3 rounded-lg border bg-card p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
            >
              <div className="min-w-0 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-medium">{p.aluno}</span>
                  <Badge variant={p.status === "pago" && !p.vencido ? "default" : "secondary"}>
                    {p.vencido ? "Vencido" : rotulo(ROTULO_PACOTE, p.status)}
                  </Badge>
                </div>
                <p className="text-muted-foreground">
                  {p.aulas} aulas com {p.nomeInstrutor}, {fmtReais(p.preco_total)} no{" "}
                  {rotulo(ROTULO_FORMA, p.forma)}
                </p>
                <p className="text-muted-foreground">
                  {p.status === "pago"
                    ? `Restam ${p.restam} de ${p.aulas}. Vale até ${fmtData(p.valido_ate)}.`
                    : `Vendido em ${fmtData(p.criado_em)}.`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.status === "aguardando" && pode(VIA, "admin", "financeiro") && (
                  <Button onClick={() => setAcao({ tipo: "pagar", pacote: p })}>
                    Confirmar pagamento
                  </Button>
                )}
                {p.status === "aguardando" &&
                  (pode(VIA, "admin") || (pode(VIA, "comercial") && minha)) && (
                    <Button
                      variant="outline"
                      onClick={() => setAcao({ tipo: "desfazer", pacote: p })}
                    >
                      Desfazer venda
                    </Button>
                  )}
                {p.podeMarcar && pode(VIA, "admin", "comercial", "suporte") && (
                  <Button variant="outline" onClick={() => setAcao({ tipo: "marcar", pacote: p })}>
                    Marcar aula
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {acao?.tipo === "pagar" && (
        <Confirmar
          titulo="Confirmar pagamento"
          descricao={`${fmtReais(acao.pacote.preco_total)} de ${acao.pacote.aluno}. Confira na conta antes: as ${acao.pacote.aulas} aulas ficam liberadas na hora.`}
          campo="Número da cobrança ou do comprovante"
          botao="Confirmar pagamento"
          fechar={() => setAcao(null)}
          aoConfirmar={async (texto) => {
            const ok = await executar(
              () =>
                supabase.rpc("confirmar_pagamento", {
                  p_pacote: acao.pacote.id,
                  p_cobranca: texto,
                }),
              "Pagamento confirmado. As aulas estão liberadas.",
            );
            if (ok) await recarregar();
            return ok;
          }}
        />
      )}
      {acao?.tipo === "desfazer" && (
        <Confirmar
          titulo="Desfazer venda"
          descricao={`O pacote de ${acao.pacote.aluno} deixa de valer e o aluno volta para Proposta.`}
          campo="Motivo"
          botao="Desfazer venda"
          fechar={() => setAcao(null)}
          aoConfirmar={async (texto) => {
            const ok = await executar(
              () => supabase.rpc("cancelar_venda", { p_pacote: acao.pacote.id, p_motivo: texto }),
              "Venda desfeita.",
            );
            if (ok) await recarregar();
            return ok;
          }}
        />
      )}
      {acao?.tipo === "marcar" && (
        <MarcarAula pacotes={[acao.pacote]} fechar={() => setAcao(null)} />
      )}
    </>
  );
}
