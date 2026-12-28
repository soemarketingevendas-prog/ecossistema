import { MessageCircle } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { Falha, Vazio } from "@/components/base";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { enviarFormulario, TEXTO_MUDOU, useFormulario } from "@/modulos/crm/dados/captacao";
import { origemDe, type Formulario, type Pergunta } from "@/modulos/crm/regras/captacao";

/** A página que o cliente abre, sozinha ou dentro do site da empresa. Não cita a ROTA. */
export function PaginaDoFormulario({ codigo }: { codigo: string }) {
  const q = useFormulario(codigo);
  const caixa = useRef<HTMLDivElement>(null);
  const colado = window.parent !== window;

  useEffect(() => {
    if (q.data) document.title = `${q.data.oferta} — ${q.data.empresa}`;
  }, [q.data]);
  // O site onde o formulário foi colado precisa da altura para não criar uma segunda rolagem.
  useEffect(() => {
    const el = caixa.current;
    if (!colado || !el) return;
    document.body.style.background = "transparent";
    const olho = new ResizeObserver(() =>
      window.parent.postMessage({ formulario: codigo, altura: el.offsetHeight }, "*"),
    );
    olho.observe(el);
    return () => olho.disconnect();
  }, [codigo, colado]);

  return (
    <div className={colado ? "" : "min-h-screen bg-background px-4 py-8"}>
      <div ref={caixa} className="mx-auto max-w-md">
        {q.isPending ? (
          <p className="p-4 text-center text-sm text-muted-foreground">Carregando…</p>
        ) : q.isError ? (
          <Falha erro={{ message: "Não foi possível carregar. Atualize a página." }} />
        ) : q.data === null ? (
          <Vazio>Este formulário não está mais disponível.</Vazio>
        ) : (
          <CorpoDoFormulario
            form={q.data}
            enviar={(dados) =>
              enviarFormulario(codigo, {
                ...dados,
                origem: origemDe(window.location.href, document.referrer),
              })
            }
            atualizar={() => void q.refetch()}
          />
        )}
      </div>
    </div>
  );
}

type Envio = Omit<Parameters<typeof enviarFormulario>[1], "origem">;
const VAZIO = { nome: "", telefone: "", email: "", cidade: "", extra: "" };

/** Sem `enviar`, é a prévia: mostra tudo e não manda nada. */
export function CorpoDoFormulario({
  form,
  enviar,
  atualizar,
  botao = "Enviar",
  naPagina = false,
  semTitulo = false,
}: {
  form: Formulario;
  enviar?: (p: Envio) => ReturnType<typeof enviarFormulario>;
  atualizar?: () => void;
  botao?: string;
  /** Na landing page o título principal é o da página. */
  naPagina?: boolean;
  /** Quando o título da página já é a oferta, não repete. */
  semTitulo?: boolean;
}) {
  const Titulo = naPagina ? "h2" : "h1";
  const [f, setF] = useState(VAZIO);
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [aceite, setAceite] = useState(false);
  const [ofertas, setOfertas] = useState(false);
  const [situacao, setSituacao] = useState<"escrevendo" | "enviando" | "enviado">("escrevendo");
  const [erro, setErro] = useState("");

  async function mandar(e: FormEvent) {
    e.preventDefault();
    if (!enviar) return;
    setSituacao("enviando");
    setErro("");
    const falha = await enviar({ ...f, respostas, aceite, ofertas, versao: form.versao });
    setSituacao(falha ? "escrevendo" : "enviado");
    if (!falha) return;
    setErro(falha.mensagem);
    if (falha.codigo === TEXTO_MUDOU) {
      setAceite(false);
      setOfertas(false);
      atualizar?.();
    }
  }
  const mudar = (campo: string, v: string) =>
    campo in VAZIO ? setF({ ...f, [campo]: v }) : setRespostas({ ...respostas, [campo]: v });

  return (
    <section
      aria-label={form.oferta}
      data-marca={form.marca}
      style={form.cor ? { borderTopColor: form.cor } : undefined}
      className="grid gap-4 rounded-xl border border-t-4 border-t-primary bg-card p-5 text-foreground"
    >
      {form.cliente ? (
        <p className="text-lg font-semibold break-words">{form.empresa}</p>
      ) : (
        <Logo
          id={form.marca}
          nome={form.empresa}
          imagem={form.logo ?? undefined}
          tamanho="grande"
        />
      )}
      {situacao === "enviado" ? (
        <div role="status" className="grid gap-4">
          <p className="break-words whitespace-pre-wrap">{form.agradecimento}</p>
          {/* Na landing page o botão de WhatsApp é o da página, que leva o código. */}
          {form.whatsapp && !naPagina && (
            <Button asChild>
              <a href={`https://wa.me/${form.whatsapp}`} target="_blank" rel="noreferrer">
                <MessageCircle className="size-4" /> Falar no WhatsApp
              </a>
            </Button>
          )}
        </div>
      ) : (
        <form onSubmit={mandar} className="grid gap-4">
          {!semTitulo && (
            <Titulo className="text-xl font-semibold break-words">{form.oferta}</Titulo>
          )}
          <Linha nome="Nome" obrigatoria>
            <Input
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              value={f.nome}
              onChange={(e) => mudar("nome", e.target.value)}
            />
          </Linha>
          <Linha nome="WhatsApp com DDD" obrigatoria>
            <Input
              required
              type="tel"
              maxLength={30}
              autoComplete="tel"
              placeholder="(00) 90000-0000"
              value={f.telefone}
              onChange={(e) => mudar("telefone", e.target.value)}
            />
          </Linha>
          {form.perguntas.map((p) => (
            <Linha key={p.campo} nome={p.nome} obrigatoria={p.obrigatoria}>
              <Resposta
                pergunta={p}
                valor={
                  p.campo === "email" || p.campo === "cidade"
                    ? f[p.campo]
                    : (respostas[p.campo] ?? "")
                }
                mudar={(v) => mudar(p.campo, v)}
              />
            </Linha>
          ))}
          {/* Armadilha: gente não vê este campo, robô preenche. */}
          <div aria-hidden className="absolute -left-[9999px]">
            <input
              tabIndex={-1}
              autoComplete="off"
              name="extra"
              value={f.extra}
              onChange={(e) => mudar("extra", e.target.value)}
            />
          </div>
          <div className="grid gap-3 text-sm">
            <Marcar marcada={aceite} mudar={setAceite} obrigatoria>
              {form.texto}{" "}
              <a href={form.politica} target="_blank" rel="noreferrer" className="underline">
                Política de privacidade
              </a>
            </Marcar>
            <Marcar marcada={ofertas} mudar={setOfertas}>
              {form.ofertas}
            </Marcar>
          </div>
          {erro && (
            <p role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          )}
          <Button type="submit" disabled={!enviar || situacao === "enviando"}>
            {situacao === "enviando" ? "Enviando…" : botao}
          </Button>
        </form>
      )}
    </section>
  );
}

