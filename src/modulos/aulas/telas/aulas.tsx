import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Cabecalho, Carregando, Falha, SemPermissao, Vazio } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { fmtDataHora, fmtHora } from "@/lib/formato";
import { ROTULO_AULA, ROTULO_REPASSE, VIA, rotulo } from "@/lib/rotulos";
import { useRecarregarOperacao } from "@/modulos/aulas/dados/pacotes";
import { usePedidos, useRegrasAula, type Pedido } from "@/modulos/aulas/dados/remarcacao";
import {
  consomeAoCancelar,
  grupoDaAula,
  situacaoDaAula,
  type Grupo,
  type RegrasAula,
} from "@/modulos/aulas/regras/aulas";
import { PedidoPendente } from "@/modulos/aulas/telas/pedido-remarcacao";
import { RegrasCancelamento } from "@/modulos/aulas/telas/regras-cancelamento";

async function lerAulas() {
  const { data, error } = await supabase
    .from("aulas")
    .select(
      `id,inicio,fim,local,status,motivo,excecao_por,
       contato:contatos(nome),instrutor:instrutores(nome),validacoes(lado,aconteceu,observacao,criado_em),
       repasse_itens(repasse:repasses(status))`,
    )
    .order("inicio", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data;
}
type Aula = Awaited<ReturnType<typeof lerAulas>>[number];

const GRUPOS: [Grupo, string, string][] = [
  ["resolver", "Para resolver", "Nada para resolver agora."],
  [
    "proximas",
    "Próximas",
    "Nenhuma aula marcada. Marque pela tela Vendas ou pela agenda do instrutor.",
  ],
  ["encerradas", "Encerradas", "Nenhuma aula encerrada ainda."],
];

type Acao = {
  tipo: "cancelar" | "justificativa" | "falta_aluno" | "falta_instrutor" | "concluida";
  aula: Aula;
};

export function Aulas() {
  const { pode } = useAcesso();
  if (!pode(VIA, "admin", "comercial", "suporte", "financeiro")) return <SemPermissao />;
  return <Tela />;
}

function Tela() {
  const { pode } = useAcesso();
  const [acao, setAcao] = useState<Acao | null>(null);
  const [editar, setEditar] = useState(false);
  const q = useQuery({ queryKey: ["aulas", "equipe"], queryFn: lerAulas });
  const regras = useRegrasAula();
  const pedidos = usePedidos();
  const agora = new Date();
  const pedidoDa = (a: Aula) =>
    grupoDaAula(a, agora) === "proximas"
      ? pedidos.data?.find((p) => p.aula_id === a.id && p.situacao === "pendente")
      : undefined;
  const esperando = (q.data ?? []).filter(pedidoDa).length;
  return (
    <div>
      <Cabecalho
        titulo="Aulas e validação"
        descricao="A aula só entra no repasse quando o aluno e o instrutor validam."
      />
      {regras.data && pode(VIA, "admin") && (
        <Button variant="outline" className="mb-4" onClick={() => setEditar(true)}>
          Regras de cancelamento
        </Button>
      )}
      {editar && regras.data && (
        <RegrasCancelamento atuais={regras.data} fechar={() => setEditar(false)} />
      )}
      {esperando > 0 && (
        <p role="status" className="mb-4 text-sm font-medium">
          {esperando === 1
            ? "1 aluno pediu outro horário. Veja em Próximas."
            : `${esperando} alunos pediram outro horário. Veja em Próximas.`}
        </p>
      )}
      {q.isPending || regras.isPending || pedidos.isPending ? (
        <Carregando />
      ) : q.isError || regras.isError || pedidos.isError ? (
        <Falha erro={q.error ?? regras.error ?? pedidos.error} />
      ) : (
        <Tabs defaultValue="resolver">
          <TabsList className="h-auto flex-wrap justify-start">
            {GRUPOS.map(([g, nome]) => (
              <TabsTrigger key={g} value={g}>
                {nome} ({q.data.filter((a) => grupoDaAula(a, agora) === g).length})
              </TabsTrigger>
            ))}
          </TabsList>
          {GRUPOS.map(([g, , vazio]) => {
            const itens = q.data.filter((a) => grupoDaAula(a, agora) === g);
            if (g === "proximas") itens.reverse();
            return (
              <TabsContent key={g} value={g} className="mt-4">
                {itens.length === 0 ? (
                  <Vazio>{vazio}</Vazio>
                ) : (
                  <ul className="grid gap-2">
                    {itens.map((a) => (
                      <Linha
                        key={a.id}
                        a={a}
                        pedido={pedidoDa(a)}
                        agora={agora}
                        equipe={pode(VIA, "admin", "suporte")}
                        admin={pode(VIA, "admin")}
                        verValidacao={pode(VIA, "admin", "suporte", "financeiro")}
                        agir={(tipo) => setAcao({ tipo, aula: a })}
                      />
                    ))}
                  </ul>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      )}
      {acao && regras.data && (
        <Janelas
          key={`${acao.tipo}-${acao.aula.id}`}
          acao={acao}
          regras={regras.data}
          fechar={() => setAcao(null)}
        />
      )}
    </div>
  );
}

function Linha({
  a,
  pedido,
  agora,
  equipe,
  admin,
  verValidacao,
  agir,
}: {
  a: Aula;
  pedido: Pedido | undefined;
  agora: Date;
  equipe: boolean;
  admin: boolean;
  verValidacao: boolean;
  agir: (t: Acao["tipo"]) => void;
}) {
  const terminou = new Date(a.fim) <= agora;
  const aviso = verValidacao
    ? situacaoDaAula(
        a,
        a.validacoes.map((v) => v.lado),
        agora,
      )
    : a.status === "agendada" || a.status === "divergente"
      ? situacaoDaAula(a, [], agora)
      : null;
  const cancela =
    a.status === "agendada" || (a.status === "confirmada" && new Date(a.inicio) > agora);
  const decide =
    terminou && ["confirmada", "aguardando_validacao", "divergente"].includes(a.status);
  return (
    <li className="grid gap-3 rounded-lg border bg-card p-4 text-sm lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-medium">{a.contato?.nome ?? "Aluno"}</span>
          <Badge variant={a.status === "divergente" ? "destructive" : "secondary"}>
            {rotulo(ROTULO_AULA, a.status)}
          </Badge>
          {a.repasse_itens?.repasse?.status === "pago" && <Badge>{ROTULO_REPASSE["pago"]}</Badge>}
        </div>
        <p className="text-muted-foreground">
          {fmtDataHora(a.inicio)} às {fmtHora(new Date(a.fim))}, com{" "}
          {a.instrutor?.nome ?? "o instrutor"}
        </p>
        <p className="text-muted-foreground">{a.local}</p>
        {aviso && <p className="mt-1 font-medium">{aviso}</p>}
        {a.validacoes
          .filter((v) => !v.aconteceu || v.observacao)
          .map((v) => (
            <p key={v.lado} className="mt-1">
              {v.lado === "aluno" ? "Aluno" : "Instrutor"}:{" "}
              {v.aconteceu ? "a aula aconteceu" : "a aula não aconteceu"}
              {v.observacao ? `. ${v.observacao}` : ""}
            </p>
          ))}
        {a.motivo && <p className="mt-1">Motivo: {a.motivo}</p>}
        {a.excecao_por && <p className="mt-1">Exceção aprovada por {a.excecao_por}</p>}
        {pedido && equipe && (
          <div className="mt-2">
            <PedidoPendente pedido={pedido} decide />
          </div>
        )}
      </div>
      {equipe && a.status === "cancelada_tardia" && (
        <Button variant="outline" onClick={() => agir("justificativa")}>
          Aceitar justificativa
        </Button>
      )}
      {equipe && (cancela || decide) && (
        <div className="flex flex-wrap gap-2">
          {cancela && (
            <Button variant="outline" onClick={() => agir("cancelar")}>
              Cancelar aula
            </Button>
          )}
          {decide && (
            <>
              <Button variant="outline" onClick={() => agir("falta_aluno")}>
                Aluno faltou
              </Button>
              <Button variant="outline" onClick={() => agir("falta_instrutor")}>
                Instrutor faltou
              </Button>
            </>
          )}
          {decide && admin && a.status === "divergente" && (
            <Button onClick={() => agir("concluida")}>A aula aconteceu</Button>
          )}
        </div>
      )}
    </li>
  );
}

const DECISAO = {
  falta_aluno: ["Aluno faltou", "A aula sai do saldo do aluno e não entra no repasse."],
  falta_instrutor: [
    "Instrutor faltou",
    "A aula volta para o saldo do aluno e não entra no repasse.",
  ],
  concluida: ["A aula aconteceu", "A aula sai do saldo do aluno e entra no próximo repasse."],
} as const;

function Janelas({
  acao: { tipo, aula },
  regras,
  fechar,
}: {
  acao: Acao;
  regras: RegrasAula;
  fechar: () => void;
}) {
  const recarregar = useRecarregarOperacao();
  const [excecao, setExcecao] = useState(false);
  if (tipo === "justificativa") {
    return (
      <Confirmar
        titulo="Aceitar justificativa"
        descricao={`Motivo do aluno: ${aula.motivo ?? "não informado"}. A aula volta para o saldo. Fica registrado no seu nome.`}
        botao="Devolver a aula"
        fechar={fechar}
        aoConfirmar={async () => {
          const ok = await executar(
            () => supabase.rpc("aceitar_justificativa", { p_aula: aula.id }),
            "Aula devolvida ao saldo.",
          );
          if (ok) await recarregar();
          return ok;
        }}
      />
    );
  }
  if (tipo === "cancelar") {
    const consome = consomeAoCancelar(aula, regras);
    return (
      <Confirmar
        titulo="Cancelar aula"
        descricao={
          consome
            ? `O prazo de ${regras.prazo_cancelar_horas} horas passou, então a aula sai do saldo do aluno.`
            : "A aula volta para o saldo do aluno."
        }
        campo="Motivo"
        botao="Cancelar aula"
        fechar={fechar}
        aoConfirmar={async (texto) => {
          const ok = await executar(
            () =>
              supabase.rpc("cancelar_aula", {
                p_aula: aula.id,
                p_motivo: texto,
                p_excecao: excecao,
              }),
            "Aula cancelada.",
          );
          if (ok) await recarregar();
          return ok;
        }}
      >
        {consome && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={excecao} onCheckedChange={(v) => setExcecao(v === true)} />
            Abrir exceção e devolver a aula. Fica registrado no seu nome.
          </label>
        )}
      </Confirmar>
    );
  }
  const [titulo, descricao] = DECISAO[tipo];
  return (
    <Confirmar
      titulo={titulo}
      descricao={descricao}
      campo="Motivo"
      botao="Registrar"
      fechar={fechar}
      aoConfirmar={async (texto) => {
        const ok = await executar(
          () =>
            supabase.rpc("registrar_ocorrencia", {
              p_aula: aula.id,
              p_status: tipo,
              p_motivo: texto,
            }),
          "Decisão registrada.",
        );
        if (ok) await recarregar();
        return ok;
      }}
    />
  );
}
