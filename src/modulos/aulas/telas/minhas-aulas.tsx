import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { Cabecalho, Carregando, Cartao, Falha, SemPermissao, Vazio } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { diaSemana, dataSP, fmtDataHora, fmtHora } from "@/lib/formato";
import { DIAS, ROTULO_AULA, VIA, rotulo } from "@/lib/rotulos";
import { usePacotes, useRecarregarOperacao } from "@/modulos/aulas/dados/pacotes";
import { usePedidos, useRegrasAula } from "@/modulos/aulas/dados/remarcacao";
import {
  consomeAoCancelar,
  podeRemarcar,
  textoDaRegra,
  type RegrasAula,
} from "@/modulos/aulas/regras/aulas";
import { PedidoPendente, PedirRemarcacao } from "@/modulos/aulas/telas/pedido-remarcacao";

type Aula = Database["public"]["Functions"]["minhas_aulas"]["Returns"][number];
type Acao = { tipo: "recusar" | "cancelar" | "aconteceu" | "nao_aconteceu"; aula: Aula };

export function MinhasAulas() {
  const { perfis } = useAcesso();
  const instrutor = perfis(VIA).includes("instrutor");
  if (!instrutor && !perfis(VIA).includes("aluno")) return <SemPermissao />;
  return <Tela instrutor={instrutor} />;
}

function Tela({ instrutor }: { instrutor: boolean }) {
  const recarregar = useRecarregarOperacao();
  const [acao, setAcao] = useState<Acao | null>(null);
  const [remarcar, setRemarcar] = useState<Aula | null>(null);
  const regras = useRegrasAula();
  const pedidos = usePedidos();
  const q = useQuery({
    queryKey: ["minhas-aulas"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("minhas_aulas");
      if (error) throw error;
      return data;
    },
  });
  async function confirmar(a: Aula) {
    const ok = await executar(
      () => supabase.rpc("responder_aula", { p_aula: a.id, p_aceita: true }),
      "Aula confirmada.",
    );
    if (ok) await recarregar();
  }
  const agora = new Date();
  const aulas = q.data ?? [];
  const validar = aulas.filter(
    (a) =>
      ["confirmada", "aguardando_validacao"].includes(a.status) &&
      new Date(a.fim) <= agora &&
      !a.ja_respondi,
  );
  const proximas = aulas.filter(
    (a) => ["agendada", "confirmada"].includes(a.status) && new Date(a.fim) > agora,
  );
  const outras = aulas.filter((a) => !validar.includes(a) && !proximas.includes(a)).reverse();

  return (
    <div className="max-w-3xl">
      <Cabecalho
        titulo="Minhas aulas"
        descricao={
          instrutor
            ? "Confirme os horários e valide cada aula. Só aula validada pelos dois entra no repasse."
            : `Depois de cada aula, diga se ela aconteceu.${regras.data ? ` ${textoDaRegra(regras.data)}` : ""}`
        }
      />
      {!instrutor && <MeusPacotes />}
      {q.isPending || regras.isPending || pedidos.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : regras.isError || pedidos.isError ? (
        <Falha erro={regras.error ?? pedidos.error} />
      ) : aulas.length === 0 ? (
        <Vazio>Nenhuma aula marcada ainda. A central propõe o horário e avisa você.</Vazio>
      ) : (
        <div className="grid gap-6">
          {validar.length > 0 && (
            <Bloco titulo="Esta aula aconteceu?">
              {validar.map((a) => (
                <Linha key={a.id} a={a}>
                  <Button onClick={() => setAcao({ tipo: "aconteceu", aula: a })}>
                    Sim, aconteceu
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setAcao({ tipo: "nao_aconteceu", aula: a })}
                  >
                    Não aconteceu
                  </Button>
                </Linha>
              ))}
            </Bloco>
          )}
          {proximas.length > 0 && (
            <Bloco titulo="Próximas">
              {proximas.map((a) => {
                const pedido = instrutor && a.status === "agendada" && new Date(a.inicio) > agora;
                const doAluno = pedidos.data.filter((p) => p.aula_id === a.id);
                const troca = doAluno.find((p) => p.situacao === "pendente");
                const recusa = !troca && doAluno[0]?.situacao === "recusado" && doAluno[0];
                return (
                  <Linha
                    key={a.id}
                    a={a}
                    aviso={
                      troca && new Date(a.inicio) > agora ? (
                        <PedidoPendente pedido={troca} decide={instrutor} />
                      ) : recusa && !instrutor ? (
                        <p>Seu pedido de outro horário foi recusado: {recusa.resposta}</p>
                      ) : null
                    }
                  >
                    {!instrutor && !troca && podeRemarcar(a, regras.data, agora) && (
                      <Button variant="outline" onClick={() => setRemarcar(a)}>
                        Pedir outro horário
                      </Button>
                    )}
                    {pedido ? (
                      <>
                        <Button onClick={() => void confirmar(a)}>Confirmar horário</Button>
                        <Button
                          variant="outline"
                          onClick={() => setAcao({ tipo: "recusar", aula: a })}
                        >
                          Não posso
                        </Button>
                      </>
                    ) : (
                      (a.status === "agendada" || new Date(a.inicio) > agora) && (
                        <Button
                          variant="outline"
                          onClick={() => setAcao({ tipo: "cancelar", aula: a })}
                        >
                          Cancelar aula
                        </Button>
                      )
                    )}
                  </Linha>
                );
              })}
            </Bloco>
          )}
          {outras.length > 0 && (
            <Bloco titulo="Anteriores">
              {outras.map((a) => (
                <Linha key={a.id} a={a} />
              ))}
            </Bloco>
          )}
        </div>
      )}
      {remarcar && <PedirRemarcacao aula={remarcar} fechar={() => setRemarcar(null)} />}
      {acao && regras.data && (
        <Resposta
          regras={regras.data}
          key={`${acao.tipo}-${acao.aula.id}`}
          acao={acao}
          instrutor={instrutor}
          fechar={() => setAcao(null)}
        />
      )}
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-base font-semibold">{titulo}</h2>
      <ul className="grid gap-2">{children}</ul>
    </section>
  );
}

