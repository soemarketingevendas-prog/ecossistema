import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  Cabecalho,
  Campo,
  Carregando,
  Cartao,
  Escolha,
  Falha,
  SemPermissao,
  Vazio,
} from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import type { Faixa } from "@/lib/agenda";
import { executar } from "@/lib/executar";
import { dataSP, fmtData, fmtDataHora, fmtHora, somarDias } from "@/lib/formato";
import { VIA } from "@/lib/rotulos";
import { segundaDe } from "@/lib/semana";
import { usePacotes } from "@/modulos/aulas/dados/pacotes";

import { DiasDaAgenda } from "./dias-da-agenda";
import { HorariosDaSemana } from "./horarios-da-semana";
import { MarcarAula } from "./marcar-aula";

export function Agenda() {
  const { ve, perfis } = useAcesso();
  if (ve(VIA, "admin", "comercial", "suporte")) return <DaCentral />;
  if (perfis(VIA).includes("instrutor")) return <DoInstrutor />;
  return <SemPermissao />;
}

function Semana({ de, mudar }: { de: string; mudar: (d: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        aria-label="Semana anterior"
        onClick={() => mudar(somarDias(de, -7))}
      >
        Anterior
      </Button>
      <span className="text-sm">
        {fmtData(de).slice(0, 5)} a {fmtData(somarDias(de, 6)).slice(0, 5)}
      </span>
      <Button variant="outline" aria-label="Próxima semana" onClick={() => mudar(somarDias(de, 7))}>
        Próxima
      </Button>
    </div>
  );
}

function DaCentral() {
  const { pode } = useAcesso();
  const podeMarcar = pode(VIA, "admin", "comercial", "suporte");
  const [instrutor, setInstrutor] = useState("");
  const [de, setDe] = useState(segundaDe(dataSP(new Date())));
  const [faixa, setFaixa] = useState<Faixa | null>(null);
  const pacotes = usePacotes(podeMarcar);
  const q = useQuery({
    queryKey: ["instrutores", "aprovados"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instrutores")
        .select("id,nome,cidade")
        .eq("empresa_id", VIA)
        .in("etapa", ["aprovado", "ativo"])
        .order("nome")
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
  return (
    <div>
      <Cabecalho
        titulo="Agenda do instrutor"
        descricao={
          podeMarcar
            ? "O instrutor é dono da agenda. Toque em um horário livre para propor uma aula."
            : "O instrutor é dono da agenda."
        }
      />
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <Vazio>Nenhum instrutor aprovado ainda.</Vazio>
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Campo rotulo="Instrutor" className="w-full sm:w-72">
              <Escolha
                rotulo="Instrutor"
                value={instrutor}
                onChange={setInstrutor}
                placeholder="Escolha o instrutor"
                opcoes={q.data.map((i) => ({ v: i.id, l: `${i.nome}, ${i.cidade}` }))}
              />
            </Campo>
            <Semana de={de} mudar={setDe} />
          </div>
          {instrutor ? (
            <Cartao>
              <DiasDaAgenda
                instrutor={instrutor}
                de={de}
                {...(podeMarcar ? { aoTocar: (f, tipo) => tipo === "livre" && setFaixa(f) } : {})}
              />
            </Cartao>
          ) : (
            <Vazio>Escolha um instrutor para ver a semana dele.</Vazio>
          )}
        </div>
      )}
      {podeMarcar && faixa && pacotes.data && (
        <MarcarAula
          pacotes={pacotes.data.filter((p) => p.podeMarcar && p.instrutor_id === instrutor)}
          horario={faixa}
          fechar={() => setFaixa(null)}
        />
      )}
    </div>
  );
}

function DoInstrutor() {
  const qc = useQueryClient();
  const [de, setDe] = useState(segundaDe(dataSP(new Date())));
  const [toque, setToque] = useState<{ faixa: Faixa; tipo: "livre" | "ocupado" } | null>(null);
  const eu = useQuery({
    queryKey: ["meu-instrutor"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("meu_instrutor");
      if (error) throw error;
      return data;
    },
  });
  if (eu.isPending) return <Carregando />;
  if (eu.isError) return <Falha erro={eu.error} />;
  if (!eu.data) return <SemPermissao />;
  const id = eu.data;
  const horario = toque
    ? `${fmtDataHora(toque.faixa.inicio.toISOString())} às ${fmtHora(toque.faixa.fim)}`
    : "";

  async function gravar(acao: Parameters<typeof executar>[0], texto: string) {
    const ok = await executar(acao, texto);
    if (ok) await qc.invalidateQueries({ queryKey: ["agenda", id] });
    return ok;
  }

  return (
    <div>
      <Cabecalho
        titulo="Minha agenda"
        descricao="Toque em um horário livre para fechar. A central vê só que ele está ocupado."
      >
        <Semana de={de} mudar={setDe} />
      </Cabecalho>
      <div className="grid gap-4">
        <Cartao>
          <DiasDaAgenda
            instrutor={id}
            de={de}
            nomeOcupado="Fechado por mim"
            aoTocar={(faixa, tipo) => setToque({ faixa, tipo })}
          />
        </Cartao>
        <Cartao>
          <h2 className="mb-3 text-base font-semibold">Horários da semana</h2>
          <HorariosDaSemana id={id} editar />
        </Cartao>
      </div>
      {toque?.tipo === "livre" && (
        <Confirmar
          titulo="Fechar este horário?"
          descricao={`${horario}. A central não vai poder marcar aula nele.`}
          campo="Anotação, só você vê"
          campoObrigatorio={false}
          botao="Fechar horário"
          fechar={() => setToque(null)}
          aoConfirmar={(texto) =>
            gravar(
              () =>
                supabase.from("bloqueios").insert({
                  instrutor_id: id,
                  inicio: toque.faixa.inicio.toISOString(),
                  fim: toque.faixa.fim.toISOString(),
                  anotacao: texto || null,
                }),
              "Horário fechado.",
            )
          }
        />
      )}
      {toque?.tipo === "ocupado" && (
        <Confirmar
          titulo="Abrir este horário de novo?"
          descricao={`${horario}. A central volta a poder marcar aula nele.`}
          botao="Abrir horário"
          fechar={() => setToque(null)}
          aoConfirmar={() =>
            gravar(
              () =>
                supabase
                  .from("bloqueios")
                  .delete()
                  .eq("instrutor_id", id)
                  .lt("inicio", toque.faixa.fim.toISOString())
                  .gt("fim", toque.faixa.inicio.toISOString())
                  .select("id"),
              "Horário aberto.",
            )
          }
        />
      )}
    </div>
  );
}
