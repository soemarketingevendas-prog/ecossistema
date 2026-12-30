import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Campo, Carregando, Cartao, Falha, Vazio } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { fmtDataHora } from "@/lib/formato";
import { situacaoDa, type Entrada } from "@/modulos/base/regras/entrada-no-cliente";
import { banco } from "@/modulos/crm/dados/empresa";

function useLer<T>(funcao: string, p: object, chave: unknown[]) {
  const { email } = useAcesso();
  return useQuery({
    queryKey: ["entradas", funcao, email, ...chave],
    queryFn: async () => {
      const { data, error } = await banco.rpc(funcao, p);
      if (error) throw error;
      return data as T;
    },
  });
}

function useGravar() {
  const qc = useQueryClient();
  return async (funcao: string, p: object, ok: string) => {
    const deu = await executar(() => banco.rpc(funcao, p), ok);
    await Promise.all(
      [["entradas"], ["meu-acesso"]].map((queryKey) => qc.invalidateQueries({ queryKey })),
    );
    return deu;
  };
}

/** No lugar das telas do cliente, para quem é do grupo e ainda não deu o motivo (banco/66). */
export function PortaDoCliente({ empresa }: { empresa: string }) {
  const nome = useAcesso().empresas.find((e) => e.id === empresa)?.nome ?? "cliente";
  const situacao = useLer<string | null>("minha_entrada", { p_empresa: empresa }, [empresa]);
  const gravar = useGravar();
  const [motivo, setMotivo] = useState("");
  const [gravando, setGravando] = useState(false);
  const valido = motivo.trim().length >= 5;

  async function enviar(funcao: "entrar_no_cliente" | "pedir_entrada", ok: string) {
    setGravando(true);
    if (await gravar(funcao, { p_empresa: empresa, p_motivo: motivo }, ok)) setMotivo("");
    setGravando(false);
  }
  function entrar(e: FormEvent) {
    e.preventDefault();
    void enviar("entrar_no_cliente", "Entrada registrada.");
  }

  return (
    <Cartao className="mx-auto max-w-xl">
      <h1 className="text-lg font-semibold break-words">Entrar no CRM de {nome}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Diga o motivo. A entrada vale 24 horas e fica registrada com o seu nome.
      </p>
      {situacao.data === "pendente" && (
        <p className="mt-3 rounded-md border p-3 text-sm">
          Seu pedido está aguardando a resposta do cliente.{" "}
          <button type="button" className="underline" onClick={() => void situacao.refetch()}>
            Conferir agora
          </button>
        </p>
      )}
      {situacao.data === "negada" && (
        <p className="mt-3 rounded-md border p-3 text-sm">O cliente negou o seu último pedido.</p>
      )}
      <form onSubmit={entrar} className="mt-4 grid gap-4">
        <Campo rotulo="Motivo">
          <Textarea
            aria-label="Motivo"
            required
            minLength={5}
            maxLength={500}
            rows={3}
            placeholder="Ex.: ajustar o chatbot a pedido do cliente"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </Campo>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!valido || gravando}>
            Entrar agora
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!valido || gravando || situacao.data === "pendente"}
            onClick={() => void enviar("pedir_entrada", "Pedido enviado ao cliente.")}
          >
            Pedir autorização
          </Button>
        </div>
      </form>
    </Cartao>
  );
}

/** Para a direção do cliente, acima das telas do CRM: só aparece enquanto há pedido esperando. */
export function PedidosDeAcesso({ empresa }: { empresa: string }) {
  const pedidos = useLer<Entrada[]>("pedidos_de_entrada", { p_empresa: empresa }, [empresa]);
  const gravar = useGravar();
  const lista = pedidos.data ?? [];
  const pendentes = lista.filter((p) => p.situacao === "pendente");
  const antigos = lista.filter((p) => p.situacao !== "pendente");
  if (pendentes.length === 0) return null;
  return (
    <Cartao className="mb-4 grid gap-3">
      <div>
        <h2 className="font-semibold">Pedidos de acesso do suporte</h2>
        <p className="text-sm text-muted-foreground">
          O suporte da SOE Sales pede para entrar no seu CRM. Aprovado, o acesso vale 24 horas.
        </p>
      </div>
      <ul className="grid gap-2">
        {pendentes.map((p) => (
          <li
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
          >
            <div className="min-w-0">
              <p className="break-words">{p.motivo}</p>
              <p className="text-xs break-words text-muted-foreground">
                {p.autor} · {fmtDataHora(p.criado_em)}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() =>
                  void gravar(
                    "responder_entrada",
                    { p_id: p.id, p_aprova: true },
                    "Acesso aprovado.",
                  )
                }
              >
                Aprovar
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void gravar(
                    "responder_entrada",
                    { p_id: p.id, p_aprova: false },
                    "Pedido negado.",
                  )
                }
              >
                Negar
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {antigos.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer">Pedidos anteriores ({antigos.length})</summary>
          <ul className="mt-2 grid gap-1 text-xs text-muted-foreground">
            {antigos.map((p) => (
              <li key={p.id} className="break-words">
                {fmtDataHora(p.criado_em)} · {p.autor} · {p.motivo} · {situacaoDa(p)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Cartao>
  );
}

/** Aba dos Registros do grupo. O banco decide: o Diretor do grupo recebe todas; os outros, as próprias. */
export function EntradasEmClientes({ dias, pessoa }: { dias: number; pessoa: string }) {
  const entradas = useLer<Entrada[]>("entradas_registro", { p_dias: dias }, [dias]);
  if (entradas.isPending) return <Carregando />;
  if (entradas.isError) return <Falha erro={entradas.error} />;
  const lista = entradas.data.filter((e) =>
    e.autor.toLowerCase().includes(pessoa.trim().toLowerCase()),
  );
  if (lista.length === 0) return <Vazio>Nenhuma entrada em cliente neste período.</Vazio>;
  return (
    <ul className="grid gap-2">
      {lista.map((e) => (
        <li key={e.id} className="grid gap-1 rounded-lg border bg-card p-4 text-sm">
          <p className="font-medium break-words">
            {e.autor} entrou em {e.cliente}
          </p>
          <p className="break-words">{e.motivo}</p>
          <p className="text-xs break-words text-muted-foreground">
            {[
              fmtDataHora(e.criado_em),
              e.tipo === "pedido" ? "Com pedido" : "Entrada livre",
              situacaoDa(e),
              e.respondido_por && `Respondido por ${e.respondido_por}`,
              e.vale_ate && `Vale até ${fmtDataHora(e.vale_ate)}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </li>
      ))}
    </ul>
  );
}