function Linha({ a, aviso, children }: { a: Aula; aviso?: ReactNode; children?: ReactNode }) {
  const espera = a.status === "aguardando_validacao" && a.ja_respondi;
  return (
    <li className="grid gap-3 rounded-lg border bg-card p-4 text-sm">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-medium">
            {DIAS[diaSemana(dataSP(new Date(a.inicio)))]}, {fmtDataHora(a.inicio)} às{" "}
            {fmtHora(new Date(a.fim))}
          </span>
          <Badge variant="secondary">
            {espera ? "Falta o outro lado validar" : rotulo(ROTULO_AULA, a.status)}
          </Badge>
        </div>
        <p className="text-muted-foreground">
          Com {a.com_quem}
          {a.categoria ? `, categoria ${a.categoria}` : ""}
        </p>
        <p className="text-muted-foreground">{a.local}</p>
      </div>
      {aviso}
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </li>
  );
}

function MeusPacotes() {
  const q = usePacotes();
  const pagos = (q.data ?? []).filter((p) => p.status === "pago");
  if (pagos.length === 0) return null;
  return (
    <div className="mb-6 grid gap-3 sm:grid-cols-2">
      {pagos.map((p) => (
        <Cartao key={p.id}>
          <p className="text-3xl font-semibold tracking-tight">
            {p.restam} <span className="text-base font-normal">de {p.aulas} aulas para marcar</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Pacote com {p.nomeInstrutor}</p>
        </Cartao>
      ))}
    </div>
  );
}

function Resposta({
  acao: { tipo, aula },
  instrutor,
  regras,
  fechar,
}: {
  acao: Acao;
  regras: RegrasAula;
  instrutor: boolean;
  fechar: () => void;
}) {
  const recarregar = useRecarregarOperacao();
  const consome = !instrutor && consomeAoCancelar(aula, regras);
  const quando = `${fmtDataHora(aula.inicio)}, com ${aula.com_quem}.`;
  const textos = {
    recusar: {
      titulo: "Não pode neste horário?",
      descricao: `${quando} A central vai propor outro.`,
      campo: "Motivo, se quiser contar",
      botao: "Recusar horário",
      feito: "Horário recusado.",
    },
    cancelar: {
      titulo: "Cancelar aula",
      descricao: consome
        ? `${quando} O prazo era de ${regras.prazo_cancelar_horas} horas antes, então você perde esta aula. Se o motivo for de força maior, a central pode devolver.`
        : `${quando} A aula volta para o saldo do pacote.`,
      campo: "Motivo",
      botao: "Cancelar aula",
      feito: "Aula cancelada.",
    },
    aconteceu: {
      titulo: "A aula aconteceu?",
      descricao: `${quando} Depois de enviar, a resposta não muda.`,
      campo: "Observação, se quiser",
      botao: "Sim, aconteceu",
      feito: "Obrigado. Resposta registrada.",
    },
    nao_aconteceu: {
      titulo: "A aula não aconteceu?",
      descricao: `${quando} A central vai falar com você e com o outro lado.`,
      campo: "O que houve",
      botao: "Não aconteceu",
      feito: "Resposta registrada. A central vai conferir.",
    },
  }[tipo];

  return (
    <Confirmar
      titulo={textos.titulo}
      descricao={textos.descricao}
      campo={textos.campo}
      campoObrigatorio={tipo === "cancelar" || tipo === "nao_aconteceu"}
      botao={textos.botao}
      fechar={fechar}
      aoConfirmar={async (texto) => {
        const ok = await executar(() => {
          if (tipo === "recusar") {
            return supabase.rpc("responder_aula", {
              p_aula: aula.id,
              p_aceita: false,
              p_motivo: texto,
            });
          }
          if (tipo === "cancelar") {
            return supabase.rpc("cancelar_aula", { p_aula: aula.id, p_motivo: texto });
          }
          return supabase.rpc("validar_aula", {
            p_aula: aula.id,
            p_aconteceu: tipo === "aconteceu",
            p_obs: texto,
          });
        }, textos.feito);
        if (ok) await recarregar();
        return ok;
      }}
    />
  );
}
