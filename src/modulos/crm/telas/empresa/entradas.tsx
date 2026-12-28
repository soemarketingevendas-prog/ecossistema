import { Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Campo, Escolha } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { fmtDataHora } from "@/lib/formato";
import {
  SERVICO_DE_LEADS,
  servicoDeLeads,
  useAppDaMeta,
  type PaginaDaMeta,
} from "@/modulos/crm/dados/captacao";
import { banco, useGravar } from "@/modulos/crm/dados/empresa";
import {
  enderecoDaEntrada,
  loginDaMeta,
  type Campanha,
  type Entrada,
} from "@/modulos/crm/regras/captacao";

const PLATAFORMA = { google: "Google", meta: "Meta", outra: "Outra plataforma" };
const VOLTA_DA_META = "rota-meta-volta";

function ParaCopiar({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <Campo rotulo={rotulo}>
      <div className="flex gap-2">
        <Input readOnly aria-label={rotulo} className="font-mono text-xs" value={valor} />
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            void navigator.clipboard.writeText(valor).then(
              () => toast.success(`${rotulo}: copiado.`),
              () => toast.error("Não foi possível copiar. Selecione o texto e copie."),
            )
          }
        >
          Copiar
        </Button>
      </div>
    </Campo>
  );
}

function situacao(e: Entrada) {
  if (e.ultimo_em)
    return `${e.recebidos} ${e.recebidos === 1 ? "lead recebido" : "leads recebidos"}. Último em ${fmtDataHora(e.ultimo_em)}.`;
  if (e.teste_em) return `Teste recebido em ${fmtDataHora(e.teste_em)}. Nenhum lead ainda.`;
  return "Aguardando o primeiro teste.";
}

