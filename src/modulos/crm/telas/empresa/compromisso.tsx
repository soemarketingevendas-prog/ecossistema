import { useEffect, useState, type FormEvent } from "react";

import { Campo, Dado, Escolha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAcesso } from "@/lib/acesso";
import { deInputLocal, fmtHora, paraInputLocal } from "@/lib/formato";
import { useAcoesDaAgenda, useEquipeDaReuniao } from "@/modulos/crm/dados/agenda";
import { useOcupados } from "@/modulos/crm/dados/google";
import { useEscolhaDeContato } from "@/modulos/crm/dados/empresa";
import {
  conflitos,
  emailDoConvidado,
  erroDaReuniao,
  linkDoLocal,
  novaPara,
  participaDa,
  type ItemDaAgenda,
} from "@/modulos/crm/regras/agenda";

const UMA_HORA = 3_600_000;

function fimAcompanhando(inicioAtual: string, fimAtual: string, novoInicio: string): string {
  const novoIso = deInputLocal(novoInicio);
  if (!novoIso) return fimAtual;
  const novoMs = new Date(novoIso).getTime();
  if (Number.isNaN(novoMs)) return fimAtual;
  const inicioIso = deInputLocal(inicioAtual);
  const fimIso = deInputLocal(fimAtual);
  if (!inicioIso && fimIso) return fimAtual;
  const diff = inicioIso && fimIso ? new Date(fimIso).getTime() - new Date(inicioIso).getTime() : 0;
  const duracao = diff > 0 ? diff : UMA_HORA;
  return paraInputLocal(new Date(novoMs + duracao).toISOString());
}

function opcoesDeResponsavel(
  vendedores: string[],
  atual: string,
  inicial: string | null | undefined,
) {
  const lista = [
    ...new Set([
      ...vendedores.filter(Boolean),
      ...(inicial ? [inicial] : []),
      ...(atual ? [atual] : []),
    ]),
  ];
  return lista.map((v) => ({ v, l: v }));
}

function opcoesDeContato(
  contatos: { id: string; nome: string }[],
  atualId: string | null,
  atualNome: string | null,
) {
  const tem = atualId !== null && contatos.some((c) => c.id === atualId);
  return [
    { v: "nenhum", l: "Sem contato" },
    ...(!tem && atualId && atualNome ? [{ v: atualId, l: atualNome }] : []),
    ...contatos.map((c) => ({ v: c.id, l: c.nome })),
  ];
}

export function NovoCompromisso({
  empresa,
  itens,
  vendedores,
  veTodos,
  fechar,
}: {
  empresa: string;
  itens: ItemDaAgenda[];
  vendedores: string[];
  veTodos: boolean;
  fechar: () => void;
}) {
  const [tipo, setTipo] = useState<"reuniao" | "tarefa">("reuniao");
  return (
    <Janela
      titulo="Novo compromisso"
      descricao="Escolha se deseja marcar uma reunião ou criar uma tarefa."
      fechar={fechar}
    >
      <div role="group" aria-label="Tipo de compromisso" className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={tipo === "reuniao" ? "default" : "outline"}
          aria-pressed={tipo === "reuniao"}
          onClick={() => setTipo("reuniao")}
        >
          Reunião
        </Button>
        <Button
          type="button"
          variant={tipo === "tarefa" ? "default" : "outline"}
          aria-pressed={tipo === "tarefa"}
          onClick={() => setTipo("tarefa")}
        >
          Tarefa
        </Button>
      </div>
      {tipo === "reuniao" ? (
        <FormReuniao
          empresa={empresa}
          itens={itens}
          vendedores={vendedores}
          veTodos={veTodos}
          fechar={fechar}
        />
      ) : (
        <FormTarefa empresa={empresa} vendedores={vendedores} veTodos={veTodos} fechar={fechar} />
      )}
    </Janela>
  );
}

