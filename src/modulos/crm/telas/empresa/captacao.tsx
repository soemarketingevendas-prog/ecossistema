import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Cabecalho, Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAcesso } from "@/lib/acesso";
import { useCaptacao } from "@/modulos/crm/dados/captacao";
import { banco, useGravar } from "@/modulos/crm/dados/empresa";
import {
  codigoParaColar,
  linkDe,
  mover,
  perguntasDe,
  perguntasPossiveis,
  type Campanha,
  type Captacao as Dados,
  type Lgpd,
} from "@/modulos/crm/regras/captacao";
import { CorpoDoFormulario } from "@/modulos/crm/telas/formulario";

import { Entradas } from "./entradas";
import { PaginaDaCampanhaJanela, useFormDaPrevia } from "./pagina-da-campanha";

async function copiar(texto: string, aviso: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success(aviso);
  } catch {
    toast.error(`Não foi possível copiar. Copie daqui: ${texto}`);
  }
}

export function Captacao({ empresa }: { empresa: string }) {
  const { pode } = useAcesso();
  const q = useCaptacao(empresa);
  const gravar = useGravar(empresa);
  const [janela, setJanela] = useState<
    | { tipo: "lgpd" | "nova" }
    | { tipo: "editar" | "codigo"; campanha: Campanha }
    // Só o id: a janela das entradas mostra a campanha como o banco acabou de devolver.
    | { tipo: "entradas" | "pagina"; id: string }
    | null
  >(null);
  const fechar = () => setJanela(null);
  const direcao = pode(empresa, "admin");
  const podeMexer = pode(empresa, "admin", "gestor_comercial", "trafego");
  if (q.isPending) return <Carregando />;
  if (q.isError) return <Falha erro={q.error} />;
  const { campanhas, lgpd } = q.data;
  const site = window.location.origin;

  return (
    <div>
      <Cabecalho
        titulo="Captação"
        descricao="Cada campanha recebe leads do formulário do site e dos anúncios. Quem chega vira contato e oportunidade no funil."
      >
        {direcao && (
          <Button variant="outline" onClick={() => setJanela({ tipo: "lgpd" })}>
            Autorização e privacidade
          </Button>
        )}
        {podeMexer && <Button onClick={() => setJanela({ tipo: "nova" })}>Nova campanha</Button>}
      </Cabecalho>
      {!lgpd && (
        <p role="status" className="mb-4 rounded-lg border bg-card px-4 py-3 text-sm">
          Nenhuma campanha pode ser ligada ainda: falta o texto de autorização e o link da política
          de privacidade.{" "}
          {direcao
            ? "Cadastre em Autorização e privacidade."
            : "Quem cadastra é a direção da empresa."}
        </p>
      )}
      {campanhas.length === 0 ? (
        <Vazio>Nenhuma campanha criada.</Vazio>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {campanhas.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <div className="min-w-48 flex-1">
                <p className="font-medium break-words">{c.nome}</p>
                <p className="text-xs break-words text-muted-foreground">{c.oferta}</p>
                <p className="text-xs break-all text-muted-foreground">
                  {c.vez
                    ? `${c.fila.length > 1 ? "Próximo lead" : "Atende"}: ${c.vez}`
                    : "Sem ninguém para atender: o lead entra sem responsável"}
                </p>
              </div>
              <div className="flex items-center gap-5 tabular-nums">
                <span>
                  <b>{c.leads}</b> {c.leads === 1 ? "lead" : "leads"}
                </span>
                <span>
                  <b>{c.vendas}</b> {c.vendas === 1 ? "venda" : "vendas"}
                </span>
                <span className="flex items-center gap-2">
                  <Switch
                    aria-label={`Ligar ${c.nome}`}
                    checked={c.ativa}
                    disabled={!podeMexer || (!c.ativa && !lgpd)}
                    onCheckedChange={(ligar) =>
                      void gravar(
                        () => banco.rpc("ligar_campanha", { p_id: c.id, p_ligar: ligar }),
                        ligar ? "Campanha ligada." : "Campanha desligada.",
                      )
                    }
                  />
                  {c.ativa ? "Ligada" : "Desligada"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    void copiar(
                      linkDe(site, c.codigo),
                      c.ativa
                        ? "Link copiado."
                        : "Link copiado. Ele só abre com a campanha ligada.",
                    )
                  }
                >
                  Copiar link
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setJanela({ tipo: "codigo", campanha: c })}
                >
                  Pôr no site
                </Button>
                <Button
                  variant="outline"
                  aria-label={`Página de ${c.nome}`}
                  onClick={() => setJanela({ tipo: "pagina", id: c.id })}
                >
                  {c.pagina ? "Página" : "Criar página"}
                </Button>
                <Button
                  variant="outline"
                  aria-label={`Conexões de ${c.nome}`}
                  onClick={() => setJanela({ tipo: "entradas", id: c.id })}
                >
                  Conexões{c.entradas.length > 0 ? ` (${c.entradas.length})` : ""}
                </Button>
                {podeMexer && (
                  <Button
                    variant="outline"
                    aria-label={`Editar ${c.nome}`}
                    onClick={() => setJanela({ tipo: "editar", campanha: c })}
                  >
                    Editar
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {janela?.tipo === "lgpd" && <Autorizacao empresa={empresa} atual={lgpd} fechar={fechar} />}
      {janela?.tipo === "nova" && (
        <EditorDeCampanha empresa={empresa} dados={q.data} fechar={fechar} />
      )}
      {janela?.tipo === "editar" && (
        <EditorDeCampanha
          empresa={empresa}
          dados={q.data}
          atual={janela.campanha}
          fechar={fechar}
        />
      )}
      {janela?.tipo === "entradas" &&
        campanhas
          .filter((c) => c.id === janela.id)
          .map((c) => (
            <Entradas
              key={c.id}
              empresa={empresa}
              campanha={c}
              podeMexer={podeMexer}
              fechar={fechar}
            />
          ))}
      {janela?.tipo === "pagina" &&
        campanhas
          .filter((c) => c.id === janela.id)
          .map((c) => (
            <PaginaDaCampanhaJanela
              key={c.id}
              empresa={empresa}
              dados={q.data}
              campanha={c}
              podeMexer={podeMexer}
              copiar={copiar}
              fechar={fechar}
            />
          ))}
      {janela?.tipo === "codigo" && (
        <Janela
          titulo="Pôr no site"
          descricao="Cole este código na página, no lugar onde o formulário deve aparecer."
          fechar={fechar}
        >
          <Textarea
            readOnly
            aria-label="Código para o site"
            rows={4}
            className="font-mono text-xs"
            value={codigoParaColar(site, janela.campanha.codigo)}
          />
          <Button
            className="justify-self-end"
            onClick={() =>
              void copiar(codigoParaColar(site, janela.campanha.codigo), "Código copiado.")
            }
          >
            Copiar código
          </Button>
        </Janela>
      )}
    </div>
  );
}

const useNomeDa = (empresa: string) =>
  useAcesso().empresas.find((e) => e.id === empresa)?.nome ?? "empresa";

function Autorizacao({
  empresa,
  atual,
  fechar,
}: {
  empresa: string;
  atual: Lgpd | null;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const nome = useNomeDa(empresa);
  const [f, setF] = useState<Lgpd>(
    atual ?? {
      texto: `Autorizo a ${nome} a guardar estes dados e a falar comigo por WhatsApp, telefone ou e-mail sobre este pedido.`,
      politica: "",
      ofertas: `Quero receber novidades e ofertas da ${nome}.`,
    },
  );
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () =>
        banco.rpc("salvar_lgpd", {
          p_empresa: empresa,
          p_texto: f.texto,
          p_politica: f.politica,
          p_ofertas: f.ofertas,
        }),
      "Autorização salva.",
    );
    if (ok) fechar();
  }
  return (
    <Janela
      titulo="Autorização e privacidade"
      descricao="Aparece em todos os formulários da empresa. Peça ao advogado para conferir o texto."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4">
        <Campo rotulo="Autorização obrigatória">
          <Textarea
            required
            aria-label="Autorização obrigatória"
            minLength={20}
            maxLength={1000}
            rows={4}
            value={f.texto}
            onChange={(e) => setF({ ...f, texto: e.target.value })}
          />
        </Campo>
        <Campo rotulo="Link da política de privacidade">
          <Input
            required
            type="url"
            aria-label="Link da política de privacidade"
            pattern="https://.+\..+"
            title="Um endereço que comece com https://"
            placeholder="https://"
            maxLength={300}
            value={f.politica}
            onChange={(e) => setF({ ...f, politica: e.target.value })}
          />
        </Campo>
        <Campo rotulo="Convite para receber ofertas (a pessoa marca se quiser)">
          <Textarea
            required
            aria-label="Convite para receber ofertas"
            minLength={10}
            maxLength={300}
            rows={2}
            value={f.ofertas}
            onChange={(e) => setF({ ...f, ofertas: e.target.value })}
          />
        </Campo>
        <p className="text-xs text-muted-foreground">
          Quem já enviou continua com o texto que aceitou naquele dia.
        </p>
        <Button type="submit" className="justify-self-end">
          Salvar
        </Button>
      </form>
    </Janela>
  );
}

const NENHUM = "nenhum";

function EditorDeCampanha({
  empresa,
  dados: d,
  atual,
  fechar,
}: {
  empresa: string;
  dados: Dados;
  atual?: Campanha;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const formDaPrevia = useFormDaPrevia(empresa, d);
  const [previa, setPrevia] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [f, setF] = useState({
    nome: atual?.nome ?? "",
    oferta: atual?.oferta ?? "",
    funil: atual?.funil_id ?? d.funis[0]?.id ?? "",
    etapa: atual ? (atual.etapa_id ?? "") : (d.funis[0]?.etapas[0]?.id ?? ""),
    produto: atual?.produto_id ?? NENHUM,
    fila: atual?.fila ?? [],
    etiquetas: atual?.etiquetas ?? [],
    perguntas: atual?.perguntas ?? [],
    agradecimento: atual?.agradecimento ?? "Recebemos o seu pedido. Em breve falamos com você.",
    whatsapp: atual?.whatsapp ?? "",
  });
  const mudar = (parte: Partial<typeof f>) => setF((antes) => ({ ...antes, ...parte }));
  const etapas = d.funis.find((x) => x.id === f.funil)?.etapas ?? [];
  const perguntas = perguntasDe(f.perguntas, d.campos);
  const faltam = perguntasPossiveis(d.campos).filter(
    (c) => !perguntas.some((p) => p.campo === c.campo),
  );
  const escolhidas = (lista: typeof perguntas) =>
    mudar({ perguntas: lista.map(({ campo, obrigatoria }) => ({ campo, obrigatoria })) });
  const foraDaFila = d.pessoas.filter((p) => !f.fila.some((x) => x.email === p));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const ok = await gravar(
      () =>
        banco.rpc("salvar_campanha", {
          p_empresa: empresa,
          p: {
            ...f,
            id: atual?.id ?? null,
            produto: f.produto === NENHUM ? null : f.produto,
            fila: f.fila.map(({ email, pausada }) => ({ email, pausada })),
            perguntas: perguntas.map(({ campo, obrigatoria }) => ({ campo, obrigatoria })),
          },
        }),
      atual ? "Campanha salva." : "Campanha criada. Ligue quando estiver pronta.",
    );
    setSalvando(false);
    if (ok) fechar();
  }
  const texto = (chave: "nome" | "oferta", rotulo: string, dica: string, max: number) => (
    <Campo rotulo={rotulo}>
      <Input
        required
        aria-label={rotulo}
        placeholder={dica}
        minLength={2}
        maxLength={max}
        value={f[chave]}
        onChange={(e) => mudar({ [chave]: e.target.value })}
      />
    </Campo>
  );

  if (previa)
    return (
      <Janela
        titulo="Como o cliente vê"
        descricao="É só uma prévia: nada é enviado."
        fechar={() => setPrevia(false)}
      >
        <CorpoDoFormulario
          form={formDaPrevia({
            oferta: f.oferta,
            agradecimento: f.agradecimento,
            whatsapp: f.whatsapp || null,
            perguntas,
          })}
        />
        <Button variant="outline" onClick={() => setPrevia(false)}>
          Voltar para a campanha
        </Button>
      </Janela>
    );

  return (
    <Janela
      larga
      titulo={atual ? `Editar ${atual.nome}` : "Nova campanha"}
      descricao="Nome e WhatsApp já fazem parte do formulário."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {texto("nome", "Nome da campanha", "Só a equipe vê", 80)}
          {texto("oferta", "Oferta", "É o título do formulário", 120)}
          <Campo rotulo="Funil">
            <Escolha
              rotulo="Funil"
              value={f.funil}
              onChange={(funil) =>
                mudar({
                  funil,
                  etapa: d.funis.find((x) => x.id === funil)?.etapas[0]?.id ?? "",
                })
              }
              opcoes={d.funis.map((x) => ({ v: x.id, l: x.nome }))}
            />
          </Campo>
          <Campo rotulo="Etapa onde o card entra">
            <Escolha
              rotulo="Etapa onde o card entra"
              value={f.etapa}
              onChange={(etapa) => mudar({ etapa })}
              opcoes={etapas.map((x) => ({ v: x.id, l: x.nome }))}
            />
          </Campo>
          <Campo rotulo="Produto">
            <Escolha
              rotulo="Produto"
              value={f.produto}
              onChange={(produto) => mudar({ produto })}
              opcoes={[
                { v: NENHUM, l: "Nenhum" },
                ...d.produtos.map((p) => ({ v: p.id, l: p.nome })),
                ...(atual?.produto_id && !d.produtos.some((p) => p.id === atual.produto_id)
                  ? [{ v: atual.produto_id, l: "Produto desativado" }]
                  : []),
              ]}
            />
          </Campo>
        </div>
        <p className="text-xs text-muted-foreground">
          Quem já tem responsável continua com ele. Sem responsável, não há atividade criada.
        </p>
        {d.etiquetas.length > 0 && (
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">Etiquetas do contato</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {d.etiquetas.map((t) => (
                <label key={t.id} className="flex items-center gap-2">
                  <Checkbox
                    checked={f.etiquetas.includes(t.id)}
                    onCheckedChange={(v) =>
                      mudar({
                        etiquetas:
                          v === true
                            ? [...f.etiquetas, t.id]
                            : f.etiquetas.filter((x) => x !== t.id),
                      })
                    }
                  />
                  {t.nome}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">Quem atende</p>
          {f.fila.length > 0 && (
            <ul className="divide-y rounded-lg border text-sm">
              {f.fila.map((p, i) => (
                <li key={p.email} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                  <span className="min-w-32 flex-1 break-all">
                    {p.email}
                    <span className="block text-xs text-muted-foreground">
                      {p.atende === false
                        ? "Sem acesso à empresa: o rodízio pula"
                        : `${p.recebidos ?? 0} ${p.recebidos === 1 ? "lead recebido" : "leads recebidos"}`}
                    </span>
                  </span>
                  <label className="flex items-center gap-2">
                    <Switch
                      aria-label={`${p.email} recebe leads`}
                      checked={!p.pausada}
                      onCheckedChange={(recebe) =>
                        mudar({
                          fila: f.fila.map((x) =>
                            x.email === p.email ? { ...x, pausada: !recebe } : x,
                          ),
                        })
                      }
                    />
                    {p.pausada ? "Em pausa" : "Recebendo"}
                  </label>
                  <span className="flex">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={i === 0}
                      aria-label={`Subir ${p.email}`}
                      onClick={() => mudar({ fila: mover(f.fila, i, -1) })}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={i === f.fila.length - 1}
                      aria-label={`Descer ${p.email}`}
                      onClick={() => mudar({ fila: mover(f.fila, i, 1) })}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Tirar ${p.email}`}
                      onClick={() => mudar({ fila: f.fila.filter((x) => x.email !== p.email) })}
                    >
                      <Trash2 />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {foraDaFila.length > 0 && f.fila.length < 30 && (
            <Escolha
              rotulo="Adicionar pessoa"
              placeholder="Adicionar pessoa"
              value=""
              onChange={(email) =>
                mudar({ fila: [...f.fila, { email, pausada: false, recebidos: 0, atende: true }] })
              }
              opcoes={foraDaFila.map((p) => ({ v: p, l: p }))}
            />
          )}
          <p className="text-xs text-muted-foreground">
            {f.fila.length === 0
              ? "Sem ninguém, o lead entra sem responsável e o aviso vai para a gestão."
              : f.fila.length === 1
                ? "Todo lead novo vai para esta pessoa. Com mais gente, vira rodízio."
                : "Rodízio: cada lead novo vai para quem está há mais tempo sem receber. Quem já atende o contato continua com ele."}
          </p>
        </div>
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">Perguntas</p>
          {perguntas.length > 0 && (
            <ul className="divide-y rounded-lg border text-sm">
              {perguntas.map((p, i) => (
                <li key={p.campo} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                  <span className="min-w-32 flex-1 break-words">{p.nome}</span>
                  <label className="flex items-center gap-2">
                    <Checkbox
                      aria-label={`${p.nome} é obrigatória`}
                      checked={p.obrigatoria}
                      onCheckedChange={(v) =>
                        escolhidas(
                          perguntas.map((x) =>
                            x.campo === p.campo ? { ...x, obrigatoria: v === true } : x,
                          ),
                        )
                      }
                    />
                    Obrigatória
                  </label>
                  <span className="flex">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={i === 0}
                      aria-label={`Subir ${p.nome}`}
                      onClick={() => escolhidas(mover(perguntas, i, -1))}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={i === perguntas.length - 1}
                      aria-label={`Descer ${p.nome}`}
                      onClick={() => escolhidas(mover(perguntas, i, 1))}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Tirar ${p.nome}`}
                      onClick={() => escolhidas(perguntas.filter((x) => x.campo !== p.campo))}
                    >
                      <Trash2 />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {faltam.length > 0 && perguntas.length < 20 && (
            <Escolha
              rotulo="Adicionar pergunta"
              placeholder="Adicionar pergunta"
              value=""
              onChange={(campo) => {
                const c = faltam.find((x) => x.campo === campo);
                if (c) escolhidas([...perguntas, { ...c, obrigatoria: false }]);
              }}
              opcoes={faltam.map((c) => ({ v: c.campo, l: c.nome }))}
            />
          )}
          <p className="text-xs text-muted-foreground">
            Perguntas novas são criadas em Pipeline, Configurar, Campos da ficha.
          </p>
        </div>
        <Campo rotulo="Mensagem depois do envio">
          <Textarea
            required
            aria-label="Mensagem depois do envio"
            minLength={2}
            maxLength={300}
            rows={2}
            value={f.agradecimento}
            onChange={(e) => mudar({ agradecimento: e.target.value })}
          />
        </Campo>
        <Campo rotulo="WhatsApp do botão no fim (opcional)">
          <Input
            type="tel"
            aria-label="WhatsApp do botão no fim"
            placeholder="55 00 90000-0000"
            pattern="(\D*\d){10,15}\D*"
            title="Com o 55 e o DDD"
            maxLength={25}
            value={f.whatsapp}
            onChange={(e) => mudar({ whatsapp: e.target.value })}
          />
        </Campo>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setPrevia(true)}>
            Ver como fica
          </Button>
          <Button type="submit" disabled={salvando || !f.funil || !f.etapa}>
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}
