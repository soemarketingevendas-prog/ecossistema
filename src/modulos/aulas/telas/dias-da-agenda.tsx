import { Carregando, Falha, Vazio } from "@/components/base";
import { agendaDoDia, comAntecedencia, type Faixa } from "@/lib/agenda";
import { dataSP, diaSemana, fmtData, fmtHora, somarDias } from "@/lib/formato";
import { DIAS, ROTULO_AGENDA } from "@/lib/rotulos";
import { useAgenda } from "@/modulos/aulas/dados/agenda";
import { estadoNaAgenda } from "@/modulos/aulas/regras/aulas";

const COR: Record<string, string> = {
  livre: "border-primary bg-accent",
  ocupado: "bg-muted text-muted-foreground",
  passou: "border-dashed text-muted-foreground",
  reservada: "border-foreground bg-foreground text-background",
  aguardando: "border-amber-600 bg-amber-50 text-amber-950",
  concluida: "border-green-700 bg-green-50 text-green-950",
  divergente: "border-red-700 bg-red-50 text-red-950",
  cancelada: "border-dashed border-muted-foreground bg-card text-muted-foreground line-through",
  falta: "border-purple-700 bg-purple-50 text-purple-950",
};

/**
 * Sete dias da agenda. Quem pode ver a aula vê o nome do aluno; os outros
 * veem só livre ou ocupado. Com `aoTocar`, os horários viram botões.
 */
export function DiasDaAgenda({
  instrutor,
  de,
  aoTocar,
  nomeOcupado = "Ocupado",
}: {
  instrutor: string;
  de: string;
  aoTocar?: (f: Faixa, tipo: "livre" | "ocupado") => void;
  nomeOcupado?: string;
}) {
  const q = useAgenda(instrutor, de, 7);
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  const { janelas, ocupados, aulas, antecedencia } = q.data;
  if (janelas.length === 0) {
    return <Vazio>Este instrutor ainda não informou os horários da semana.</Vazio>;
  }
  const agora = new Date();
  return (
    <>
      <Legenda />
      <ul className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))]">
        {Array.from({ length: 7 }, (_, n) => somarDias(de, n)).map((dia) => {
          const faixas = agendaDoDia(dia, janelas, ocupados, comAntecedencia(antecedencia));
          const temAula = aulas.some((a) => dataSP(new Date(a.inicio)) === dia);
          const encerrado = !temAula && faixas.every((f) => f.situacao === "passou");
          return (
            <li key={dia}>
              <p className="mb-2 text-sm font-medium">
                {DIAS[diaSemana(dia)]}{" "}
                <span className="text-muted-foreground">{fmtData(dia).slice(0, 5)}</span>
              </p>
              {faixas.length === 0 ? (
                <p className="text-xs text-muted-foreground">Não atende.</p>
              ) : encerrado ? (
                <p className="text-xs text-muted-foreground">Dia encerrado.</p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-1">
                  {faixas.map((f) => {
                    const doHorario = aulas.filter(
                      (a) => new Date(a.inicio) < f.fim && new Date(a.fim) > f.inicio,
                    );
                    // Aula cancelada não esconde a que entrou no lugar nem um horário que voltou a ficar livre.
                    const aula =
                      doHorario.find((a) => estadoNaAgenda(a, agora) !== "cancelada") ??
                      (f.situacao === "passou" ? doHorario[0] : undefined);
                    const estado = aula ? estadoNaAgenda(aula, agora) : f.situacao;
                    const texto = aula
                      ? `${aula.contato?.nome ?? "Aula"}, ${aula.status === "agendada" ? "a confirmar" : ROTULO_AGENDA[estadoNaAgenda(aula, agora)].toLowerCase()}`
                      : { livre: "Disponível", ocupado: nomeOcupado, passou: "Encerrado" }[
                          f.situacao
                        ];
                    const cor = COR[estado];
                    const classe = `rounded-md border px-2 py-1.5 text-left text-xs ${cor}`;
                    const conteudo = (
                      <>
                        <span className="block font-semibold">{fmtHora(f.inicio)}</span>
                        <span className="block break-words">{texto}</span>
                      </>
                    );
                    const chave = f.inicio.toISOString();
                    return aoTocar && !aula && f.situacao !== "passou" ? (
                      <button
                        key={chave}
                        type="button"
                        className={`${classe} hover:border-foreground`}
                        onClick={() => aoTocar(f, f.situacao as "livre" | "ocupado")}
                      >
                        {conteudo}
                      </button>
                    ) : (
                      <div key={chave} className={classe}>
                        {conteudo}
                      </div>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Legenda() {
  return (
    <ul aria-label="Legenda da agenda" className="mb-4 flex flex-wrap gap-1.5 text-xs">
      {Object.entries(ROTULO_AGENDA).map(([estado, nome]) => (
        <li key={estado} className={`rounded-md border px-2 py-0.5 ${COR[estado]}`}>
          {nome}
        </li>
      ))}
    </ul>
  );
}