export function EditarCompromisso({
  empresa,
  item,
  itens,
  vendedores,
  veTodos,
  podeMudar = true,
  fechar,
}: {
  empresa: string;
  item: ItemDaAgenda;
  itens: ItemDaAgenda[];
  vendedores: string[];
  veTodos: boolean;
  podeMudar?: boolean;
  fechar: () => void;
}) {
  if (item.tipo === "reuniao") {
    return (
      <Janela
        titulo={podeMudar ? "Editar reunião" : "Reunião"}
        descricao={
          podeMudar
            ? "Altere os dados da reunião ou marque como concluída."
            : "Detalhes da reunião."
        }
        fechar={fechar}
      >
        <FormReuniao
          empresa={empresa}
          item={item}
          itens={itens}
          vendedores={vendedores}
          veTodos={veTodos}
          podeMudar={podeMudar}
          fechar={fechar}
        />
      </Janela>
    );
  }
  if (item.tipo === "tarefa") {
    return (
      <Janela
        titulo={podeMudar ? "Editar tarefa" : "Tarefa"}
        descricao={
          podeMudar ? "Altere os dados da tarefa ou marque como concluída." : "Detalhes da tarefa."
        }
        fechar={fechar}
      >
        <FormTarefa
          empresa={empresa}
          item={item}
          vendedores={vendedores}
          veTodos={veTodos}
          podeMudar={podeMudar}
          fechar={fechar}
        />
      </Janela>
    );
  }
  return (
    <Janela
      titulo="Próximo contato"
      descricao={
        podeMudar ? "Mude a data do retorno ou marque como concluído." : "Detalhes do retorno."
      }
      fechar={fechar}
    >
      <FormContato empresa={empresa} item={item} podeMudar={podeMudar} fechar={fechar} />
    </Janela>
  );
}

