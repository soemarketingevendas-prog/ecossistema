import { Check, Circle } from "lucide-react";
import { useState } from "react";

import { Carregando, Cartao, Falha } from "@/components/base";
import { Button } from "@/components/ui/button";
import { useAcesso } from "@/lib/acesso";
import { cn } from "@/lib/utils";
import { useQuadro } from "@/modulos/base/dados/inicio";
import {
  NOME_DEPTO,
  empresasDo,
  soMeu,
  soTotais,
  type Depto,
  type Numero,
} from "@/modulos/base/regras/inicio";

const POR_PAGINA = 50;

export function QuadroDepto({
  depto,
  escolhida,
  dias,
}: {
  depto: Depto;
  escolhida: string | null;
  dias: number;
}) {
  const acesso = useAcesso();
  const q = useQuadro(depto, escolhida, dias);
  const chave = `${escolhida ?? ""}:${dias}`;
  const [selecao, setSelecao] = useState<{ id: string; chave: string; limite: number } | null>(
    null,
  );
  const aberto = selecao?.chave === chave ? selecao : null;

  const tituloId = `depto-${depto}`;
  // Marketing também: a origem sai dos mesmos leads.
  const soMinhas =
    depto === "comercial" || depto === "marketing"
      ? empresasDo(depto, acesso, escolhida).filter(
          (e) => soMeu(e.id, acesso) && !soTotais(depto, e.id, acesso),
        )
      : [];
  const fora = q.data?.fora ?? [];
  const apenasTotais = Boolean(q.data?.numeros.some((n) => n.valor !== null && n.itens === null));

  function alternar(id: string) {
    setSelecao((atual) =>
      atual && atual.chave === chave && atual.id === id ? null : { id, chave, limite: POR_PAGINA },
    );
  }

  function mostrarMais() {
    setSelecao((atual) => (atual ? { ...atual, limite: atual.limite + POR_PAGINA } : null));
  }

  const numeroAberto =
    aberto && q.data
      ? q.data.numeros.find((n) => n.id === aberto.id && n.valor !== null && n.itens !== null)
      : undefined;
  const itensAbertos = numeroAberto?.itens ?? null;
  const blocosBarras = q.data ? q.data.barras.filter((b) => b.linhas.length > 0) : [];

  return (
    <section aria-labelledby={tituloId} className="grid gap-3">
      <div className="min-w-0">
        <h2 id={tituloId} className="text-lg font-semibold">
          {NOME_DEPTO[depto]}
        </h2>
        {soMinhas.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Só os seus leads e vendas em {soMinhas.map((e) => e.nome).join(", ")}.
          </p>
        )}
        {fora.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Ainda não ligadas, fora da soma: {fora.join(", ")}.
          </p>
        )}
        {apenasTotais && (
          <p className="text-sm text-muted-foreground">Você vê só o total, sem dados de cliente.</p>
        )}
      </div>

      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {q.data.numeros.map((n) => {
              const clicavel = n.valor !== null && n.itens !== null;
              const estaAberto = aberto?.id === n.id;
              if (clicavel) {
                return (
                  <button
                    key={n.id}
                    type="button"
                    aria-expanded={estaAberto}
                    onClick={() => alternar(n.id)}
                    className={cn(
                      "flex min-w-0 cursor-pointer flex-col items-start rounded-lg border bg-card p-3 text-left transition-colors hover:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden sm:p-4",
                      estaAberto && "border-primary ring-1 ring-primary",
                    )}
                  >
                    <ConteudoNumero n={n} />
                  </button>
                );
              }
              return (
                <div
                  key={n.id}
                  className="flex min-w-0 flex-col items-start rounded-lg border bg-card p-3 sm:p-4"
                >
                  <ConteudoNumero n={n} />
                </div>
              );
            })}
          </div>

          {numeroAberto && itensAbertos && aberto && (
            <Cartao>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold break-words">{numeroAberto.nome}</h3>
                <button
                  type="button"
                  onClick={() => setSelecao(null)}
                  className="cursor-pointer text-xs text-muted-foreground underline hover:text-foreground"
                >
                  Fechar
                </button>
              </div>
              {itensAbertos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nada por aqui.</p>
              ) : (
                <>
                  <ul className="divide-y">
                    {itensAbertos.slice(0, aberto.limite).map((item, i) => (
                      <li
                        key={`${item.titulo}-${item.quando}-${i}`}
                        className="flex flex-col gap-0.5 py-2 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                      >
                        <div className="min-w-0">
                          <p className="font-medium break-words">{item.titulo}</p>
                          {item.detalhe && (
                            <p className="text-xs text-muted-foreground break-words">
                              {item.detalhe}
                            </p>
                          )}
                        </div>
                        {item.quando && (
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                            {item.quando}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  {itensAbertos.length > aberto.limite && (
                    <div className="mt-3">
                      <Button type="button" variant="outline" size="sm" onClick={mostrarMais}>
                        Mostrar mais
                      </Button>
                    </div>
                  )}
                </>
              )}
            </Cartao>
          )}

          {blocosBarras.length > 0 && (
            <div
              className={cn("grid grid-cols-1 gap-3", blocosBarras.length > 1 && "lg:grid-cols-2")}
            >
              {blocosBarras.map((b) => {
                const maior = Math.max(1, ...b.linhas.map((l) => l.total));
                return (
                  <Cartao key={b.titulo}>
                    <h3 className="mb-3 text-sm font-semibold break-words">{b.titulo}</h3>
                    <ul className="grid gap-2 text-sm">
                      {b.linhas.map((l) => (
                        <li
                          key={l.nome}
                          className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
                        >
                          <span className="truncate" title={l.nome}>
                            {l.nome}
                          </span>
                          <span
                            aria-hidden
                            className="h-3 rounded-r bg-chart-2"
                            style={{ width: `${(l.total / maior) * 100}%` }}
                          />
                          <span className="text-right whitespace-nowrap tabular-nums">
                            {l.texto}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Cartao>
                );
              })}
            </div>
          )}

          {q.data.clientes && q.data.clientes.length > 0 && (
            <Cartao>
              <h3 className="mb-3 text-sm font-semibold">Empresas clientes</h3>
              <ul className="divide-y">
                {q.data.clientes.map((c) => (
                  <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-medium break-words">{c.nome}</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {c.passos.map((p) => (
                        <li
                          key={p.nome}
                          className={cn(
                            "inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
                            p.feito
                              ? "border-border bg-accent text-accent-foreground"
                              : "border-dashed border-border bg-card text-muted-foreground",
                          )}
                        >
                          {p.feito ? (
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          )}
                          <span className="break-words">
                            {p.nome}: {p.feito ? "feito" : "falta"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
        </div>
      )}
    </section>
  );
}

function ConteudoNumero({ n }: { n: Numero }) {
  return (
    <>
      <span className="text-sm text-muted-foreground break-words">{n.nome}</span>
      {n.valor === null ? (
        <span className="mt-1 text-sm font-medium text-muted-foreground">Ainda não ligado</span>
      ) : (
        <span className="mt-1 text-xl font-semibold break-words tabular-nums sm:text-2xl">
          {n.valor}
        </span>
      )}
      {n.nota && <span className="mt-1 text-xs text-muted-foreground break-words">{n.nota}</span>}
    </>
  );
}
