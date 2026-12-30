import { ArrowLeft, Plus } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { Cabecalho, Campo, Carregando, Escolha, Falha, Vazio, type Opcao } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAutomacoesDa, useFluxosDa } from "@/modulos/crm/dados/automacoes";
import { useCaptacao } from "@/modulos/crm/dados/captacao";
import { banco, useEtiquetasDa, useFunisDa, useGravar } from "@/modulos/crm/dados/empresa";
import { alcance, type Automacao } from "@/modulos/crm/regras/automacoes";
import {
  desenhar,
  faltaNoFluxo,
  incluir,
  ligar,
  MAX_OPCOES,
  MAX_PASSOS,
  PASSOS,
  passosIniciais,
  tirar,
  tiposQueCabem,
  type Fluxo,
  type Lugar,
  type Parte,
  type Passo,
  type TipoDePasso,
} from "@/modulos/crm/regras/fluxos";
import { QUANDO, RegraJanela } from "@/modulos/crm/telas/empresa/automacoes";

type Campanha = { id: string; nome: string };
type ItemDoCaminho = { id: string; numero: number; tipo: TipoDePasso };

const CALADOS: TipoDePasso[] = ["etiqueta", "etapa", "pessoa"];

/** Reúne todos os passos desenhados, na ordem da numeração. */
function listarDesenhados(partes: Parte[]): ItemDoCaminho[] {
  const saida: ItemDoCaminho[] = [];
  const percorrer = (lista: Parte[]) => {
    for (const parte of lista) {
      if ("volta" in parte) continue;
      saida.push({ id: parte.passo.id, numero: parte.numero, tipo: parte.passo.tipo });
      if (parte.ramos) {
        for (const ramo of parte.ramos) percorrer(ramo.partes);
      }
    }
  };
  percorrer(partes);
  return saida;
}

/** Confere se ligar este fim ao passo destino mantém o fluxo sem voltas mudas nem passos proibidos depois da IA. */
function podeLigarPara(passos: Passo[], lugar: NonNullable<Lugar>, destinoId: string): boolean {
  const simulado = ligar(passos, lugar, destinoId);
  const achar = (id?: string | null) => simulado.find((p) => p.id === id);
  for (const p of simulado) {
    let c: Passo | undefined = p;
    for (let n = 0; c && c.tipo !== "pergunta" && c.tipo !== "pessoa"; n++) {
      if (n > simulado.length) return false;
      c = achar(c.vai);
      if (p.tipo === "ia" && c && !CALADOS.includes(c.tipo)) return false;
    }
  }
  return true;
}

