import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Dado, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fmtData } from "@/lib/formato";
import { useGravarCrm } from "@/modulos/base/dados/crms";
import {
  enviarFormularioDeImplantacao,
  useFormularioDeImplantacao,
} from "@/modulos/base/dados/implantacao";
import {
  ANUNCIOS,
  fmtCnpj,
  linkDaImplantacao,
  marcarAnuncio,
  type FormularioDaFicha,
  type Implantacao,
  type PessoaDaEquipe,
  type RespostasDeImplantacao,
} from "@/modulos/base/regras/implantacao";

const MAX_EQUIPE = 30;
const TEXTOS = {
  razao: "",
  cnpj: "",
  cidade: "",
  uf: "",
  admin_nome: "",
  admin_whatsapp: "",
  admin_email: "",
  whatsapp_crm: "",
  horario: "",
  caminho: "",
  treinamento: "",
  extra: "",
};
type Pessoa = { nome: string; email: string; funcao: string };

function Linha({
  nome,
  opcional = false,
  children,
}: {
  nome: string;
  opcional?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      <span>
        {nome}
        {opcional && <span className="font-normal text-muted-foreground"> (opcional)</span>}
      </span>
      {children}
    </label>
  );
}
function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 text-base font-semibold">{titulo}</legend>
      {children}
    </fieldset>
  );
}

/**
 * As perguntas da implantação. O cliente responde pelo link, com o aceite; a equipe, pela ficha, sem ele.
 * `enviar` devolve null quando deu certo, ou a explicação da recusa.
 */