/** As plataformas de anúncio ligadas à campanha. */
export function Entradas({
  empresa,
  campanha: c,
  podeMexer,
  fechar,
}: {
  empresa: string;
  campanha: Campanha;
  podeMexer: boolean;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const [nova, setNova] = useState<"outra" | "meta" | null>(null);
  const [nome, setNome] = useState("");
  const [apagar, setApagar] = useState<Entrada | null>(null);
  const criar = (plataforma: "google" | "outra", comNome?: string) =>
    gravar(
      () =>
        banco.rpc("salvar_entrada", {
          p_campanha: c.id,
          p_plataforma: plataforma,
          p_nome: comNome ?? null,
        }),
      "Entrada criada. Cole o endereço na plataforma e envie um teste.",
    );
  async function criarOutra(e: FormEvent) {
    e.preventDefault();
    if (await criar("outra", nome)) {
      setNova(null);
      setNome("");
    }
  }

  return (
    <Janela
      larga
      titulo="De onde chegam os leads"
      descricao={`Campanha ${c.nome}. O lead entra no funil na hora em que a plataforma avisa.`}
      fechar={fechar}
    >
      <ul className="divide-y rounded-lg border text-sm">
        <li className="px-4 py-3">
          <p className="font-medium">Formulário do site</p>
          <p className="text-xs text-muted-foreground">
            Use os botões Copiar link e Pôr no site, na lista de campanhas.
          </p>
        </li>
        {c.entradas.map((e) => (
          <li key={e.id} className="grid gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium break-words">{e.nome}</p>
                <p className="text-xs text-muted-foreground">
                  {PLATAFORMA[e.plataforma]}. {situacao(e)}
                </p>
              </div>
              <span className="flex items-center gap-2">
                <Switch
                  aria-label={`Ligar ${e.nome}`}
                  checked={e.ativa}
                  disabled={!podeMexer}
                  onCheckedChange={(ligar) =>
                    void gravar(
                      () => banco.rpc("ligar_entrada", { p_id: e.id, p_ligar: ligar }),
                      ligar ? "Entrada ligada." : "Entrada desligada.",
                    )
                  }
                />
                {e.ativa ? "Ligada" : "Desligada"}
              </span>
              {podeMexer && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Apagar ${e.nome}`}
                  onClick={() => setApagar(e)}
                >
                  <Trash2 />
                </Button>
              )}
            </div>
            {e.erro && (
              <p
                role="status"
                className="rounded-md border border-destructive/40 px-3 py-2 text-xs"
              >
                {e.erro}. Em {fmtDataHora(e.erro_em)}.
              </p>
            )}
            {e.plataforma === "google" && (
              <>
                <ParaCopiar rotulo="Endereço" valor={enderecoDaEntrada(SERVICO_DE_LEADS, e)} />
                <ParaCopiar rotulo="Chave" valor={e.chave ?? ""} />
                <p className="text-xs text-muted-foreground">
                  No Google Ads, abra o formulário de lead do anúncio e procure a parte de exportar
                  os leads por webhook. Cole o endereço e a chave e use o botão de enviar dados de
                  teste.
                </p>
              </>
            )}
            {e.plataforma === "outra" && (
              <>
                <ParaCopiar rotulo="Endereço" valor={enderecoDaEntrada(SERVICO_DE_LEADS, e)} />
                <p className="text-xs text-muted-foreground">
                  A plataforma, ou a ferramenta que liga as duas, deve enviar os campos do lead para
                  este endereço: nome, telefone, e-mail, cidade e as demais respostas. Quem tiver o
                  endereço consegue enviar leads: não o publique.
                </p>
              </>
            )}
          </li>
        ))}
      </ul>
      {podeMexer && nova === null && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">Adicionar:</span>
          <Button variant="outline" onClick={() => void criar("google")}>
            Google
          </Button>
          <Button variant="outline" onClick={() => setNova("meta")}>
            Meta
          </Button>
          <Button variant="outline" onClick={() => setNova("outra")}>
            Outra plataforma
          </Button>
        </div>
      )}
      {nova === "outra" && (
        <form onSubmit={criarOutra} className="flex flex-wrap items-end gap-2">
          <Campo rotulo="Nome da plataforma" className="min-w-48 flex-1">
            <Input
              required
              autoFocus
              aria-label="Nome da plataforma"
              placeholder="TikTok"
              minLength={2}
              maxLength={120}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </Campo>
          <Button type="button" variant="outline" onClick={() => setNova(null)}>
            Voltar
          </Button>
          <Button type="submit">Adicionar</Button>
        </form>
      )}
      {nova === "meta" && (
        <ConectarMeta empresa={empresa} campanha={c.id} fechar={() => setNova(null)} />
      )}
      {apagar && (
        <Confirmar
          titulo={`Apagar ${apagar.nome}`}
          descricao="A plataforma deixa de entregar leads nesta campanha. Os leads que já chegaram continuam no sistema."
          botao="Apagar"
          aoConfirmar={() =>
            gravar(() => banco.rpc("apagar_entrada", { p_id: apagar.id }), "Entrada apagada.")
          }
          fechar={() => setApagar(null)}
        />
      )}
    </Janela>
  );
}

function ConectarMeta({
  empresa,
  campanha,
  fechar,
}: {
  empresa: string;
  campanha: string;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const app = useAppDaMeta(true);
  const [estado, setEstado] = useState<string | null>(null);
  const [paginas, setPaginas] = useState<PaginaDaMeta[] | null>(null);
  const [pagina, setPagina] = useState("");
  const [formulario, setFormulario] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const volta = `${window.location.origin}/meta-volta.html`;

  // A janela de login da Meta avisa por aqui quando termina.
  useEffect(() => {
    if (!estado) return;
    const ouvir = (e: StorageEvent) => {
      if (e.key !== VOLTA_DA_META || !e.newValue) return;
      const r = JSON.parse(e.newValue) as { codigo: string | null; estado: string | null };
      if (r.estado !== estado) return;
      setEstado(null);
      if (!r.codigo) return void toast.error("A Meta não confirmou o login. Tente de novo.");
      setOcupado(true);
      void servicoDeLeads<{ paginas: PaginaDaMeta[] }>("meta/paginas", {
        codigo: r.codigo,
        volta,
      }).then(({ data, error }) => {
        setOcupado(false);
        if (error || !data) return void toast.error(error?.message ?? "A Meta não respondeu.");
        setPaginas(data.paginas);
      });
    };
    window.addEventListener("storage", ouvir);
    return () => window.removeEventListener("storage", ouvir);
  }, [estado, volta]);

  if (app.isPending) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  const id = app.data?.app;
  if (!id)
    return (
      <div className="grid gap-2 rounded-lg border px-4 py-3 text-sm">
        <p>
          A Meta ainda não está liberada neste ambiente. Falta o aplicativo do grupo na Meta, que
          quem administra o gerenciador de negócios precisa criar e a Meta precisa aprovar.
        </p>
        <Button variant="outline" className="justify-self-start" onClick={fechar}>
          Voltar
        </Button>
      </div>
    );

  const escolhida = paginas?.find((p) => p.id === pagina);
  const form = escolhida?.formularios.find((f) => f.id === formulario);
  async function ligar() {
    if (!escolhida || !form) return;
    setOcupado(true);
    const ok = await gravar(
      () =>
        servicoDeLeads("meta/ligar", {
          campanha,
          pagina: escolhida.id,
          formulario: form.id,
          nome: `${escolhida.nome} · ${form.nome}`,
          token: escolhida.token,
        }),
      "Formulário da Meta ligado. Envie um lead de teste pela ferramenta da Meta.",
    );
    setOcupado(false);
    if (ok) fechar();
  }

  return (
    <div className="grid gap-3 rounded-lg border px-4 py-3 text-sm">
      {!paginas ? (
        <>
          <p>
            Entre com a conta da Meta que administra a página do anúncio. O sistema só pede acesso
            às páginas e aos formulários de lead.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={fechar}>
              Voltar
            </Button>
            <Button
              disabled={ocupado}
              onClick={() => {
                const novo = crypto.randomUUID();
                setEstado(novo);
                window.open(
                  loginDaMeta(id, app.data?.versao ?? "", volta, novo),
                  "_blank",
                  "popup,width=640,height=760",
                );
              }}
            >
              {ocupado ? "Lendo as páginas…" : estado ? "Abrir o login de novo" : "Conectar Meta"}
            </Button>
          </div>
        </>
      ) : paginas.length === 0 ? (
        <p>Esta conta da Meta não administra nenhuma página.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Página">
              <Escolha
                rotulo="Página"
                value={pagina}
                onChange={(v) => {
                  setPagina(v);
                  setFormulario("");
                }}
                opcoes={paginas.map((p) => ({ v: p.id, l: p.nome }))}
              />
            </Campo>
            <Campo rotulo="Formulário do anúncio">
              <Escolha
                rotulo="Formulário do anúncio"
                value={formulario}
                disabled={!escolhida}
                onChange={setFormulario}
                opcoes={(escolhida?.formularios ?? []).map((f) => ({ v: f.id, l: f.nome }))}
              />
            </Campo>
          </div>
          {escolhida && escolhida.formularios.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Esta página não tem formulário de lead ativo.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={fechar}>
              Voltar
            </Button>
            <Button disabled={!form || ocupado} onClick={() => void ligar()}>
              Ligar formulário
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