function FormReuniao({
  empresa,
  item,
  itens,
  vendedores,
  veTodos,
  podeMudar: podeMudarNaTela = true,
  fechar,
}: {
  empresa: string;
  item?: ItemDaAgenda;
  itens: ItemDaAgenda[];
  vendedores: string[];
  veTodos: boolean;
  podeMudar?: boolean;
  fechar: () => void;
}) {
  const reuniao = item?.reuniao ?? null;
  const { email } = useAcesso();
  const contatos = useEscolhaDeContato(empresa);
  const acoes = useAcoesDaAgenda(empresa);
  const equipe = useEquipeDaReuniao(empresa);
  // Quem só foi incluído vê e pode sair; o banco recusaria a edição.
  const soParticipa =
    !!reuniao && reuniao.responsavel !== email && !veTodos && participaDa(reuniao, email);
  const podeMudar = podeMudarNaTela && !soParticipa;
  const jaEstavam = (reuniao?.participantes ?? []).map((p) => p.email);
  const [pessoas, setPessoas] = useState(jaEstavam);
  const [colega, setColega] = useState("nenhum");
  const [convidado, setConvidado] = useState("");
  const [convidadoRuim, setConvidadoRuim] = useState(false);
  const eNova = novaPara(reuniao, email);
  useEffect(() => {
    if (eNova && reuniao) void acoes.ver(reuniao.id);
    // "acoes" é recriado a cada desenho; só importa a reunião aberta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eNova, reuniao?.id]);
  const [titulo, setTitulo] = useState(reuniao?.titulo ?? "");
  const [contato, setContato] = useState(reuniao?.contato_id ?? "nenhum");
  const [inicio, setInicio] = useState(paraInputLocal(reuniao?.inicio));
  const [fim, setFim] = useState(paraInputLocal(reuniao?.fim));
  const [responsavel, setResponsavel] = useState(reuniao?.responsavel ?? email);
  const [local, setLocal] = useState(reuniao?.local ?? "");
  const [observacao, setObservacao] = useState(reuniao?.observacao ?? "");
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const inicioIso = deInputLocal(inicio);
  const fimIso = deInputLocal(fim);
  const dono = veTodos ? responsavel : email;
  const erro = erroDaReuniao({ titulo, inicio: inicioIso, fim: fimIso });
  const fimInvalido = Boolean(inicioIso && fimIso && new Date(fimIso) <= new Date(inicioIso));
  const mostrarErro = Boolean(erro && (tentou || (titulo.trim() && fimInvalido)));
  const choques =
    inicioIso && fimIso && new Date(fimIso) > new Date(inicioIso) && dono
      ? conflitos(itens, {
          ...(reuniao ? { id: reuniao.id } : {}),
          inicio: inicioIso,
          fim: fimIso,
          responsavel: dono,
        })
      : [];
  const url = linkDoLocal(local);
  const livres = (equipe.data ?? []).filter((p) => p !== dono && !pessoas.includes(p));
  const incluir = (p: string) => setPessoas((l) => (l.includes(p) ? l : [...l, p]));
  function incluirConvidado() {
    const e = emailDoConvidado(convidado);
    setConvidadoRuim(!e);
    if (!e) return;
    incluir(e);
    setConvidado("");
  }
  const listaMudou = [...pessoas].sort().join() !== [...jaEstavam].sort().join();
  // Só de quem está entrando agora: quem já estava tem esta mesma reunião na agenda.
  const ocupados = useOcupados(
    empresa,
    pessoas.filter((p) => !jaEstavam.includes(p) && equipe.data?.includes(p)),
    inicioIso,
    fimIso,
  );

  function mudarInicio(v: string) {
    setInicio(v);
    setFim(fimAcompanhando(inicio, fim, v));
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (erro || !inicioIso || !fimIso) {
      setTentou(true);
      return;
    }
    setEnviando(true);
    const dados = {
      titulo: titulo.trim(),
      contato_id: contato === "nenhum" ? null : contato,
      inicio: inicioIso,
      fim: fimIso,
      responsavel: dono,
      local: local.trim() || null,
      observacao: observacao.trim() || null,
    };
    const ok = listaMudou
      ? await acoes.salvarReuniao(dados, reuniao?.id, pessoas)
      : reuniao
        ? await acoes.salvarReuniao(dados, reuniao.id)
        : await acoes.salvarReuniao(dados);
    setEnviando(false);
    if (ok) fechar();
  }

  async function comEspera(acao: () => Promise<boolean>) {
    setEnviando(true);
    const ok = await acao();
    setEnviando(false);
    if (ok) fechar();
  }

  async function alternarConcluido() {
    if (!item) return;
    setEnviando(true);
    const ok = await acoes.concluir(item);
    setEnviando(false);
    if (ok) fechar();
  }

  return (
    <form onSubmit={salvar} className="grid gap-4">
      {reuniao?.cancelada_em && (
        <p role="status" className="rounded-md border px-3 py-2 text-sm font-medium">
          Esta reunião foi cancelada.
        </p>
      )}
      <Campo rotulo="Título">
        <Input
          aria-label="Título"
          maxLength={200}
          disabled={!podeMudar}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
        />
      </Campo>
      {contatos !== null && (
        <Campo rotulo="Contato">
          <Escolha
            rotulo="Contato"
            disabled={!podeMudar}
            value={contato}
            onChange={setContato}
            opcoes={opcoesDeContato(
              contatos,
              reuniao?.contato_id ?? null,
              reuniao?.contato?.nome ?? null,
            )}
          />
        </Campo>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Início">
          <Input
            type="datetime-local"
            aria-label="Início"
            disabled={!podeMudar}
            value={inicio}
            onChange={(e) => mudarInicio(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Fim">
          <Input
            type="datetime-local"
            aria-label="Fim"
            disabled={!podeMudar}
            value={fim}
            onChange={(e) => setFim(e.target.value)}
          />
        </Campo>
      </div>
      {veTodos && (
        <Campo rotulo="Responsável">
          <Escolha
            rotulo="Responsável"
            disabled={!podeMudar}
            value={responsavel}
            onChange={setResponsavel}
            opcoes={opcoesDeResponsavel(vendedores, responsavel, reuniao?.responsavel)}
          />
        </Campo>
      )}
      <Campo rotulo="Link ou local">
        <Input
          aria-label="Link ou local"
          maxLength={300}
          disabled={!podeMudar}
          placeholder="Link da chamada ou endereço"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
        />
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-primary underline underline-offset-4"
          >
            Abrir link
          </a>
        )}
      </Campo>
      <Campo rotulo="Observação">
        <Textarea
          aria-label="Observação"
          maxLength={500}
          disabled={!podeMudar}
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
        />
      </Campo>
      {reuniao?.google_evento && (
        <p className="text-sm text-muted-foreground">
          Esta reunião está no Google Agenda do responsável.
        </p>
      )}
      <section className="grid gap-2 text-sm">
        <h3 className="font-medium">Participantes</h3>
        {pessoas.length === 0 ? (
          <p className="text-muted-foreground">Só o responsável.</p>
        ) : (
          <ul className="grid gap-1">
            {pessoas.map((p) => (
              <li key={p} className="flex items-center justify-between gap-2">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {p}
                  {equipe.data && !equipe.data.includes(p) && (
                    <span className="text-muted-foreground"> (convidado de fora)</span>
                  )}
                  {p in ocupados && (
                    <span className="text-muted-foreground">
                      {ocupados[p] ? " (ocupado neste horário)" : " (livre neste horário)"}
                    </span>
                  )}
                </span>
                {podeMudar && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Tirar ${p}`}
                    onClick={() => setPessoas((l) => l.filter((x) => x !== p))}
                  >
                    Tirar
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {podeMudar && livres.length > 0 && (
          <Escolha
            rotulo="Incluir colega"
            value={colega}
            onChange={(v) => {
              if (v !== "nenhum") incluir(v);
              setColega("nenhum");
            }}
            opcoes={[{ v: "nenhum", l: "Incluir colega" }, ...livres.map((p) => ({ v: p, l: p }))]}
          />
        )}
        {podeMudar && (
          <div className="flex gap-2">
            <Input
              type="email"
              aria-label="E-mail do convidado de fora"
              placeholder="E-mail do convidado de fora"
              maxLength={200}
              value={convidado}
              onChange={(e) => setConvidado(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                incluirConvidado();
              }}
            />
            <Button type="button" variant="outline" onClick={incluirConvidado}>
              Incluir
            </Button>
          </div>
        )}
        {convidadoRuim && (
          <p role="alert" className="font-medium text-destructive">
            Confira o e-mail do convidado.
          </p>
        )}
      </section>
      {mostrarErro && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {erro}
        </p>
      )}
      {podeMudar && choques.length > 0 && (
        <div
          role="status"
          className="rounded-md border border-amber-600 bg-amber-50 px-3 py-2 text-sm text-amber-950"
        >
          <p className="font-medium">
            {choques.length === 1
              ? "Existe outra reunião no mesmo horário:"
              : `Existem ${choques.length} reuniões no mesmo horário:`}
          </p>
          <ul className="mt-1 list-disc pl-4 text-xs">
            {choques.map((r) => (
              <li key={r.id}>
                {r.titulo} ({fmtHora(new Date(r.inicio))} às {fmtHora(new Date(r.fim))})
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs">Você ainda pode salvar mesmo assim.</p>
        </div>
      )}
      {podeMudar && (
        <div className="flex flex-wrap justify-end gap-2">
          {reuniao && (
            <Button
              type="button"
              variant="outline"
              disabled={enviando}
              onClick={() => void comEspera(() => acoes.cancelar(reuniao))}
            >
              {reuniao.cancelada_em ? "Reativar reunião" : "Cancelar reunião"}
            </Button>
          )}
          {item && (
            <Button
              type="button"
              variant="outline"
              disabled={enviando}
              onClick={() => void alternarConcluido()}
            >
              {item.concluido ? "Reabrir" : "Concluir"}
            </Button>
          )}
          <Button type="submit" disabled={enviando}>
            Salvar
          </Button>
        </div>
      )}
      {soParticipa && reuniao && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={enviando}
            onClick={() => void comEspera(() => acoes.sair(reuniao.id))}
          >
            Sair da reunião
          </Button>
        </div>
      )}
    </form>
  );
}

function FormTarefa({
  empresa,
  item,
  vendedores,
  veTodos,
  podeMudar = true,
  fechar,
}: {
  empresa: string;
  item?: ItemDaAgenda;
  vendedores: string[];
  veTodos: boolean;
  podeMudar?: boolean;
  fechar: () => void;
}) {
  const { email } = useAcesso();
  const contatos = useEscolhaDeContato(empresa);
  const acoes = useAcoesDaAgenda(empresa);
  const [titulo, setTitulo] = useState(item?.titulo ?? "");
  const [contato, setContato] = useState(item?.contato_id ?? "nenhum");
  const [vence, setVence] = useState(paraInputLocal(item?.inicio));
  const [responsavel, setResponsavel] = useState(item?.responsavel ?? email);
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const venceIso = deInputLocal(vence);
  const dono = veTodos ? responsavel : email;
  const erro = !titulo.trim() ? "Escreva o título." : !venceIso ? "Informe o prazo." : null;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (erro || !venceIso) {
      setTentou(true);
      return;
    }
    setEnviando(true);
    const dados = {
      titulo: titulo.trim(),
      vence_em: venceIso,
      contato_id: contato === "nenhum" ? null : contato,
      responsavel: dono,
    };
    const ok = item ? await acoes.salvarTarefa(dados, item.id) : await acoes.salvarTarefa(dados);
    setEnviando(false);
    if (ok) fechar();
  }

  async function alternarConcluido() {
    if (!item) return;
    setEnviando(true);
    const ok = await acoes.concluir(item);
    setEnviando(false);
    if (ok) fechar();
  }

  return (
    <form onSubmit={salvar} className="grid gap-4">
      <Campo rotulo="Título">
        <Input
          aria-label="Título"
          maxLength={200}
          disabled={!podeMudar}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
        />
      </Campo>
      {contatos !== null && (
        <Campo rotulo="Contato">
          <Escolha
            rotulo="Contato"
            disabled={!podeMudar}
            value={contato}
            onChange={setContato}
            opcoes={opcoesDeContato(contatos, item?.contato_id ?? null, item?.contato ?? null)}
          />
        </Campo>
      )}
      <Campo rotulo="Prazo">
        <Input
          type="datetime-local"
          aria-label="Prazo"
          disabled={!podeMudar}
          value={vence}
          onChange={(e) => setVence(e.target.value)}
        />
      </Campo>
      {veTodos && (
        <Campo rotulo="Responsável">
          <Escolha
            rotulo="Responsável"
            disabled={!podeMudar}
            value={responsavel}
            onChange={setResponsavel}
            opcoes={opcoesDeResponsavel(vendedores, responsavel, item?.responsavel)}
          />
        </Campo>
      )}
      {tentou && erro && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {erro}
        </p>
      )}
      {podeMudar && (
        <div className="flex flex-wrap justify-end gap-2">
          {item && (
            <Button
              type="button"
              variant="outline"
              disabled={enviando}
              onClick={() => void alternarConcluido()}
            >
              {item.concluido ? "Reabrir" : "Concluir"}
            </Button>
          )}
          <Button type="submit" disabled={enviando}>
            Salvar
          </Button>
        </div>
      )}
    </form>
  );
}

function FormContato({
  empresa,
  item,
  podeMudar = true,
  fechar,
}: {
  empresa: string;
  item: ItemDaAgenda;
  podeMudar?: boolean;
  fechar: () => void;
}) {
  const { pode } = useAcesso();
  const acoes = useAcoesDaAgenda(empresa);
  const [quando, setQuando] = useState(paraInputLocal(item.inicio));
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const podeAlterar = podeMudar && pode(empresa, "admin", "comercial", "suporte");

  const quandoIso = deInputLocal(quando);
  const erro = !quandoIso ? "Informe a data e a hora." : null;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!quandoIso) {
      setTentou(true);
      return;
    }
    setEnviando(true);
    const ok = await acoes.mudarContato(item, quandoIso);
    setEnviando(false);
    if (ok) fechar();
  }

  async function alternarConcluido() {
    setEnviando(true);
    const ok = await acoes.concluir(item);
    setEnviando(false);
    if (ok) fechar();
  }

  return (
    <form onSubmit={salvar} className="grid gap-4">
      <dl className="grid gap-2">
        <Dado rotulo="Oportunidade">{item.titulo}</Dado>
        {item.contato && item.contato.trim() !== item.titulo.trim() && (
          <Dado rotulo="Contato">{item.contato}</Dado>
        )}
      </dl>
      <Campo rotulo="Próximo contato">
        <Input
          type="datetime-local"
          aria-label="Próximo contato"
          disabled={!podeAlterar}
          value={quando}
          onChange={(e) => setQuando(e.target.value)}
        />
      </Campo>
      {podeAlterar && (
        <p className="text-xs text-muted-foreground">
          Concluir tira este retorno da agenda. A oportunidade continua no Pipeline.
        </p>
      )}
      {tentou && erro && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {erro}
        </p>
      )}
      {podeAlterar && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={enviando}
            onClick={() => void alternarConcluido()}
          >
            {item.concluido ? "Reabrir" : "Concluir"}
          </Button>
          <Button type="submit" disabled={enviando}>
            Salvar
          </Button>
        </div>
      )}
    </form>
  );
}