/** Desenha os fluxos de atendimento do WhatsApp da empresa. */
export function Fluxos({ empresa }: { empresa: string }) {
  const gravar = useGravar(empresa);
  const qFluxos = useFluxosDa(empresa);
  const qAutomacoes = useAutomacoesDa(empresa);
  const campanhas: Campanha[] = useCaptacao(empresa).data?.campanhas ?? [];
  const [aberto, setAberto] = useState<{ id: string } | { novo: true } | null>(null);
  const [apagar, setApagar] = useState<Fluxo | null>(null);

  if (qFluxos.isPending || qAutomacoes.isPending) return <Carregando />;
  if (qFluxos.isError) return <Falha erro={qFluxos.error} />;
  if (qAutomacoes.isError) return <Falha erro={qAutomacoes.error} />;

  const fluxoAberto =
    aberto && "id" in aberto ? qFluxos.data.find((f) => f.id === aberto.id) : undefined;

  if (aberto && ("novo" in aberto || fluxoAberto)) {
    return (
      <>
        <EditorFluxo
          key={fluxoAberto?.id ?? "novo"}
          empresa={empresa}
          fluxo={fluxoAberto}
          automacoes={qAutomacoes.data}
          campanhas={campanhas}
          voltar={() => setAberto(null)}
        />
        <AvisoWhatsapp />
      </>
    );
  }

  return (
    <>
      <Cabecalho
        titulo="Fluxos"
        descricao="Desenhe o caminho da conversa do WhatsApp até chegar a uma pessoa. A automação diz quando o fluxo começa."
      >
        <Button onClick={() => setAberto({ novo: true })}>Novo fluxo</Button>
      </Cabecalho>
      {qFluxos.data.length === 0 ? (
        <Vazio>Nenhum fluxo criado.</Vazio>
      ) : (
        <ul aria-label="Fluxos" className="divide-y rounded-lg border bg-card">
          {qFluxos.data.map((f) => {
            const usos = qAutomacoes.data.filter((a) => a.fluxo_id === f.id);
            const ligado = usos.some((a) => a.ativa);
            const qtd = f.passos.length;
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium break-words">{f.nome}</p>
                    <Badge variant={ligado ? "default" : "secondary"}>
                      {ligado ? "Ligado" : "Desligado"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {qtd} {qtd === 1 ? "passo" : "passos"}
                    {usos.length > 0 && ` · Usado por: ${usos.map((a) => a.nome).join(", ")}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    aria-label={`Abrir ${f.nome}`}
                    onClick={() => setAberto({ id: f.id })}
                  >
                    Abrir
                  </Button>
                  <Button
                    variant="outline"
                    aria-label={`Apagar ${f.nome}`}
                    disabled={usos.length > 0}
                    onClick={() => setApagar(f)}
                  >
                    Apagar
                  </Button>
                  {usos.length > 0 && (
                    <span className="text-xs text-muted-foreground">Em uso por uma automação</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <AvisoWhatsapp />
      {apagar && (
        <Confirmar
          titulo={`Apagar o fluxo "${apagar.nome}"`}
          descricao="O fluxo será apagado e não poderá ser recuperado."
          botao="Apagar"
          fechar={() => setApagar(null)}
          aoConfirmar={() =>
            gravar(
              async () => await banco.from("fluxos").delete().eq("id", apagar.id),
              "Fluxo apagado.",
            )
          }
        />
      )}
    </>
  );
}

function AvisoWhatsapp() {
  return (
    <p className="mt-6 text-xs text-muted-foreground">
      Nenhuma mensagem sai enquanto a empresa não tiver um WhatsApp ligado em Conexões.
    </p>
  );
}

type ConfirmacaoLocal = {
  titulo: string;
  descricao: string;
  botao: string;
  executar: () => void;
};

function EditorFluxo({
  empresa,
  fluxo,
  automacoes,
  campanhas,
  voltar,
}: {
  empresa: string;
  fluxo: Fluxo | undefined;
  automacoes: Automacao[];
  campanhas: Campanha[];
  voltar: () => void;
}) {
  const gravar = useGravar(empresa);
  const etiquetas = useEtiquetasDa(empresa).data ?? [];
  const funis = useFunisDa(empresa).data ?? [];

  const [inicial, setInicial] = useState<{ nome: string; passos: Passo[] }>(() => ({
    nome: fluxo?.nome ?? "",
    passos: fluxo ? fluxo.passos : passosIniciais(),
  }));
  const [nome, setNome] = useState(inicial.nome);
  const [passos, setPassos] = useState<Passo[]>(inicial.passos);
  const [salvando, setSalvando] = useState(false);
  const [novoGatilho, setNovoGatilho] = useState(false);
  const [confirmar, setConfirmar] = useState<ConfirmacaoLocal | null>(null);

  const usos = useMemo(
    () => (fluxo ? automacoes.filter((a) => a.fluxo_id === fluxo.id) : []),
    [automacoes, fluxo],
  );
  const ligado = usos.some((a) => a.ativa);
  const sujo = nome !== inicial.nome || JSON.stringify(passos) !== JSON.stringify(inicial.passos);
  const falta = faltaNoFluxo({ nome, passos });

  const partes = useMemo(() => desenhar(passos), [passos]);
  const desenhados = useMemo(() => listarDesenhados(partes), [partes]);

  const opcoesEtiqueta: Opcao[] = useMemo(
    () =>
      etiquetas.map((e) =>
        e.grupo ? { v: e.id, l: e.nome, grupo: e.grupo } : { v: e.id, l: e.nome },
      ),
    [etiquetas],
  );
  const opcoesEtapa: Opcao[] = useMemo(
    () =>
      funis.flatMap((funil) =>
        funil.etapas
          .filter((e) => e.tipo === "aberta" && !e.automatica && !e.exige_data)
          .map((e) => ({ v: e.id, l: e.nome, grupo: funil.nome })),
      ),
    [funis],
  );

  const mudaPasso = (id: string, mudanca: Partial<Passo>) =>
    setPassos((atual) => atual.map((p) => (p.id === id ? { ...p, ...mudanca } : p)));

  const mudaOpcao = (passoId: string, indice: number, texto: string) =>
    setPassos((atual) =>
      atual.map((p) =>
        p.id === passoId
          ? {
              ...p,
              opcoes: (p.opcoes ?? []).map((o, i) => (i === indice ? { ...o, texto } : o)),
            }
          : p,
      ),
    );

  const adicionarOpcao = (passoId: string) =>
    setPassos((atual) =>
      atual.map((p) => {
        if (p.id !== passoId) return p;
        const opcoes = p.opcoes ?? [];
        if (opcoes.length >= MAX_OPCOES) return p;
        return { ...p, opcoes: [...opcoes, { texto: "" }] };
      }),
    );

  const removerOpcao = (passoId: string, indice: number) =>
    setPassos((atual) => {
      const limpo = ligar(atual, { de: passoId, opcao: indice }, null);
      return limpo.map((p) =>
        p.id === passoId
          ? { ...p, opcoes: (p.opcoes ?? []).filter((_, i) => i !== indice) }
          : p,
      );
    });

  const pedirTirarOpcao = (passo: Passo, indice: number, numero: number) => {
    const temCaminho = Boolean(passo.opcoes?.[indice]?.vai);
    if (!temCaminho) {
      removerOpcao(passo.id, indice);
      return;
    }
    setConfirmar({
      titulo: `Tirar a opção ${indice + 1} do passo ${numero}`,
      descricao: "Os passos ligados só a esta opção somem junto com ela.",
      botao: "Tirar opção",
      executar: () => removerOpcao(passo.id, indice),
    });
  };

  const pedirTirarPasso = (passo: Passo, numero: number) => {
    if (passo.tipo !== "pergunta") {
      setPassos((atual) => tirar(atual, passo.id));
      return;
    }
    setConfirmar({
      titulo: `Tirar a pergunta do passo ${numero}`,
      descricao:
        "O caminho da primeira opção continua no fluxo, e os passos dos outros caminhos somem.",
      botao: "Tirar passo",
      executar: () => setPassos((atual) => tirar(atual, passo.id)),
    });
  };

  const pedirVoltar = () => {
    if (!sujo) {
      voltar();
      return;
    }
    setConfirmar({
      titulo: "Sair sem salvar?",
      descricao: "As mudanças feitas neste fluxo serão perdidas.",
      botao: "Sair sem salvar",
      executar: voltar,
    });
  };

  const salvar = async () => {
    if (falta !== null || salvando) return;
    setSalvando(true);
    const nomeLimpo = nome.trim();
    const deu = fluxo
      ? await gravar(
          async () =>
            await banco.from("fluxos").update({ nome: nomeLimpo, passos }).eq("id", fluxo.id),
          "Fluxo salvo.",
        )
      : await gravar(
          async () =>
            await banco.from("fluxos").insert({ empresa_id: empresa, nome: nomeLimpo, passos }),
          "Fluxo criado.",
        );
    setSalvando(false);
    if (!deu) return;
    if (!fluxo) {
      voltar();
      return;
    }
    setNome(nomeLimpo);
    setInicial({ nome: nomeLimpo, passos });
  };

  const renderSequencia = (
    lista: Parte[],
    lugarInicial: Lugar,
    rotuloInicial: string,
    caminho: ItemDoCaminho[],
  ): ReactNode => {
    if (lista.length === 0) {
      return (
        <div className="grid min-w-0 gap-2">
          <BotaoAdicionar
            passos={passos}
            lugar={lugarInicial}
            rotulo={rotuloInicial}
            acaba={lugarInicial !== null}
            linhaAntes={false}
            linhaDepois={lugarInicial !== null}
            caminho={caminho}
            desenhados={desenhados}
            aoIncluir={(tipo) => setPassos((atual) => incluir(atual, lugarInicial, tipo))}
            aoLigar={(destinoId) => {
              if (lugarInicial) setPassos((atual) => ligar(atual, lugarInicial, destinoId));
            }}
          />
          {lugarInicial !== null && <FimParaPessoa />}
        </div>
      );
    }

    let caminhoAtual = caminho;
    return (
      <div className="grid min-w-0 gap-2">
        <BotaoAdicionar
          passos={passos}
          lugar={lugarInicial}
          rotulo={rotuloInicial}
          acaba={false}
          linhaAntes={false}
          linhaDepois
          caminho={caminho}
          desenhados={desenhados}
          aoIncluir={(tipo) => setPassos((atual) => incluir(atual, lugarInicial, tipo))}
          aoLigar={() => undefined}
        />
        {lista.map((parte, idx) => {
          const anterior = idx > 0 ? lista[idx - 1] : undefined;
          const lugarEntrada: Lugar =
            idx === 0
              ? lugarInicial
              : anterior && "passo" in anterior
                ? { de: anterior.passo.id }
                : null;

          if ("volta" in parte) {
            return (
              <div
                key={`volta-${idx}-${parte.volta}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm"
              >
                <span className="font-medium">Continua no passo {parte.volta}</span>
                {lugarEntrada && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Desfazer ligação com o passo ${parte.volta}`}
                    onClick={() => setPassos((atual) => ligar(atual, lugarEntrada, null))}
                  >
                    Desfazer
                  </Button>
                )}
              </div>
            );
          }

          const { passo, numero, ramos } = parte;
          caminhoAtual = [...caminhoAtual, { id: passo.id, numero, tipo: passo.tipo }];
          const lugarDepois: NonNullable<Lugar> = { de: passo.id };
          const ehUltimo = idx === lista.length - 1;

          return (
            <div key={passo.id} className="grid min-w-0 gap-2">
              <CartaoPasso
                passo={passo}
                numero={numero}
                opcoesEtiqueta={opcoesEtiqueta}
                opcoesEtapa={opcoesEtapa}
                mudaPasso={mudaPasso}
                mudaOpcao={mudaOpcao}
                adicionarOpcao={adicionarOpcao}
                pedirTirarOpcao={pedirTirarOpcao}
                pedirTirarPasso={pedirTirarPasso}
              />
              {passo.tipo === "pergunta" && ramos && (
                <>
                  <LinhaVertical />
                  <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
                    {ramos.map((ramo, i) => (
                      <div
                        key={`${passo.id}-ramo-${i}`}
                        className="min-w-0 rounded-lg border border-dashed bg-muted/20 p-3"
                      >
                        <p className="mb-2 text-xs font-semibold break-words text-muted-foreground">
                          {i + 1}. {ramo.opcao.texto.trim() || `Opção ${i + 1}`}
                        </p>
                        {renderSequencia(
                          ramo.partes,
                          { de: passo.id, opcao: i },
                          `Adicionar passo na opção ${i + 1} do passo ${numero}`,
                          caminhoAtual,
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
              {passo.tipo !== "pergunta" && passo.tipo !== "pessoa" && (
                <>
                  <BotaoAdicionar
                    passos={passos}
                    lugar={lugarDepois}
                    rotulo={`Adicionar passo depois do passo ${numero}`}
                    acaba={ehUltimo}
                    caminho={caminhoAtual}
                    desenhados={desenhados}
                    aoIncluir={(tipo) => setPassos((atual) => incluir(atual, lugarDepois, tipo))}
                    aoLigar={(destinoId) =>
                      setPassos((atual) => ligar(atual, lugarDepois, destinoId))
                    }
                  />
                  {ehUltimo && <FimParaPessoa />}
                </>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={pedirVoltar}>
            <ArrowLeft className="size-4" />
            Voltar
          </Button>
          <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight">
            {fluxo ? fluxo.nome : "Novo fluxo"}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {falta && <p className="text-sm text-destructive">{falta}</p>}
          <Button type="button" disabled={falta !== null || salvando} onClick={() => void salvar()}>
            Salvar fluxo
          </Button>
        </div>
      </div>

      {ligado && (
        <p role="status" className="rounded-md border bg-muted/50 px-3 py-2 text-sm">
          Este fluxo está ligado. Ao salvar, a mudança vale na hora para as próximas conversas.
        </p>
      )}

      <Campo rotulo="Nome do fluxo" className="max-w-md">
        <Input
          aria-label="Nome do fluxo"
          maxLength={60}
          placeholder="Ex.: Atendimento inicial"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
      </Campo>

      <section aria-label="Começa quando" className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Começa quando</h2>
          {fluxo && (
            <Button type="button" variant="outline" size="sm" onClick={() => setNovoGatilho(true)}>
              Adicionar gatilho
            </Button>
          )}
        </div>
        {!fluxo ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Salve o fluxo para escolher quando ele começa.
          </p>
        ) : usos.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Nenhum gatilho ligado a este fluxo.
          </p>
        ) : (
          <ul aria-label="Gatilhos" className="mt-3 divide-y">
            {usos.map((a) => {
              const tipo = a.tipo ?? "boas_vindas";
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-words">{a.nome}</p>
                    <p className="text-xs break-words text-muted-foreground">
                      {QUANDO[tipo]}
                      {tipo === "boas_vindas" && ` · ${alcance(a, campanhas)}`}
                    </p>
                  </div>
                  <span className="flex items-center gap-2">
                    <Switch
                      aria-label={`Ligar ${a.nome}`}
                      checked={a.ativa}
                      onCheckedChange={(ativar) =>
                        void gravar(
                          async () =>
                            await banco.from("automacoes").update({ ativa: ativar }).eq("id", a.id),
                          ativar ? "Regra ligada." : "Regra desligada.",
                        )
                      }
                    />
                    {a.ativa ? "Ligada" : "Desligada"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Passos do fluxo" className="grid min-w-0 gap-3">
        <h2 className="text-base font-semibold">Passos</h2>
        {renderSequencia(
          partes,
          null,
          passos.length === 0 ? "Adicionar passo no início" : "Adicionar passo antes do passo 1",
          [],
        )}
      </section>

      {novoGatilho && fluxo && (
        <RegraJanela
          empresa={empresa}
          regra={null}
          campanhas={campanhas}
          fluxo={{ id: fluxo.id, nome: fluxo.nome }}
          fechar={() => setNovoGatilho(false)}
        />
      )}

      {confirmar && (
        <Confirmar
          titulo={confirmar.titulo}
          descricao={confirmar.descricao}
          botao={confirmar.botao}
          fechar={() => setConfirmar(null)}
          aoConfirmar={async () => {
            confirmar.executar();
            return true;
          }}
        />
      )}
    </div>
  );
}

function LinhaVertical() {
  return <div aria-hidden="true" className="mx-auto h-4 w-px bg-border" />;
}

function FimParaPessoa() {
  return (
    <p className="rounded-md border border-dashed bg-muted/30 px-3 py-2 text-center text-xs text-muted-foreground">
      Passa para uma pessoa
    </p>
  );
}

function BotaoAdicionar({
  passos,
  lugar,
  rotulo,
  acaba,
  linhaAntes = true,
  linhaDepois = true,
  caminho,
  desenhados,
  aoIncluir,
  aoLigar,
}: {
  passos: Passo[];
  lugar: Lugar;
  rotulo: string;
  acaba: boolean;
  linhaAntes?: boolean;
  linhaDepois?: boolean;
  caminho: ItemDoCaminho[];
  desenhados: ItemDoCaminho[];
  aoIncluir: (tipo: TipoDePasso) => void;
  aoLigar: (destinoId: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const tipos = passos.length < MAX_PASSOS ? tiposQueCabem(passos, lugar) : [];
  const temPergunta = caminho.some((c) => c.tipo === "pergunta");
  const voltas =
    acaba && lugar && temPergunta
      ? desenhados.filter((d) => podeLigarPara(passos, lugar, d.id))
      : [];

  if (tipos.length === 0 && voltas.length === 0) return null;

  return (
    <div className="grid justify-items-center">
      {linhaAntes && <LinhaVertical />}
      <Popover open={aberto} onOpenChange={setAberto}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" aria-label={rotulo}>
            <Plus className="size-3.5" />
            Adicionar passo
          </Button>
        </PopoverTrigger>
        <PopoverContent align="center" className="w-60 p-1">
          <div role="menu" aria-label={rotulo} className="grid gap-0.5">
            {tipos.map((tipo) => (
              <button
                key={tipo}
                type="button"
                role="menuitem"
                className="flex w-full items-center rounded-sm px-2.5 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
                onClick={() => {
                  aoIncluir(tipo);
                  setAberto(false);
                }}
              >
                {PASSOS[tipo]}
              </button>
            ))}
            {tipos.length > 0 && voltas.length > 0 && (
              <div role="separator" className="my-1 h-px bg-border" />
            )}
            {voltas.map((v) => (
              <button
                key={v.id}
                type="button"
                role="menuitem"
                className="flex w-full items-center rounded-sm px-2.5 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
                onClick={() => {
                  aoLigar(v.id);
                  setAberto(false);
                }}
              >
                Ir para o passo {v.numero}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      {linhaDepois && <LinhaVertical />}
    </div>
  );
}

function CartaoPasso({
  passo,
  numero,
  opcoesEtiqueta,
  opcoesEtapa,
  mudaPasso,
  mudaOpcao,
  adicionarOpcao,
  pedirTirarOpcao,
  pedirTirarPasso,
}: {
  passo: Passo;
  numero: number;
  opcoesEtiqueta: Opcao[];
  opcoesEtapa: Opcao[];
  mudaPasso: (id: string, mudanca: Partial<Passo>) => void;
  mudaOpcao: (passoId: string, indice: number, texto: string) => void;
  adicionarOpcao: (passoId: string) => void;
  pedirTirarOpcao: (passo: Passo, indice: number, numero: number) => void;
  pedirTirarPasso: (passo: Passo, numero: number) => void;
}) {
  const opcoes = passo.opcoes ?? [];
  return (
    <article
      aria-label={`Passo ${numero}: ${PASSOS[passo.tipo]}`}
      className="grid min-w-0 gap-3 rounded-lg border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground tabular-nums">
            {numero}
          </span>
          <h3 className="min-w-0 text-sm font-semibold break-words">{PASSOS[passo.tipo]}</h3>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => pedirTirarPasso(passo, numero)}
        >
          Tirar<span className="sr-only"> passo {numero}</span>
        </Button>
      </div>

      {passo.tipo === "mensagem" && (
        <Campo rotulo="Mensagem">
          <Textarea
            aria-label={`Mensagem do passo ${numero}`}
            rows={3}
            maxLength={1000}
            value={passo.texto ?? ""}
            onChange={(e) => mudaPasso(passo.id, { texto: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            Escreva {"{nome}"} onde quiser o primeiro nome do contato.
          </p>
        </Campo>
      )}

      {passo.tipo === "pergunta" && (
        <>
          <Campo rotulo="Pergunta">
            <Textarea
              aria-label={`Pergunta do passo ${numero}`}
              rows={3}
              maxLength={1000}
              value={passo.texto ?? ""}
              onChange={(e) => mudaPasso(passo.id, { texto: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Escreva {"{nome}"} onde quiser o primeiro nome do contato.
            </p>
          </Campo>
          <fieldset className="grid min-w-0 gap-2">
            <legend className="mb-1 text-sm font-medium">Opções</legend>
            <ol className="grid min-w-0 gap-2">
              {opcoes.map((op, i) => (
                <li key={i} className="flex min-w-0 items-center gap-2">
                  <span className="w-5 shrink-0 text-right text-xs font-medium text-muted-foreground tabular-nums">
                    {i + 1}.
                  </span>
                  <Input
                    aria-label={`Opção ${i + 1} do passo ${numero}`}
                    className="min-w-0 flex-1"
                    maxLength={60}
                    placeholder={`Opção ${i + 1}`}
                    value={op.texto}
                    onChange={(e) => mudaOpcao(passo.id, i, e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={opcoes.length <= 2}
                    onClick={() => pedirTirarOpcao(passo, i, numero)}
                  >
                    Tirar<span className="sr-only"> opção {i + 1} do passo {numero}</span>
                  </Button>
                </li>
              ))}
            </ol>
            {opcoes.length < MAX_OPCOES && (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => adicionarOpcao(passo.id)}
                >
                  Adicionar opção
                </Button>
              </div>
            )}
          </fieldset>
        </>
      )}

      {passo.tipo === "etiqueta" && (
        <Campo rotulo="Etiqueta">
          {opcoesEtiqueta.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma etiqueta criada nesta empresa.</p>
          ) : (
            <Escolha
              rotulo={`Etiqueta do passo ${numero}`}
              placeholder="Escolha uma etiqueta"
              value={passo.etiqueta ?? ""}
              onChange={(v) => mudaPasso(passo.id, { etiqueta: v })}
              opcoes={opcoesEtiqueta}
            />
          )}
        </Campo>
      )}

      {passo.tipo === "etapa" && (
        <Campo rotulo="Etapa do funil">
          {opcoesEtapa.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma etapa disponível nos funis desta empresa.
            </p>
          ) : (
            <Escolha
              rotulo={`Etapa do passo ${numero}`}
              placeholder="Escolha uma etapa"
              value={passo.etapa ?? ""}
              onChange={(v) => mudaPasso(passo.id, { etapa: v })}
              opcoes={opcoesEtapa}
            />
          )}
        </Campo>
      )}

      {passo.tipo === "ia" && (
        <p className="text-sm text-muted-foreground">
          O agente de IA da empresa faz as perguntas dele. Se ele estiver desligado, a conversa vai
          para uma pessoa.
        </p>
      )}

      {passo.tipo === "pessoa" && (
        <p className="text-sm text-muted-foreground">
          Vai para o vendedor do lead, com uma tarefa em Atividades.
        </p>
      )}
    </article>
  );
}
