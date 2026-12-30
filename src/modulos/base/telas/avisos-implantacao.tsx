import { useState, type FormEvent } from "react";

import { Campo, Escolha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deInputLocal, fmtDataHora, paraInputLocal } from "@/lib/formato";
import { useGravarCrm } from "@/modulos/base/dados/crms";
import type { Implantacao, PainelDeImplantacao } from "@/modulos/base/regras/implantacao";

const DURACOES = [30, 60, 90, 120, 180];

/** Na etapa 15: a reunião de treinamento na agenda da equipe (banco/63). Realizada, marca a etapa sozinha. */
export function TreinamentoNaFicha({ i, painel }: { i: Implantacao; painel: PainelDeImplantacao }) {
  const gravar = useGravarCrm();
  const [aberta, setAberta] = useState(false);
  const t = i.treinamento;
  const marcado = t && !t.realizada_em ? t : null;
  // Quem não troca responsável escolhe entre os dois da ficha.
  const pessoas = [
    ...new Set(
      [...painel.pessoas, i.responsavel, i.responsavel_cs, marcado?.responsavel].filter(
        (p): p is string => !!p,
      ),
    ),
  ].sort();
  const [quando, setQuando] = useState("");
  const [minutos, setMinutos] = useState("60");
  const [quem, setQuem] = useState("");
  function abrir() {
    setQuando(paraInputLocal(marcado?.inicio));
    setQuem(marcado?.responsavel ?? i.responsavel ?? pessoas[0] ?? "");
    setAberta(true);
  }
  async function agendar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      "agendar_treinamento",
      {
        p_empresa: i.empresa,
        p_inicio: deInputLocal(quando),
        p_minutos: Number(minutos),
        p_quem: quem,
      },
      marcado ? "Treinamento remarcado." : "Treinamento agendado.",
    );
    if (ok) setAberta(false);
  }
  return (
    <div className="grid gap-2">
      {t && (
        <p className="text-sm break-words">
          {t.realizada_em
            ? `Treinamento realizado em ${fmtDataHora(t.realizada_em)}, com ${t.responsavel}.`
            : `Treinamento agendado para ${fmtDataHora(t.inicio)}, com ${t.responsavel}. Ao marcar a reunião como realizada na agenda, esta etapa é marcada sozinha.`}
        </p>
      )}
      {!i.concluida_em && !t?.realizada_em && (
        <div>
          <Button size="sm" variant="outline" onClick={abrir}>
            {marcado ? "Remarcar treinamento" : "Agendar treinamento"}
          </Button>
        </div>
      )}
      {aberta && (
        <Janela
          titulo={marcado ? "Remarcar treinamento" : "Agendar treinamento"}
          descricao="Cria a reunião na agenda da equipe. Nada é enviado ao cliente."
          fechar={() => setAberta(false)}
        >
          <form onSubmit={agendar} className="grid gap-4">
            <Campo rotulo="Dia e hora">
              <Input
                required
                type="datetime-local"
                aria-label="Dia e hora"
                value={quando}
                onChange={(e) => setQuando(e.target.value)}
              />
            </Campo>
            <Campo rotulo="Duração">
              <Escolha
                rotulo="Duração"
                value={minutos}
                onChange={setMinutos}
                opcoes={DURACOES.map((m) => ({ v: String(m), l: `${m} minutos` }))}
              />
            </Campo>
            <Campo rotulo="Quem vai dar o treinamento">
              <Escolha
                rotulo="Quem vai dar o treinamento"
                value={quem}
                onChange={setQuem}
                opcoes={pessoas.map((p) => ({ v: p, l: p }))}
              />
            </Campo>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAberta(false)}>
                Voltar
              </Button>
              <Button type="submit" disabled={!quando || !quem}>
                {marcado ? "Remarcar" : "Agendar"}
              </Button>
            </div>
          </form>
        </Janela>
      )}
    </div>
  );
}

/** Tudo o que aconteceu na ficha, do mais novo para o mais antigo. Só a equipe lê. */
export function HistoricoDaFicha({ i }: { i: Implantacao }) {
  const fatos = i.historico ?? [];
  if (fatos.length === 0) return null;
  return (
    <details className="rounded-lg border bg-card p-3">
      <summary className="cursor-pointer text-sm font-semibold">
        Histórico ({fatos.length === 50 ? "últimos 50" : fatos.length})
      </summary>
      <ul className="mt-3 grid gap-2">
        {fatos.map((f, k) => (
          <li key={k} className="grid gap-0.5 text-sm">
            <span className="break-words">{f.texto}</span>
            <span className="break-words text-muted-foreground">
              {fmtDataHora(f.em)}
              {f.autor && `, ${f.autor}`}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
