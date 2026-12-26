import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Cabecalho, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { fmtDataHora } from "@/lib/formato";
import { fmtReais, simplificar } from "@/lib/semana";
import {
  useConversasDa,
  useEtiquetasDa,
  useFunisDa,
  useNegociosDa,
  type Funil,
  type Negocio,
} from "@/modulos/crm/dados/empresa";
import { useArrastar } from "@/modulos/crm/telas/arrastar";
import { ETAPAS, GANHO, PERDIDO } from "@/marcas/paleta";

import { Foto, Selos } from "./comum";
import { useMudarEtapa } from "./mudar-etapa";
import { NovaOportunidade } from "./nova-oportunidade";
import { FichaDaOportunidade, usePodeMudar } from "./oportunidade";

const corDaColuna = (tipo: string, i: number) =>
  tipo === "ganho" ? GANHO : tipo === "perdido" ? PERDIDO : ETAPAS[i % ETAPAS.length];

export function combina(busca: string, ...campos: (string | null)[]): boolean {
  const b = simplificar(busca);
  const numeros = b.replace(/\D/g, "");
  return campos.some(
    (c) =>
      simplificar(c).includes(b) ||
      (numeros.length >= 4 && (c ?? "").replace(/\D/g, "").includes(numeros)),
  );
}

export function Pipeline({ empresa }: { empresa: string }) {
  const { pode } = useAcesso();
  const funis = useFunisDa(empresa);
  const negocios = useNegociosDa(empresa);
  const etiquetas = useEtiquetasDa(empresa);
  const [escolhido, setEscolhido] = useState("");
  const [busca, setBusca] = useState("");
  const [etiqueta, setEtiqueta] = useState("todas");
  const [dono, setDono] = useState("todos");
  const [nova, setNova] = useState(false);
  const funil = funis.data?.find((f) => f.id === escolhido) ?? funis.data?.[0];
  const donos = [
    ...new Set((negocios.data ?? []).flatMap((n) => (n.responsavel ? [n.responsavel] : []))),
  ].sort();

  return (
    <div>
      <Cabecalho titulo="Pipeline" descricao="Arraste a oportunidade para mudar de etapa.">
        {pode(empresa, "admin", "comercial", "suporte") && funil && (
          <Button onClick={() => setNova(true)}>Nova oportunidade</Button>
        )}
      </Cabecalho>
      <div className="mb-4 grid gap-2 sm:flex sm:flex-wrap">
        {(funis.data?.length ?? 0) > 1 && funil && (
          <Escolha
            rotulo="Funil"
            className="sm:w-44"
            value={funil.id}
            onChange={setEscolhido}
            opcoes={(funis.data ?? []).map((f) => ({ v: f.id, l: f.nome }))}
          />
        )}
        <Input
          type="search"
          aria-label="Buscar no pipeline"
          placeholder="Buscar por nome, cidade ou telefone"
          className="bg-card sm:w-72"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Escolha
            rotulo="Etiqueta"
            className="sm:w-48"
            value={etiqueta}
            onChange={setEtiqueta}
            opcoes={[
              { v: "todas", l: "Todas as etiquetas" },
              ...(etiquetas.data ?? []).map((e) => ({ v: e.id, l: e.nome })),
            ]}
          />
          <Escolha
            rotulo="Responsável"
            className="sm:w-52"
            value={dono}
            onChange={setDono}
            opcoes={[{ v: "todos", l: "Toda a equipe" }, ...donos.map((d) => ({ v: d, l: d }))]}
          />
        </div>
      </div>
      {funis.isPending || negocios.isPending ? (
        <Carregando />
      ) : funis.isError || negocios.isError ? (
        <Falha erro={funis.error ?? negocios.error} />
      ) : funil ? (
        <Quadro
          key={funil.id}
          empresa={empresa}
          funil={funil}
          negocios={negocios.data.filter(
            (n) =>
              n.funil_id === funil.id &&
              combina(busca, n.titulo, n.contato.nome, n.contato.cidade, n.contato.telefone) &&
              (etiqueta === "todas" ||
                n.contato.contato_etiquetas.some((e) => e.etiqueta_id === etiqueta)) &&
              (dono === "todos" || n.responsavel === dono),
          )}
        />
      ) : (
        <Vazio>Nenhum funil ativo nesta empresa.</Vazio>
      )}
      {nova && funil && (
        <NovaOportunidade empresa={empresa} funil={funil} fechar={() => setNova(false)} />
      )}
    </div>
  );
}

