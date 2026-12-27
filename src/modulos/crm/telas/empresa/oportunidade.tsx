import { Link } from "@tanstack/react-router";
import { MessageCircle, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Campo, Dado, Escolha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAcesso } from "@/lib/acesso";
import { deInputLocal, fmtDataHora, paraInputLocal } from "@/lib/formato";
import { haQuantoTempo } from "@/lib/semana";
import {
  banco,
  useCamposDa,
  useConversasDa,
  useFunisDa,
  useGravar,
  type Negocio,
} from "@/modulos/crm/dados/empresa";
import { lerReais, PRIORIDADES, soCadastrados } from "@/modulos/crm/regras/oportunidade";

import { EditorDeEtiquetas } from "./comum";
import { useLigar } from "./chamada";
import { useMudarEtapa } from "./mudar-etapa";
import {
  ChecklistDoCard,
  EntradaDoCampo,
  HistoricoDoCard,
  OutroFunil,
  ProdutosDoCard,
  ResponsavelDoCard,
  TarefasDoCard,
} from "./partes-do-card";
import { QuemCuida } from "./responsaveis";

export function usePodeMudar(empresa: string) {
  const { email, pode } = useAcesso();
  return (n: { responsavel: string | null }) =>
    pode(empresa, "admin", "gestor_comercial", "suporte") ||
    (pode(empresa, "comercial") && n.responsavel === email);
}

/** Os dados da venda. Aparece na ficha do pipeline e ao lado da conversa. */
export function Oportunidade({ empresa, negocio: n }: { empresa: string; negocio: Negocio }) {
  const { pode } = useAcesso();
  const funis = useFunisDa(empresa);
  const { mudar, janela } = useMudarEtapa(empresa);
  const podeMudar = usePodeMudar(empresa)(n);
  // Tarefa ligada ao card: os cargos de setor o banco recusa.
  const podeCriarTarefa = pode(empresa, "admin", "comercial", "suporte", "financeiro");
  const funil = funis.data?.find((f) => f.id === n.funil_id);
  const etapas = funil?.etapas ?? [];

  return (
    <div className="grid gap-4">
      <Campo rotulo="Etapa">
        <Escolha
          rotulo="Etapa"
          disabled={!podeMudar}
          value={n.etapa_id}
          onChange={(id) => {
            const destino = etapas.find((e) => e.id === id);
            if (destino) mudar(n, destino);
          }}
          opcoes={etapas
            .filter((e) => !e.automatica || e.id === n.etapa_id)
            .map((e) => ({ v: e.id, l: e.nome }))}
        />
      </Campo>
      {n.situacao === "ganho" && <QuemCuida empresa={empresa} negocio={n} podeMudar={podeMudar} />}
      {n.motivo_perda && <Dado rotulo="Motivo da perda">{n.motivo_perda}</Dado>}
      <ChecklistDoCard
        empresa={empresa}
        negocio={n}
        podeMudar={podeMudar}
        itens={funil?.checklist ?? []}
      />
      <Tabs defaultValue="dados">
        <TabsList className="h-auto w-full flex-wrap">
          <TabsTrigger value="dados">Dados</TabsTrigger>
          <TabsTrigger value="produtos">Produtos</TabsTrigger>
          <TabsTrigger value="tarefas">Tarefas</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="dados" className="mt-4 grid gap-4">
          <Dados empresa={empresa} negocio={n} podeMudar={podeMudar} />
        </TabsContent>
        <TabsContent value="produtos" className="mt-4">
          <ProdutosDoCard empresa={empresa} negocio={n} podeMudar={podeMudar} />
        </TabsContent>
        <TabsContent value="tarefas" className="mt-4">
          <TarefasDoCard empresa={empresa} negocio={n} podeCriar={podeCriarTarefa} />
        </TabsContent>
        <TabsContent value="historico" className="mt-4">
          <HistoricoDoCard empresa={empresa} negocio={n} podeMudar={podeMudar} />
        </TabsContent>
      </Tabs>
      {janela}
    </div>
  );
}