function Linha({
  nome,
  obrigatoria = false,
  children,
}: {
  nome: string;
  obrigatoria?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      <span>
        {nome}
        {!obrigatoria && <span className="font-normal text-muted-foreground"> (opcional)</span>}
      </span>
      {children}
    </label>
  );
}

function Marcar({
  marcada,
  mudar,
  obrigatoria = false,
  children,
}: {
  marcada: boolean;
  mudar: (v: boolean) => void;
  obrigatoria?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex items-start gap-2">
      <input
        type="checkbox"
        required={obrigatoria}
        checked={marcada}
        onChange={(e) => mudar(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-primary"
      />
      <span className="min-w-0 break-words">{children}</span>
    </label>
  );
}

function Resposta({
  pergunta: p,
  valor,
  mudar,
}: {
  pergunta: Pergunta;
  valor: string;
  mudar: (v: string) => void;
}) {
  if (p.tipo === "lista" || p.tipo === "sim_nao") {
    const opcoes =
      p.tipo === "lista"
        ? (p.opcoes ?? []).map((o) => [o, o])
        : [
            ["sim", "Sim"],
            ["nao", "Não"],
          ];
    // Lista do próprio aparelho: a do sistema seria cortada pela moldura do site onde foi colado.
    return (
      <select
        required={p.obrigatoria}
        value={valor}
        onChange={(e) => mudar(e.target.value)}
        className="h-9 w-full rounded-md border border-input bg-card px-3 text-base font-normal focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden md:text-sm"
      >
        <option value="">Escolha</option>
        {opcoes.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    );
  }
  return (
    <Input
      required={p.obrigatoria}
      type={p.tipo === "data" ? "date" : p.tipo === "email" ? "email" : "text"}
      maxLength={p.campo === "cidade" ? 80 : p.tipo === "email" ? 160 : 500}
      {...(p.tipo === "numero" && {
        inputMode: "decimal" as const,
        pattern: "-?[0-9.]{1,20}(,[0-9]{1,6})?",
        title: "Só números. Ex.: 1.500,50",
      })}
      {...(p.tipo === "data" && { min: "1900-01-01", max: "2999-12-31" })}
      value={valor}
      onChange={(e) => mudar(e.target.value)}
    />
  );
}