function Quadro({
  empresa,
  funil,
  negocios,
}: {
  empresa: string;
  funil: Funil;
  negocios: Negocio[];
}) {
  const { pode, temModulo } = useAcesso();
  const conversas = useConversasDa(empresa, temModulo(empresa, "conversas"));
  const [aberto, setAberto] = useState<string | null>(null);
  const podeMudar = usePodeMudar(empresa);
  const podeArrastar = pode(empresa, "admin", "gestor_comercial", "comercial", "suporte");
  const { mudar, janela } = useMudarEtapa(empresa);
  const { arrasto, quadro, fantasma, pegar } = useArrastar((id, etapa) => {
    const n = negocios.find((x) => x.id === id);
    const destino = funil.etapas.find((e) => e.id === etapa);
    if (!n || !destino) return;
    if (podeMudar(n)) mudar(n, destino);
    else toast.error("Só o responsável ou a administração muda a etapa.");
  });
  const levado = negocios.find((n) => n.id === arrasto?.id);
  const ficha = negocios.find((n) => n.id === aberto);

  return (
    <>
      <div ref={quadro} className="flex gap-3 overflow-x-auto pb-3">
        {funil.etapas.map((e, i) => {
          const itens = negocios.filter((n) => n.etapa_id === e.id);
          const soma = itens.reduce((t, n) => t + n.valor, 0);
          return (
            <section
              key={e.id}
              data-etapa={e.id}
              aria-label={e.nome}
              className={`min-h-72 w-64 shrink-0 rounded-lg border border-t-4 p-2 ${arrasto?.sobre === e.id ? "bg-accent" : "bg-muted/50"}`}
              style={{ borderTopColor: corDaColuna(e.tipo, i) }}
            >
              <h2 className="flex items-center justify-between gap-2 px-1 text-sm font-semibold">
                <span className="truncate">{e.nome}</span>
                <span>{itens.length}</span>
              </h2>
              <p className="px-1 pb-2 text-xs text-muted-foreground tabular-nums">
                {fmtReais(soma)}
              </p>
              <div className="grid gap-2">
                {itens.map((n) => (
                  <Cartao
                    key={n.id}
                    empresa={empresa}
                    negocio={n}
                    naoLidas={
                      conversas.data?.find((c) => c.contato_id === n.contato_id)?.nao_lidas ?? 0
                    }
                    apagado={levado?.id === n.id}
                    abrir={() => setAberto(n.id)}
                    {...(podeArrastar ? { pegar: (ev) => pegar(n.id, ev) } : {})}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      {levado && (
        <div
          ref={fantasma}
          aria-hidden
          className="pointer-events-none fixed top-0 left-0 z-50 -translate-x-full rounded-md border border-ring bg-card px-3 py-2 text-sm font-medium shadow-lg"
        >
          {levado.contato.nome}
        </div>
      )}
      {janela}
      {ficha && (
        <FichaDaOportunidade
          key={ficha.id}
          empresa={empresa}
          negocio={ficha}
          fechar={() => setAberto(null)}
        />
      )}
    </>
  );
}

function Cartao({
  empresa,
  negocio: n,
  naoLidas,
  apagado,
  abrir,
  pegar,
}: {
  empresa: string;
  negocio: Negocio;
  naoLidas: number;
  apagado: boolean;
  abrir: () => void;
  pegar?: (e: React.PointerEvent) => void;
}) {
  const atrasado =
    n.situacao === "aberto" &&
    n.proximo_contato !== null &&
    new Date(n.proximo_contato) < new Date();
  return (
    <button
      type="button"
      onClick={abrir}
      {...(pegar ? { onPointerDown: pegar } : {})}
      className={`grid ${pegar ? "cursor-grab select-none [-webkit-touch-callout:none]" : "cursor-pointer"} gap-1.5 rounded-md border bg-card p-3 text-left text-sm hover:border-ring ${apagado ? "opacity-40" : ""}`}
    >
      <span className="flex items-center gap-2">
        <Foto nome={n.contato.nome} className="size-8" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{n.contato.nome}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {n.contato.cidade ?? "Sem cidade"}
          </span>
        </span>
        {naoLidas > 0 && (
          <span
            className="flex items-center gap-1 text-xs font-semibold"
            aria-label={`${naoLidas} mensagens não lidas`}
          >
            <MessageCircle className="size-3.5" /> {naoLidas}
          </span>
        )}
      </span>
      {n.valor > 0 && <span className="font-semibold tabular-nums">{fmtReais(n.valor)}</span>}
      <Selos empresa={empresa} contato={n.contato} />
      {n.motivo_perda && (
        <span className="text-xs text-muted-foreground">Motivo: {n.motivo_perda}</span>
      )}
      {n.proximo_contato && n.situacao === "aberto" && (
        <span className={`text-xs ${atrasado ? "font-semibold text-destructive" : ""}`}>
          {atrasado ? "Contato atrasado: " : "Contato: "}
          {fmtDataHora(n.proximo_contato)}
        </span>
      )}
    </button>
  );
}
