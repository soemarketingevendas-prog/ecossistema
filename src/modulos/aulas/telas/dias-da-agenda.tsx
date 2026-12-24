import { Carregando, Falha, Vazio } from "@/components/base";
import { agendaDoDia, comAntecedencia, type Faixa } from "@/lib/agenda";
import { dataSP, diaSemana, fmtData, fmtHora, somarDias } from "@/lib/formato";
import { DIAS } from "@/lib/rotulos";
import { useAgenda } from "@/modulos/aulas/dados/agenda";

const COR: Record<string, string> = {
  livre: "border-primary bg-accent",
  ocupado: "bg-muted text-muted-foreground",
  passou: "border-dashed text-muted-foreground",
  aula: "border-foreground bg-foreground text-background",
  pedida: "border-foreground bg-card",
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
  return (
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
                  const aula = aulas.find(
                    (a) => new Date(a.inicio) < f.fim && new Date(a.fim) > f.inicio,
                  );
                  const texto = aula
                    ? `${aula.contato?.nome ?? "Aula"}${aula.status === "agendada" ? ", a confirmar" : ""}`
                    : { livre: "Livre", ocupado: nomeOcupado, passou: "Encerrado" }[f.situacao];
                  const cor =
                    COR[aula ? (aula.status === "agendada" ? "pedida" : "aula") : f.situacao];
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
  );
}
