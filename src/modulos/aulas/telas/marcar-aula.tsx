import { useState, type FormEvent } from "react";

import { Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { agendaDoDia, comAntecedencia, type Faixa } from "@/lib/agenda";
import { executar } from "@/lib/executar";
import { dataSP, diaSemana, fmtData, fmtHora, somarDias } from "@/lib/formato";
import { DIAS } from "@/lib/rotulos";
import { useAgenda } from "@/modulos/aulas/dados/agenda";
import { useRecarregarOperacao, type Pacote } from "@/modulos/aulas/dados/pacotes";

const DIAS_A_FRENTE = 14;

/** Propõe um horário dentro da agenda do instrutor. A aula só vale depois que ele confirma. */
export function MarcarAula({
  pacotes,
  horario,
  fechar,
}: {
  /** Pacotes do mesmo instrutor, pagos e com aula sobrando. */
  pacotes: Pacote[];
  horario?: Faixa;
  fechar: () => void;
}) {
  const recarregar = useRecarregarOperacao();
  const [pacoteId, setPacoteId] = useState(pacotes.length === 1 ? (pacotes[0]?.id ?? "") : "");
  const [faixa, setFaixa] = useState<Faixa | null>(horario ?? null);
  const [local, setLocal] = useState("");
  const [enviando, setEnviando] = useState(false);
  const pacote = pacotes.find((p) => p.id === pacoteId);
  const instrutor = pacotes[0];

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!pacote || !faixa) return;
    setEnviando(true);
    const ok = await executar(
      () =>
        supabase.rpc("propor_aula", {
          p_pacote: pacote.id,
          p_inicio: faixa.inicio.toISOString(),
          p_fim: faixa.fim.toISOString(),
          p_local: local.trim(),
        }),
      "Horário proposto. Falta o instrutor confirmar.",
    );
    setEnviando(false);
    if (ok) {
      await recarregar();
      fechar();
    }
  }

  return (
    <Janela
      titulo="Marcar aula"
      descricao={`Com ${instrutor?.nomeInstrutor ?? "o instrutor"}. A aula só vale depois que ele confirmar.`}
      larga
      fechar={fechar}
    >
      {pacotes.length === 0 || !instrutor ? (
        <Vazio>Nenhum aluno deste instrutor tem pacote pago com aula sobrando.</Vazio>
      ) : (
        <form onSubmit={enviar} className="grid gap-4">
          {pacotes.length > 1 ? (
            <Campo rotulo="Aluno">
              <Escolha
                rotulo="Aluno"
                value={pacoteId}
                onChange={setPacoteId}
                opcoes={pacotes.map((p) => ({
                  v: p.id,
                  l: `${p.aluno}, restam ${p.restam} de ${p.aulas}`,
                }))}
              />
            </Campo>
          ) : (
            <p className="text-sm">
              <span className="font-medium">{instrutor.aluno}</span>, restam {instrutor.restam} de{" "}
              {instrutor.aulas} aulas.
            </p>
          )}
          {horario ? (
            <p className="text-sm">
              {DIAS[diaSemana(dataSP(horario.inicio))]}, {fmtData(horario.inicio.toISOString())},
              das {fmtHora(horario.inicio)} às {fmtHora(horario.fim)}
            </p>
          ) : (
            <Horarios instrutor={instrutor.instrutor_id} escolhido={faixa} escolher={setFaixa} />
          )}
          <Campo rotulo="Ponto de encontro">
            <Input
              aria-label="Ponto de encontro"
              required
              maxLength={300}
              value={local}
              onChange={(e) => setLocal(e.target.value)}
            />
          </Campo>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={fechar}>
              Voltar
            </Button>
            <Button type="submit" disabled={enviando || !pacote || !faixa || !local.trim()}>
              Propor horário
            </Button>
          </div>
        </form>
      )}
    </Janela>
  );
}

function Horarios({
  instrutor,
  escolhido,
  escolher,
}: {
  instrutor: string;
  escolhido: Faixa | null;
  escolher: (f: Faixa) => void;
}) {
  const hoje = dataSP(new Date());
  const q = useAgenda(instrutor, hoje, DIAS_A_FRENTE);
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  const { janelas, ocupados, antecedencia } = q.data;
  const dias = Array.from({ length: DIAS_A_FRENTE }, (_, n) => somarDias(hoje, n))
    .map((dia) => ({
      dia,
      livres: agendaDoDia(dia, janelas, ocupados, comAntecedencia(antecedencia)).filter(
        (f) => f.situacao === "livre",
      ),
    }))
    .filter((d) => d.livres.length > 0);
  if (dias.length === 0)
    return <Vazio>Nenhum horário livre nos próximos {DIAS_A_FRENTE} dias.</Vazio>;
  return (
    <div>
      <p className="mb-2 text-sm font-medium">Horários livres</p>
      <ul className="grid max-h-64 gap-3 overflow-y-auto rounded-md border p-3">
        {dias.map(({ dia, livres }) => (
          <li key={dia}>
            <p className="mb-1 text-xs text-muted-foreground">
              {DIAS[diaSemana(dia)]}, {fmtData(dia)}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {livres.map((f) => {
                const ativo = escolhido?.inicio.getTime() === f.inicio.getTime();
                return (
                  <Button
                    key={f.inicio.toISOString()}
                    type="button"
                    size="sm"
                    variant={ativo ? "default" : "outline"}
                    aria-pressed={ativo}
                    onClick={() => escolher(f)}
                  >
                    {fmtHora(f.inicio)}
                  </Button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
