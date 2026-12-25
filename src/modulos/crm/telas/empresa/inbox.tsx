import {
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  Mic,
  PanelRight,
  Phone,
  Send,
  Smile,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Carregando, Falha, Vazio } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAcesso } from "@/lib/acesso";
import { dataSP, fmtData, fmtHora } from "@/lib/formato";
import {
  banco,
  useConversasDa,
  useFunisDa,
  useGravar,
  useMensagens,
  useNegociosDa,
  type Conversa,
  type Mensagem,
} from "@/modulos/crm/dados/empresa";

import { useLigar } from "./chamada";
import { Foto } from "./comum";
import { NovaOportunidade } from "./nova-oportunidade";
import { Oportunidade } from "./oportunidade";
import { combina } from "./quadro";

const FILTROS = [
  { v: "todas", l: "Todas" },
  { v: "nao_lidas", l: "Não lidas" },
  { v: "minhas", l: "Minhas" },
];
const EMOJIS = ["😊", "😀", "😉", "😍", "👍", "👏", "🙏", "🎉", "🚀", "✅", "📅", "📞"];

export function Inbox({
  empresa,
  aberta,
  abrir,
}: {
  empresa: string;
  aberta: string | undefined;
  abrir: (id: string | undefined) => void;
}) {
  const { email } = useAcesso();
  const q = useConversasDa(empresa);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [lateral, setLateral] = useState(false);
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  const conversa = q.data.find((c) => c.id === aberta);
  const lista = q.data.filter(
    (c) =>
      combina(busca, c.contato.nome, c.contato.telefone) &&
      (filtro === "todas" || (filtro === "nao_lidas" ? c.nao_lidas > 0 : c.atendente === email)),
  );
  return (
    <div className="flex h-[calc(100dvh-8.5rem)] min-h-96 overflow-hidden rounded-lg border bg-card md:h-[calc(100dvh-7rem)]">
      <section
        aria-label="Conversas"
        className={`w-full shrink-0 flex-col border-r lg:flex lg:w-72 ${conversa ? "hidden" : "flex"}`}
      >
        <div className="grid gap-2 border-b p-3">
          <h1 className="text-lg font-semibold">Inbox</h1>
          <Input
            type="search"
            aria-label="Pesquisar conversa"
            placeholder="Pesquisar conversa"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <div className="flex gap-1.5">
            {FILTROS.map((f) => (
              <button
                key={f.v}
                type="button"
                aria-pressed={filtro === f.v}
                onClick={() => setFiltro(f.v)}
                className={`min-h-8 rounded-md border px-2.5 text-xs font-medium ${filtro === f.v ? "border-primary bg-primary text-primary-foreground" : "hover:border-ring"}`}
              >
                {f.l}
              </button>
            ))}
          </div>
        </div>
        <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
          {lista.map((c) => (
            <Item key={c.id} conversa={c} aberta={c.id === aberta} abrir={() => abrir(c.id)} />
          ))}
          {lista.length === 0 && (
            <li className="p-4 text-sm text-muted-foreground">Nenhuma conversa aqui.</li>
          )}
        </ul>
      </section>
      {conversa ? (
        <>
          <Papo
            key={conversa.id}
            empresa={empresa}
            conversa={conversa}
            escondido={lateral}
            voltar={() => abrir(undefined)}
            mostrarLateral={() => setLateral(!lateral)}
          />
          <aside
            aria-label="Oportunidade"
            className={`w-full shrink-0 overflow-y-auto border-l p-4 xl:block xl:w-72 ${lateral ? "block lg:w-72" : "hidden"}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Oportunidade</h2>
              <Button
                variant="outline"
                size="sm"
                className="xl:hidden"
                onClick={() => setLateral(false)}
              >
                Fechar
              </Button>
            </div>
            <AoLado empresa={empresa} conversa={conversa} />
          </aside>
        </>
      ) : (
        <div className="hidden flex-1 place-items-center bg-muted/50 text-sm text-muted-foreground lg:grid">
          Escolha uma conversa.
        </div>
      )}
    </div>
  );
}

const quando = (iso: string) => {
  const d = new Date(iso);
  return dataSP(d) === dataSP(new Date()) ? fmtHora(d) : fmtData(iso).slice(0, 5);
};
const resumo = (m: Mensagem) => m.texto ?? (m.tipo === "audio" ? "Áudio" : "Arquivo");

function Item({
  conversa: c,
  aberta,
  abrir,
}: {
  conversa: Conversa;
  aberta: boolean;
  abrir: () => void;
}) {
  const ultima = c.mensagens[0];
  return (
    <li>
      <button
        type="button"
        aria-current={aberta || undefined}
        onClick={abrir}
        className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-accent ${aberta ? "bg-accent" : ""}`}
      >
        <Foto nome={c.contato.nome} />
        <span className="min-w-0 flex-1">
          <span className="flex justify-between gap-2">
            <span className="truncate font-medium">{c.contato.nome}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {c.ultima_mensagem_em && quando(c.ultima_mensagem_em)}
            </span>
          </span>
          <span className="flex items-center gap-1">
            {ultima?.direcao === "saida" && <Recibo situacao={ultima.situacao} />}
            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
              {ultima ? resumo(ultima) : "Sem mensagens"}
            </span>
            {c.nao_lidas > 0 && (
              <span
                className="grid h-5 min-w-5 place-items-center rounded-full bg-green-700 px-1 text-xs font-semibold text-white"
                aria-label={`${c.nao_lidas} não lidas`}
              >
                {c.nao_lidas}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

function Recibo({ situacao }: { situacao: string }) {
  const p = { className: "size-3.5 shrink-0", role: "img" } as const;
  if (situacao === "lida")
    return <CheckCheck {...p} className="size-3.5 shrink-0 text-blue-600" aria-label="Lida" />;
  if (situacao === "entregue") return <CheckCheck {...p} aria-label="Entregue" />;
  if (situacao === "enviada") return <Check {...p} aria-label="Enviada" />;
  if (situacao === "falhou")
    return (
      <TriangleAlert
        {...p}
        className="size-3.5 shrink-0 text-destructive"
        aria-label="Não foi enviada"
      />
    );
  return <Clock {...p} aria-label="Enviando" />;
}

function Papo({
  empresa,
  conversa: c,
  escondido,
  voltar,
  mostrarLateral,
}: {
  empresa: string;
  conversa: Conversa;
  escondido: boolean;
  voltar: () => void;
  mostrarLateral: () => void;
}) {
  const { email } = useAcesso();
  const q = useMensagens(empresa, c.id);
  const gravar = useGravar(empresa);
  const ligar = useLigar();
  const [texto, setTexto] = useState("");
  const [encerrar, setEncerrar] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const minha = c.atendente === email && c.situacao !== "encerrada";
  const total = q.data?.length ?? 0;
  const ultima = q.data?.at(-1)?.id;

  useEffect(() => {
    caixa.current?.scrollTo({ top: caixa.current.scrollHeight });
  }, [ultima]);
  // Quem já atende e está com a conversa aberta leu o que chegou.
  useEffect(() => {
    if (minha && c.nao_lidas > 0)
      void gravar(() => banco.rpc("assumir_conversa", { p_conversa: c.id }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minha, c.id, c.nao_lidas]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const conteudo = texto.trim();
    if (!conteudo) return;
    setTexto("");
    const ok = await gravar(() =>
      banco
        .from("mensagens")
        .insert({
          conversa_id: c.id,
          direcao: "saida",
          tipo: "texto",
          texto: conteudo,
          situacao: "na_fila",
          autor: email,
        })
        .select("id"),
    );
    // O texto volta para o campo se o envio falhar.
    if (!ok) setTexto(conteudo);
  }

  return (
    <section
      aria-label={`Conversa com ${c.contato.nome}`}
      className={`min-w-0 flex-1 flex-col ${escondido ? "hidden lg:flex" : "flex"}`}
    >
      <header className="flex items-center gap-2 border-b px-3 py-2">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label="Voltar para as conversas"
          onClick={voltar}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <Foto nome={c.contato.nome} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">{c.contato.nome}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {c.canal.nome} {c.canal.situacao === "ligado" ? "conectado" : "desconectado"}
          </p>
        </div>
        {minha && (
          <Button
            variant="ghost"
            size="sm"
            className="hidden sm:inline-flex"
            onClick={() => setEncerrar(true)}
          >
            Encerrar
          </Button>
        )}
        <Button
          variant="outline"
          size="icon"
          aria-label={`Ligar para ${c.contato.nome}`}
          onClick={() => void ligar(c.contato_id)}
        >
          <Phone className="size-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="xl:hidden"
          aria-label="Ver oportunidade"
          onClick={mostrarLateral}
        >
          <PanelRight className="size-4" />
        </Button>
      </header>
      <div
        ref={caixa}
        role="log"
        aria-label="Mensagens"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto bg-(--conversa-fundo) p-4 text-(--conversa-texto)"
      >
        {q.isPending ? (
          <Carregando />
        ) : q.isError ? (
          <Falha erro={q.error} />
        ) : total === 0 ? (
          <Vazio>Nenhuma mensagem ainda.</Vazio>
        ) : (
          <div className="grid gap-1.5">
            {q.data.map((m, i) => {
              const dia = dataSP(new Date(m.criado_em));
              const anterior = q.data[i - 1];
              const novoDia = !anterior || dataSP(new Date(anterior.criado_em)) !== dia;
              return (
                <div key={m.id} className="grid">
                  {novoDia && (
                    <p className="my-2 justify-self-center rounded-md bg-white px-2 py-1 text-xs">
                      {fmtData(dia)}
                    </p>
                  )}
                  <Balao mensagem={m} />
                </div>
              );
            })}
          </div>
        )}
      </div>
      {minha ? (
        <form onSubmit={enviar} className="flex items-center gap-2 border-t p-3">
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="Emojis">
                <Smile className="size-5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="grid w-56 grid-cols-6 gap-1 p-2">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  className="grid size-8 place-items-center rounded text-lg hover:bg-accent"
                  onClick={() => {
                    setTexto((t) => t + e);
                    campo.current?.focus();
                  }}
                >
                  {e}
                </button>
              ))}
            </PopoverContent>
          </Popover>
          <Input
            ref={campo}
            aria-label="Mensagem"
            placeholder="Digite uma mensagem"
            autoComplete="off"
            maxLength={4000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <Button type="submit" size="icon" aria-label="Enviar" disabled={!texto.trim()}>
            <Send className="size-4" />
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3 text-sm">
          <span>
            {c.situacao === "encerrada"
              ? "Conversa encerrada."
              : c.atendente
                ? `Quem atende é ${c.atendente}.`
                : "Ninguém atende esta conversa ainda."}
          </span>
          {!c.atendente && c.situacao !== "encerrada" && (
            <Button
              onClick={() =>
                void gravar(
                  () => banco.rpc("assumir_conversa", { p_conversa: c.id }),
                  "A conversa é sua.",
                )
              }
            >
              Assumir conversa
            </Button>
          )}
        </div>
      )}
      {encerrar && (
        <Confirmar
          titulo={`Encerrar a conversa com ${c.contato.nome}`}
          descricao="O histórico continua salvo. Se o cliente escrever de novo, abre outra conversa."
          botao="Encerrar"
          fechar={() => setEncerrar(false)}
          aoConfirmar={() =>
            gravar(
              () => banco.rpc("encerrar_conversa", { p_conversa: c.id }),
              "Conversa encerrada.",
            )
          }
        />
      )}
    </section>
  );
}

function Balao({ mensagem: m }: { mensagem: Mensagem }) {
  const saida = m.direcao === "saida";
  return (
    <div
      className={`max-w-[85%] rounded-lg px-3 py-1.5 text-sm shadow-sm sm:max-w-[70%] ${saida ? "justify-self-end bg-(--conversa-enviada)" : "justify-self-start bg-white"}`}
    >
      {m.texto ? (
        <p className="break-words whitespace-pre-wrap">{m.texto}</p>
      ) : (
        <p className="flex items-center gap-1.5">
          <Mic className="size-4" /> {resumo(m)}
        </p>
      )}
      <p className="flex items-center justify-end gap-1 text-[0.6875rem] text-(--conversa-hora) tabular-nums">
        {fmtHora(new Date(m.criado_em))}
        {saida && <Recibo situacao={m.situacao} />}
      </p>
    </div>
  );
}

function AoLado({ empresa, conversa }: { empresa: string; conversa: Conversa }) {
  const negocios = useNegociosDa(empresa);
  const funis = useFunisDa(empresa);
  const [nova, setNova] = useState(false);
  if (negocios.isPending) return <Carregando />;
  if (negocios.isError) return <Falha erro={negocios.error} />;
  const deles = negocios.data.filter((n) => n.contato_id === conversa.contato_id);
  const negocio = deles.find((n) => n.situacao === "aberto") ?? deles[0];
  if (negocio) return <Oportunidade key={negocio.id} empresa={empresa} negocio={negocio} />;
  const funil = funis.data?.[0];
  return (
    <div className="grid gap-3 text-sm">
      <p className="text-muted-foreground">Este contato ainda não tem oportunidade.</p>
      {funil && <Button onClick={() => setNova(true)}>Criar oportunidade</Button>}
      {nova && funil && (
        <NovaOportunidade
          empresa={empresa}
          funil={funil}
          contato={conversa.contato}
          fechar={() => setNova(false)}
        />
      )}
    </div>
  );
}