export function PerguntasDeImplantacao({
  inicial,
  aceite,
  botao,
  enviar,
}: {
  inicial?: RespostasDeImplantacao | null;
  aceite?: { texto: string; politica: string | null };
  botao: string;
  enviar: (p: object) => Promise<string | null>;
}) {
  const [f, setF] = useState(() => ({
    ...TEXTOS,
    ...(inicial && {
      razao: inicial.razao,
      cnpj: fmtCnpj(inicial.cnpj),
      cidade: inicial.cidade,
      uf: inicial.uf,
      admin_nome: inicial.admin_nome,
      admin_whatsapp: inicial.admin_whatsapp,
      admin_email: inicial.admin_email,
      whatsapp_crm: inicial.whatsapp_crm,
      horario: inicial.horario,
      caminho: inicial.caminho ?? "",
      treinamento: inicial.treinamento ?? "",
    }),
  }));
  const [equipe, setEquipe] = useState<Pessoa[]>(() =>
    (inicial?.equipe ?? []).map((p) => ({ ...p, funcao: p.funcao ?? "" })),
  );
  const [contatos, setContatos] = useState(
    inicial ? (inicial.contatos_antigos ? "sim" : "nao") : "",
  );
  const [anuncia, setAnuncia] = useState<string[]>(inicial?.anuncia ?? []);
  const [aceito, setAceito] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const campo = (c: keyof typeof TEXTOS) => ({
    value: f[c],
    onChange: (e: { target: { value: string } }) => setF({ ...f, [c]: e.target.value }),
  });
  const pessoa = (k: number, c: keyof Pessoa, rotulo: string) => ({
    "aria-label": `${rotulo} da pessoa ${k + 1}`,
    placeholder: rotulo,
    value: equipe[k]?.[c] ?? "",
    onChange: (e: { target: { value: string } }) =>
      setEquipe(equipe.map((p, j) => (j === k ? { ...p, [c]: e.target.value } : p))),
  });

  async function mandar(e: FormEvent) {
    e.preventDefault();
    if (anuncia.length === 0) return setErro("Diga onde a empresa anuncia hoje.");
    setEnviando(true);
    setErro("");
    const falha = await enviar({
      ...f,
      equipe,
      contatos_antigos: contatos === "sim",
      anuncia,
      ...(aceite && { aceite: aceito }),
    });
    setEnviando(false);
    if (falha) setErro(falha);
  }

  return (
    <form onSubmit={mandar} className="grid gap-6">
      <Bloco titulo="Empresa">
        <Linha nome="Razão social">
          <Input required minLength={2} maxLength={160} {...campo("razao")} />
        </Linha>
        <Linha nome="CNPJ">
          <Input required maxLength={20} placeholder="00.000.000/0000-00" {...campo("cnpj")} />
        </Linha>
        <div className="grid grid-cols-[1fr_5rem] gap-3">
          <Linha nome="Cidade">
            <Input required minLength={2} maxLength={80} {...campo("cidade")} />
          </Linha>
          <Linha nome="Estado">
            <Input
              required
              minLength={2}
              maxLength={2}
              placeholder="UF"
              className="uppercase"
              {...campo("uf")}
            />
          </Linha>
        </div>
      </Bloco>
      <Bloco titulo="Quem vai administrar o CRM">
        <Linha nome="Nome">
          <Input
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            {...campo("admin_nome")}
          />
        </Linha>
        <Linha nome="WhatsApp com DDD">
          <Input
            required
            type="tel"
            maxLength={30}
            autoComplete="tel"
            placeholder="(00) 90000-0000"
            {...campo("admin_whatsapp")}
          />
        </Linha>
        <Linha nome="E-mail">
          <Input
            required
            type="email"
            maxLength={160}
            autoComplete="email"
            {...campo("admin_email")}
          />
        </Linha>
      </Bloco>
      <Bloco titulo="Equipe que vai usar (opcional)">
        {equipe.map((_, k) => (
          <div key={k} className="grid gap-2 rounded-lg border p-3">
            <Input required minLength={2} maxLength={120} {...pessoa(k, "nome", "Nome")} />
            <Input required type="email" maxLength={160} {...pessoa(k, "email", "E-mail")} />
            <Input maxLength={60} {...pessoa(k, "funcao", "Função")} />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="justify-self-start"
              aria-label={`Tirar a pessoa ${k + 1}`}
              onClick={() => setEquipe(equipe.filter((__, j) => j !== k))}
            >
              Tirar
            </Button>
          </div>
        ))}
        {equipe.length < MAX_EQUIPE && (
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            onClick={() => setEquipe([...equipe, { nome: "", email: "", funcao: "" }])}
          >
            Adicionar pessoa
          </Button>
        )}
      </Bloco>
      <Bloco titulo="Atendimento">
        <Linha nome="Número de WhatsApp que será conectado, com DDD">
          <Input
            required
            type="tel"
            maxLength={30}
            placeholder="(00) 90000-0000"
            {...campo("whatsapp_crm")}
          />
        </Linha>
        <Linha nome="Dias e horário de atendimento">
          <Input
            required
            minLength={3}
            maxLength={200}
            placeholder="Segunda a sexta, das 8h às 18h"
            {...campo("horario")}
          />
        </Linha>
      </Bloco>
      <Bloco titulo="Operação">
        <Linha nome="Como é o caminho do seu cliente, do primeiro contato à venda" opcional>
          <Textarea maxLength={1000} rows={3} {...campo("caminho")} />
        </Linha>
        <Linha nome="Tem lista de contatos antigos para trazer?">
          {/* Lista do próprio aparelho: abre bem no celular. */}
          <select
            required
            value={contatos}
            onChange={(e) => setContatos(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-card px-3 text-base font-normal focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden md:text-sm"
          >
            <option value="">Escolha</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </select>
        </Linha>
        <div role="group" aria-label="Onde anuncia hoje" className="grid gap-2 text-sm">
          <span className="font-medium">Onde anuncia hoje</span>
          {Object.entries(ANUNCIOS).map(([v, l]) => (
            <label key={v} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={anuncia.includes(v)}
                onChange={(e) => setAnuncia(marcarAnuncio(anuncia, v, e.target.checked))}
                className="size-4 shrink-0 accent-primary"
              />
              {l}
            </label>
          ))}
        </div>
      </Bloco>
      <Bloco titulo="Treinamento">
        <Linha nome="Melhor dia e horário para o treinamento da equipe" opcional>
          <Input maxLength={200} {...campo("treinamento")} />
        </Linha>
      </Bloco>
      {/* Armadilha: gente não vê este campo, robô preenche. */}
      <div aria-hidden className="absolute -left-[9999px]">
        <input tabIndex={-1} autoComplete="off" name="extra" {...campo("extra")} />
      </div>
      {aceite && (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            required
            checked={aceito}
            onChange={(e) => setAceito(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span className="min-w-0 break-words">
            {aceite.texto}{" "}
            {aceite.politica && (
              <a href={aceite.politica} target="_blank" rel="noreferrer" className="underline">
                Política de privacidade
              </a>
            )}
          </span>
        </label>
      )}
      {erro && (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
      <Button type="submit" disabled={enviando}>
        {enviando ? "Enviando…" : botao}
      </Button>
    </form>
  );
}

/** A página que o cliente abre pelo link, sem login. */
export function PaginaDaImplantacao({ codigo }: { codigo: string }) {
  const q = useFormularioDeImplantacao(codigo);
  const [enviado, setEnviado] = useState(false);
  useEffect(() => {
    if (q.data) document.title = `Implantação do CRM — ${q.data.empresa}`;
  }, [q.data]);
  const form = q.data;
  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md">
        {q.isPending ? (
          <p className="p-4 text-center text-sm text-muted-foreground">Carregando…</p>
        ) : q.isError ? (
          <Falha erro={{ message: "Não foi possível carregar. Atualize a página." }} />
        ) : !form ? (
          <Vazio>Este link não vale mais. Peça um novo a quem cuida da sua implantação.</Vazio>
        ) : (
          <section
            aria-label="Implantação do CRM"
            data-marca={form.marca ?? undefined}
            style={form.cor ? { borderTopColor: form.cor } : undefined}
            className="grid gap-5 rounded-xl border border-t-4 border-t-primary bg-card p-5 text-foreground"
          >
            {form.marca && (
              <Logo
                id={form.marca}
                nome={form.gestora ?? ""}
                imagem={form.logo ?? undefined}
                tamanho="grande"
              />
            )}
            <div className="grid gap-1">
              <h1 className="text-xl font-semibold break-words">Implantação do CRM</h1>
              <p className="text-sm break-words text-muted-foreground">{form.empresa}</p>
            </div>
            {enviado || form.situacao === "recebido" ? (
              <p role="status">
                Recebemos seus dados. Quem cuida da sua implantação vai conferir e seguir com as
                próximas etapas.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  São os dados que só você tem. Leva uns cinco minutos, e o resto a nossa equipe
                  configura.
                </p>
                <PerguntasDeImplantacao
                  aceite={{ texto: form.texto, politica: form.politica }}
                  botao="Enviar"
                  enviar={async (p) => {
                    const falha = await enviarFormularioDeImplantacao(codigo, p);
                    if (!falha) setEnviado(true);
                    return falha;
                  }}
                />
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

/** As respostas recebidas, só para leitura. */
export function RespostasDeImplantacaoLidas({ r }: { r: RespostasDeImplantacao }) {
  const pessoa = (p: PessoaDaEquipe) => [p.nome, p.email, p.funcao].filter(Boolean).join(", ");
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <Dado rotulo="Razão social">{r.razao}</Dado>
      <Dado rotulo="CNPJ">{fmtCnpj(r.cnpj)}</Dado>
      <Dado rotulo="Cidade">
        {r.cidade}, {r.uf}
      </Dado>
      <Dado rotulo="Quem vai administrar o CRM">
        {r.admin_nome}, {r.admin_email}, {r.admin_whatsapp}
      </Dado>
      <Dado rotulo="WhatsApp que será conectado">{r.whatsapp_crm}</Dado>
      <Dado rotulo="Atendimento">{r.horario}</Dado>
      <Dado rotulo="Contatos antigos para trazer">{r.contatos_antigos ? "Sim" : "Não"}</Dado>
      <Dado rotulo="Onde anuncia">{r.anuncia.map((a) => ANUNCIOS[a] ?? a).join(", ")}</Dado>
      {r.treinamento && <Dado rotulo="Treinamento">{r.treinamento}</Dado>}
      {r.caminho && <Dado rotulo="Caminho do cliente">{r.caminho}</Dado>}
      <Dado rotulo="Equipe">
        {r.equipe.length === 0 ? (
          "Não informada"
        ) : (
          <ul className="grid gap-1">
            {r.equipe.map((p) => (
              <li key={p.email} className="break-words">
                {pessoa(p)}
              </li>
            ))}
          </ul>
        )}
      </Dado>
    </dl>
  );
}

/** O que a direção do cliente vê do que enviou. */
export function RespostasDoCliente({ f }: { f: FormularioDaFicha | null | undefined }) {
  if (!f?.respostas) return null;
  return (
    <section aria-label="Dados enviados" className="grid gap-2 rounded-lg border bg-card p-3">
      <h4 className="text-sm font-semibold">Dados enviados em {fmtData(f.enviado_em)}</h4>
      <RespostasDeImplantacaoLidas r={f.respostas} />
    </section>
  );
}

/** Na etapa 1 da ficha: gerar e copiar o link, preencher pela equipe e ler as respostas. */
export function FormularioNaFicha({ i }: { i: Implantacao }) {
  const gravar = useGravarCrm();
  const [janela, setJanela] = useState<"preencher" | "respostas" | null>(null);
  const f = i.formulario;
  const link = f?.codigo ? linkDaImplantacao(window.location.origin, f.codigo) : null;
  async function copiar() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado.");
    } catch {
      toast.error(`Não foi possível copiar. Copie daqui: ${link}`);
    }
  }
  return (
    <div className="grid gap-2">
      {f?.respostas && (
        <p className="text-sm break-words">
          Dados recebidos em {fmtData(f.enviado_em)},{" "}
          {f.preenchido_por ? `preenchidos por ${f.preenchido_por}` : "pelo formulário do cliente"}.
        </p>
      )}
      {link && (
        <div className="grid gap-1">
          <Input readOnly aria-label="Link do formulário" value={link} />
          <span className="text-sm text-muted-foreground">
            Vale até {fmtData(f?.vence_em)}, para um envio.
          </span>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {link && (
          <Button size="sm" onClick={() => void copiar()}>
            Copiar link
          </Button>
        )}
        {!i.concluida_em && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void gravar(
                "gerar_link_implantacao",
                { p_empresa: i.empresa },
                link ? "Link trocado. O anterior não vale mais." : "Link gerado.",
              )
            }
          >
            {link
              ? "Trocar o link"
              : f?.respostas
                ? "Reabrir com um link novo"
                : "Gerar link do formulário"}
          </Button>
        )}
        {f?.respostas && (
          <Button size="sm" variant="outline" onClick={() => setJanela("respostas")}>
            Ver respostas
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setJanela("preencher")}>
          {f?.respostas ? "Corrigir respostas" : "Preencher pela equipe"}
        </Button>
      </div>
      {janela === "respostas" && f?.respostas && (
        <Janela larga titulo="Dados do cliente" descricao={i.nome} fechar={() => setJanela(null)}>
          <RespostasDeImplantacaoLidas r={f.respostas} />
        </Janela>
      )}
      {janela === "preencher" && (
        <Janela
          titulo="Dados do cliente"
          descricao="Para quando o cliente passa os dados por ligação ou mensagem. A etapa 1 fica marcada."
          fechar={() => setJanela(null)}
        >
          <PerguntasDeImplantacao
            inicial={f?.respostas ?? null}
            botao="Guardar respostas"
            enviar={async (p) => {
              const ok = await gravar(
                "salvar_respostas_implantacao",
                { p_empresa: i.empresa, p },
                "Respostas guardadas.",
              );
              if (ok) setJanela(null);
              return ok ? null : "Confira as respostas e tente de novo.";
            }}
          />
        </Janela>
      )}
    </div>
  );
}
