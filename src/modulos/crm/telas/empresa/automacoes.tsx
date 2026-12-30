import { useState, type FormEvent } from "react";

import { Cabecalho, Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { fmtDataHora } from "@/lib/formato";
import {
  useAutomacoesDa,
  useFluxosDa,
  useHistoricoDasAutomacoes,
  useHistoricoDoTempo,
  useTempoDa,
} from "@/modulos/crm/dados/automacoes";
import { useCaptacao } from "@/modulos/crm/dados/captacao";
import { banco, useGravar, useLimiteDa } from "@/modulos/crm/dados/empresa";
import {
  alcance,
  DIAS,
  linhaDoTempo,
  previa,
  resultadoDa,
  TEMPO_PADRAO,
  type Automacao,
  type Tempo,
} from "@/modulos/crm/regras/automacoes";
import { LIMITE_PADRAO } from "@/modulos/crm/regras/conversas";
import { AgenteDeIa } from "@/modulos/crm/telas/empresa/agente-ia";
import { ConsumoDoMes } from "@/modulos/crm/telas/empresa/consumo";

type Campanha = { id: string; nome: string };

export const QUANDO: Record<Automacao["tipo"], string> = {
  boas_vindas: "O lead chega por uma campanha",
  primeira_mensagem: "O cliente começa uma conversa",
};

/** Regras que o sistema cumpre sozinho: boas-vindas, fluxos e o que fazer quando ninguém responde. */
export function Automacoes({ empresa }: { empresa: string }) {
  const gravar = useGravar(empresa);
  const q = useAutomacoesDa(empresa);
  const fluxos = useFluxosDa(empresa).data ?? [];
  const historico = useHistoricoDasAutomacoes(empresa);
  const tempo = useHistoricoDoTempo(empresa);
  // Quem não cuida da captação fica só com "todas as campanhas".
  const campanhas: Campanha[] = useCaptacao(empresa).data?.campanhas ?? [];
  const [janela, setJanela] = useState<{ regra: Automacao | null } | null>(null);
  const [tirar, setTirar] = useState<Automacao | null>(null);
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  const nomeDa = (id: string) => q.data.find((a) => a.id === id)?.nome ?? "Regra apagada";
  const textoDoFluxo = (id: string) => {
    const nome = fluxos.find((f) => f.id === id)?.nome;
    return nome ? `Começa o fluxo: ${nome}` : "Começa um fluxo";
  };
  // Os dois históricos numa lista só, do mais novo para o mais antigo.
  const linhas = [
    ...(historico.data ?? []).map((h) => ({
      id: h.id,
      criado_em: h.criado_em,
      contato: h.contato,
      regra: nomeDa(h.automacao_id),
      resultado: resultadoDa(h),
    })),
    ...(tempo.data ?? []).map((h) => ({
      id: h.id,
      criado_em: h.criado_em,
      contato: h.contato,
      ...linhaDoTempo(h),
    })),
  ]
    .sort((a, b) => new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime())
    .slice(0, 100);
  return (
    <>
      <Cabecalho
        titulo="Automações"
        descricao="Escolha quando o WhatsApp envia uma mensagem de boas-vindas ou começa um fluxo de atendimento: quando o lead chega por uma campanha ou quando o cliente começa uma conversa."
      >
        <Button onClick={() => setJanela({ regra: null })}>Nova regra</Button>
      </Cabecalho>
      {q.data.length === 0 ? (
        <Vazio>Nenhuma regra criada.</Vazio>
      ) : (
        <ul aria-label="Regras" className="divide-y rounded-lg border bg-card">
          {q.data.map((a) => {
            const tipo = a.tipo ?? "boas_vindas";
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-48 flex-1">
                  <p className="font-medium break-words">{a.nome}</p>
                  <p className="text-xs break-words text-muted-foreground">
                    {QUANDO[tipo]}
                    {tipo === "boas_vindas" && ` · ${alcance(a, campanhas)}`}
                  </p>
                  {a.fluxo_id ? (
                    <p className="mt-1 break-words text-muted-foreground">
                      {textoDoFluxo(a.fluxo_id)}
                    </p>
                  ) : (
                    a.texto && (
                      <p className="mt-1 break-words whitespace-pre-wrap text-muted-foreground">
                        {a.texto}
                      </p>
                    )
                  )}
                </div>
                <span className="flex items-center gap-2">
                  <Switch
                    aria-label={`Ligar ${a.nome}`}
                    checked={a.ativa}
                    onCheckedChange={(ligar) =>
                      void gravar(
                        async () =>
                          await banco.from("automacoes").update({ ativa: ligar }).eq("id", a.id),
                        ligar ? "Regra ligada." : "Regra desligada.",
                      )
                    }
                  />
                  {a.ativa ? "Ligada" : "Desligada"}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    aria-label={`Mudar ${a.nome}`}
                    onClick={() => setJanela({ regra: a })}
                  >
                    Mudar
                  </Button>
                  <Button
                    variant="outline"
                    aria-label={`Tirar ${a.nome}`}
                    onClick={() => setTirar(a)}
                  >
                    Tirar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <QuandoNinguemResponde empresa={empresa} />
      <AgenteDeIa empresa={empresa} />
      <ConsumoDoMes empresa={empresa} />
      <h2 className="mt-8 mb-2 text-lg font-semibold">Histórico</h2>
      {historico.isPending || tempo.isPending ? (
        <Carregando />
      ) : historico.isError || tempo.isError ? (
        <Falha erro={historico.error ?? tempo.error} />
      ) : linhas.length === 0 ? (
        <Vazio>Nenhuma regra rodou ainda.</Vazio>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <caption className="sr-only">As 100 últimas vezes que uma regra rodou</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                {["Quando", "Lead", "Regra", "Resultado"].map((t) => (
                  <th key={t} scope="col" className="px-4 py-2 font-medium">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {linhas.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                    {fmtDataHora(h.criado_em)}
                  </td>
                  <td className="px-4 py-2 break-words">{h.contato}</td>
                  <td className="px-4 py-2 break-words">{h.regra}</td>
                  <td className="px-4 py-2 break-words">{h.resultado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {janela && (
        <RegraJanela
          empresa={empresa}
          regra={janela.regra}
          campanhas={campanhas}
          fechar={() => setJanela(null)}
        />
      )}
      {tirar && (
        <Confirmar
          titulo={`Tirar a regra "${tirar.nome}"`}
          descricao="Ela para de rodar e o histórico dela some. As mensagens já enviadas continuam nas conversas."
          botao="Tirar"
          fechar={() => setTirar(null)}
          aoConfirmar={() =>
            gravar(
              async () => await banco.from("automacoes").delete().eq("id", tirar.id),
              "Regra tirada.",
            )
          }
        />
      )}
    </>
  );
}

/** O horário de atendimento e as duas regras de tempo. Uma linha por empresa; sem linha, tudo desligado. */
function QuandoNinguemResponde({ empresa }: { empresa: string }) {
  const q = useTempoDa(empresa);
  return (
    <section aria-label="Quando ninguém responde" className="mt-8">
      <h2 className="mb-1 text-lg font-semibold">Quando ninguém responde</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        O sistema confere a cada minuto, só dentro do horário de atendimento. Os avisos chegam como
        tarefa na tela Atividades.
      </p>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        // A chave refaz o formulário quando o banco devolve outra coisa.
        <TempoForm
          key={JSON.stringify(q.data)}
          empresa={empresa}
          inicial={q.data ?? TEMPO_PADRAO}
        />
      )}
    </section>
  );
}

function TempoForm({ empresa, inicial }: { empresa: string; inicial: Tempo }) {
  const gravar = useGravar(empresa);
  const limite = useLimiteDa(empresa).data?.[0]?.espera_min ?? LIMITE_PADRAO;
  // O banco devolve a hora com segundos; o campo de hora quer só hora e minuto.
  const [t, setT] = useState<Tempo>({
    ...inicial,
    abre: inicial.abre.slice(0, 5),
    fecha: inicial.fecha.slice(0, 5),
  });
  const muda = (p: Partial<Tempo>) => setT({ ...t, ...p });
  const pronto =
    t.dias.length > 0 && t.abre < t.fecha && t.sem_contato_min >= 1 && t.sem_contato_min <= 1440;
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    void gravar(
      async () =>
        await banco
          .from("automacoes_tempo")
          .upsert({ empresa_id: empresa, ...t }, { onConflict: "empresa_id" }),
      "Regras salvas.",
    );
  };
  return (
    <form onSubmit={salvar} className="grid gap-4 rounded-lg border bg-card p-4 text-sm">
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 font-medium">Horário de atendimento</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {DIAS.map((dia, n) => (
            <label key={dia} className="flex items-center gap-2">
              <Checkbox
                checked={t.dias.includes(n)}
                onCheckedChange={(v) =>
                  muda({
                    dias: v === true ? [...t.dias, n].sort() : t.dias.filter((x) => x !== n),
                  })
                }
              />
              {dia}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          Das
          <Input
            type="time"
            aria-label="Abre às"
            className="w-28"
            required
            value={t.abre}
            onChange={(e) => muda({ abre: e.target.value })}
          />
          às
          <Input
            type="time"
            aria-label="Fecha às"
            className="w-28"
            required
            value={t.fecha}
            onChange={(e) => muda({ fecha: e.target.value })}
          />
        </div>
        {t.abre >= t.fecha && (
          <p className="text-destructive">A hora de fechar precisa ser depois da hora de abrir.</p>
        )}
      </fieldset>
      <div className="flex flex-wrap items-start gap-3">
        <Switch
          aria-label="Passar adiante o lead sem primeiro contato"
          checked={t.sem_contato}
          onCheckedChange={(v) => muda({ sem_contato: v })}
        />
        <div className="min-w-48 flex-1">
          <p className="font-medium">Lead novo sem primeiro contato</p>
          <p className="text-muted-foreground">
            Se o vendedor não escrever, ligar, anotar no card nem concluir a tarefa nesse tempo, o
            card passa para o próximo vendedor da fila da campanha. Só uma vez por lead. Quem perdeu
            e quem recebeu são avisados.
          </p>
          <label className="mt-2 flex items-center gap-2">
            Passar depois de
            <Input
              type="number"
              aria-label="Minutos sem primeiro contato"
              className="w-24"
              min={1}
              max={1440}
              required
              value={t.sem_contato_min || ""}
              onChange={(e) => muda({ sem_contato_min: Number(e.target.value) })}
            />
            minutos
          </label>
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <Switch
          aria-label="Avisar quando o cliente espera resposta"
          checked={t.sem_resposta}
          onCheckedChange={(v) => muda({ sem_resposta: v })}
        />
        <div className="min-w-48 flex-1">
          <p className="font-medium">Cliente esperando resposta</p>
          <p className="text-muted-foreground">
            Quando a espera passa do limite da Supervisão (hoje {limite}{" "}
            {limite === 1 ? "minuto" : "minutos"}), o atendente recebe uma tarefa para responder e o
            gestor comercial é avisado. O limite se muda na Supervisão, dentro do Inbox.
          </p>
        </div>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={!pronto}>
          Salvar regras de tempo
        </Button>
      </div>
    </form>
  );
}

export function RegraJanela({
  empresa,
  regra,
  campanhas,
  fluxo,
  fechar,
}: {
  empresa: string;
  regra: Automacao | null;
  campanhas: Campanha[];
  fluxo?: { id: string; nome: string } | undefined;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const fluxos = useFluxosDa(empresa).data ?? [];
  const [nome, setNome] = useState(regra?.nome ?? "");
  const [tipo, setTipo] = useState<Automacao["tipo"]>(regra?.tipo ?? "boas_vindas");
  const [acao, setAcao] = useState<"texto" | "fluxo">(
    fluxo || regra?.fluxo_id || regra?.tipo === "primeira_mensagem" ? "fluxo" : "texto",
  );
  const [texto, setTexto] = useState(regra?.texto ?? "");
  const [fluxoId, setFluxoId] = useState(fluxo?.id ?? regra?.fluxo_id ?? "");
  const [todas, setTodas] = useState(!regra?.campanhas);
  const [escolhidas, setEscolhidas] = useState<string[]>(regra?.campanhas ?? []);

  const acaoFinal: "texto" | "fluxo" = fluxo || tipo === "primeira_mensagem" ? "fluxo" : acao;
  const fluxoFinal = fluxo?.id ?? fluxoId;
  const temAcao = acaoFinal === "texto" ? !!texto.trim() : !!fluxoFinal;
  const temCampanha = tipo === "primeira_mensagem" || todas || escolhidas.length > 0;
  const pronto = nome.trim().length >= 2 && temAcao && temCampanha;

  const mudarQuando = (novoTipo: Automacao["tipo"]) => {
    setTipo(novoTipo);
    if (novoTipo === "primeira_mensagem") setAcao("fluxo");
  };

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const linha = {
      nome: nome.trim(),
      tipo,
      texto: acaoFinal === "texto" ? texto.trim() : null,
      fluxo_id: acaoFinal === "fluxo" ? fluxoFinal : null,
      campanhas: tipo === "primeira_mensagem" || todas ? null : escolhidas,
    };
    const deu = await gravar(
      async () =>
        regra
          ? await banco.from("automacoes").update(linha).eq("id", regra.id)
          : // Nasce desligada: quem cria confere antes de ligar.
            await banco.from("automacoes").insert({ empresa_id: empresa, ...linha }),
      regra ? "Regra salva." : "Regra criada. Ligue quando estiver certa.",
    );
    if (deu) fechar();
  };

  return (
    <Janela
      titulo={regra ? `Mudar "${regra.nome}"` : "Nova regra"}
      descricao="Escolha quando a regra começa e o que ela faz pelo WhatsApp da empresa. A regra nasce desligada para você conferir antes de ligar."
      larga
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4">
        <Campo rotulo="Nome da regra">
          <Input
            aria-label="Nome da regra"
            minLength={2}
            maxLength={60}
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        <fieldset className="grid gap-2 text-sm">
          <legend className="mb-1.5 text-sm font-medium">Quando</legend>
          <RadioGroup
            aria-label="Quando"
            value={tipo}
            onValueChange={(v) => mudarQuando(v as Automacao["tipo"])}
          >
            <label className="flex items-center gap-2">
              <RadioGroupItem value="boas_vindas" />
              {QUANDO.boas_vindas}
            </label>
            <label className="flex items-center gap-2">
              <RadioGroupItem value="primeira_mensagem" />
              {QUANDO.primeira_mensagem}
            </label>
          </RadioGroup>
        </fieldset>
        <fieldset className="grid gap-2 text-sm">
          <legend className="mb-1.5 text-sm font-medium">O que fazer</legend>
          {fluxo ? (
            <p className="rounded-md border bg-muted/50 px-3 py-2 break-words">
              Começar o fluxo: <span className="font-medium">{fluxo.nome}</span>
            </p>
          ) : (
            <>
              <RadioGroup
                aria-label="O que fazer"
                value={acaoFinal}
                onValueChange={(v) => setAcao(v as "texto" | "fluxo")}
              >
                <label className="flex items-center gap-2">
                  <RadioGroupItem value="texto" disabled={tipo === "primeira_mensagem"} />
                  <span className={tipo === "primeira_mensagem" ? "text-muted-foreground" : ""}>
                    Enviar uma mensagem
                  </span>
                </label>
                <label className="flex items-center gap-2">
                  <RadioGroupItem value="fluxo" />
                  Começar um fluxo
                </label>
              </RadioGroup>
              {tipo === "primeira_mensagem" && (
                <p className="text-xs text-muted-foreground">
                  Quando o cliente começa uma conversa, a regra sempre começa um fluxo.
                </p>
              )}
            </>
          )}
        </fieldset>
        {acaoFinal === "texto" ? (
          <>
            <Campo rotulo="Mensagem">
              <Textarea
                aria-label="Mensagem"
                rows={4}
                maxLength={1000}
                required
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Escreva {"{nome}"} onde quiser o primeiro nome do lead.
              </p>
            </Campo>
            {texto.trim() && (
              <p className="rounded-md border bg-muted/50 p-2 text-sm break-words whitespace-pre-wrap">
                <span className="block text-xs text-muted-foreground">
                  Como a Maria Silva vai ler:
                </span>
                {previa(texto.trim(), "Maria Silva")}
              </p>
            )}
          </>
        ) : (
          !fluxo && (
            <Campo rotulo="Fluxo">
              {fluxos.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum fluxo criado nesta empresa. Crie um na tela Fluxos.
                </p>
              ) : (
                <Escolha
                  rotulo="Fluxo"
                  placeholder="Escolha um fluxo"
                  value={fluxoId}
                  onChange={setFluxoId}
                  opcoes={fluxos.map((f) => ({ v: f.id, l: f.nome }))}
                />
              )}
            </Campo>
          )
        )}
        {tipo === "boas_vindas" && (
          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-1.5 text-sm font-medium">Campanhas</legend>
            <label className="flex items-center gap-2">
              <Checkbox checked={todas} onCheckedChange={(v) => setTodas(v === true)} />
              Todas as campanhas
            </label>
            {!todas &&
              (campanhas.length === 0 ? (
                <p className="text-muted-foreground">Nenhuma campanha criada nesta empresa.</p>
              ) : (
                campanhas.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 pl-6">
                    <Checkbox
                      checked={escolhidas.includes(c.id)}
                      onCheckedChange={(v) =>
                        setEscolhidas(
                          v === true ? [...escolhidas, c.id] : escolhidas.filter((x) => x !== c.id),
                        )
                      }
                    />
                    {c.nome}
                  </label>
                ))
              ))}
          </fieldset>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!pronto}>
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}