function Dados({
  empresa,
  negocio: n,
  podeMudar,
}: {
  empresa: string;
  negocio: Negocio;
  podeMudar: boolean;
}) {
  const gravar = useGravar(empresa);
  const proprios = useCamposDa(empresa);
  const comProdutos = n.negocio_produtos.length > 0;
  // Só o que a pessoa mexeu. O resto segue o banco e não é regravado por cima de um colega.
  const [mudou, setMudou] = useState<{
    titulo?: string;
    prioridade?: string;
    valor?: string;
    proximo?: string;
    campos?: Record<string, string>;
  }>({});
  const mudar = (parte: typeof mudou) => setMudou((antes) => ({ ...antes, ...parte }));
  const titulo = mudou.titulo ?? n.titulo;
  const valor = (comProdutos ? undefined : mudou.valor) ?? String(n.valor).replace(".", ",");
  const campos: Record<string, string> = {
    ...Object.fromEntries(Object.entries(n.campos).map(([k, v]) => [k, String(v ?? "")])),
    ...mudou.campos,
  };

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () =>
        banco
          .from("negocios")
          .update({
            ...(mudou.titulo !== undefined && { titulo: titulo.trim() }),
            ...(mudou.prioridade !== undefined && { prioridade: mudou.prioridade }),
            ...(mudou.proximo !== undefined && { proximo_contato: deInputLocal(mudou.proximo) }),
            ...(mudou.campos && { campos: soCadastrados(campos, proprios.data ?? []) }),
            ...(mudou.valor !== undefined && !comProdutos && { valor: lerReais(valor) }),
          })
          .eq("id", n.id)
          .select("id"),
      "Oportunidade salva.",
    );
    if (ok) setMudou({});
  }
  return (
    <>
      <form onSubmit={salvar} className="grid gap-3">
        <Campo rotulo="Título">
          <Input
            aria-label="Título"
            maxLength={120}
            disabled={!podeMudar}
            value={titulo}
            onChange={(e) => mudar({ titulo: e.target.value })}
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Prioridade">
            <Escolha
              rotulo="Prioridade"
              disabled={!podeMudar}
              value={mudou.prioridade ?? n.prioridade}
              onChange={(prioridade) => mudar({ prioridade })}
              opcoes={[...PRIORIDADES]}
            />
          </Campo>
          <Campo rotulo="Valor (R$)">
            <Input
              aria-label="Valor (R$)"
              inputMode="decimal"
              disabled={!podeMudar || comProdutos}
              title={comProdutos ? "É a soma dos produtos" : undefined}
              value={valor}
              onChange={(e) => mudar({ valor: e.target.value })}
            />
          </Campo>
        </div>
        <Campo rotulo="Próximo contato">
          <Input
            type="datetime-local"
            aria-label="Próximo contato"
            disabled={!podeMudar}
            value={mudou.proximo ?? paraInputLocal(n.proximo_contato)}
            onChange={(e) => mudar({ proximo: e.target.value })}
          />
        </Campo>
        {(proprios.data ?? []).map((c) => (
          <EntradaDoCampo
            key={c.id}
            campo={c}
            disabled={!podeMudar}
            valor={campos[c.chave] ?? ""}
            mudar={(v) => mudar({ campos: { ...mudou.campos, [c.chave]: v } })}
          />
        ))}
        {podeMudar && (
          <Button
            type="submit"
            variant="outline"
            disabled={Object.keys(mudou).length === 0 || !titulo.trim() || !(lerReais(valor) >= 0)}
          >
            Salvar
          </Button>
        )}
      </form>
      <dl className="grid grid-cols-2 gap-3">
        <Dado rotulo="Telefone">{n.contato.telefone ?? "—"}</Dado>
        <Dado rotulo="Cidade">{n.contato.cidade ?? "—"}</Dado>
        <Dado rotulo="Origem">{n.contato.origem ?? "—"}</Dado>
        <Dado rotulo="Nesta etapa">{haQuantoTempo(n.etapa_desde)}</Dado>
      </dl>
      <ResponsavelDoCard empresa={empresa} negocio={n} />
      <div className="grid gap-1.5">
        <p className="text-sm font-medium">Etiquetas</p>
        <EditorDeEtiquetas empresa={empresa} contato={n.contato} editar={podeMudar} />
      </div>
      {podeMudar && <OutroFunil empresa={empresa} negocio={n} />}
    </>
  );
}

export function FichaDaOportunidade({
  empresa,
  negocio,
  fechar,
}: {
  empresa: string;
  negocio: Negocio;
  fechar: () => void;
}) {
  const { pode, temModulo } = useAcesso();
  const ligar = useLigar();
  const comConversas = temModulo(empresa, "conversas");
  const conversas = useConversasDa(empresa, comConversas);
  const conversa = conversas.data?.find((c) => c.contato_id === negocio.contato_id);
  const podeLigar = pode(empresa, "admin", "comercial", "suporte", "financeiro");
  return (
    <Janela
      titulo={negocio.contato.nome}
      descricao={`Chegou em ${fmtDataHora(negocio.criado_em)}`}
      fechar={fechar}
    >
      {comConversas && (conversa || (podeLigar && negocio.contato.telefone)) && (
        <div className="flex flex-wrap gap-2">
          {conversa && (
            <Button asChild variant="outline">
              <Link
                to="/marca/$marcaId/$tela"
                params={{ marcaId: empresa, tela: "inbox" }}
                search={{ conversa: conversa.id }}
              >
                <MessageCircle className="size-4" /> Abrir conversa
              </Link>
            </Button>
          )}
          {podeLigar && negocio.contato.telefone && (
            <Button
              variant="outline"
              onClick={() => {
                fechar();
                void ligar(negocio.contato_id);
              }}
            >
              <Phone className="size-4" /> Ligar
            </Button>
          )}
        </div>
      )}
      <Oportunidade empresa={empresa} negocio={negocio} />
    </Janela>
  );
}
