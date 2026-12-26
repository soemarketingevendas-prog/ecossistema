import { useState } from "react";

import { Cabecalho, Campo, Carregando, Escolha, Falha } from "@/components/base";
import { Button } from "@/components/ui/button";
import { useAcesso } from "@/lib/acesso";
import { dataSP, diaSemana, fmtData, fmtDataHora, fmtHora, somarDias } from "@/lib/formato";
import { DIAS } from "@/lib/rotulos";
import { segundaDe } from "@/lib/semana";
import { useAgendaDa } from "@/modulos/crm/dados/agenda";
import { atrasadosAntesDe, diasDaSemana, type ItemDaAgenda } from "@/modulos/crm/regras/agenda";

import { EditarCompromisso, NovoCompromisso } from "./compromisso";

const ROTULO_TIPO: Record<ItemDaAgenda["tipo"], string> = {
  reuniao: "Reunião",
  tarefa: "Tarefa",
  contato: "Contato",
};

function estiloDoItem(item: ItemDaAgenda): string {
  const cor = item.atrasado
    ? "border-red-700 bg-red-50 text-red-950 hover:border-red-900"
    : item.tipo === "reuniao"
      ? "border-blue-600 bg-blue-50 text-blue-950 hover:border-blue-800"
      : "border-border bg-muted text-foreground hover:border-foreground/50";
  return item.concluido ? `${cor} opacity-75 line-through` : cor;
}

export function Agenda({ empresa }: { empresa: string }) {
  const { pode } = useAcesso();
  const { itens, veTodos, vendedores, carregando, erro } = useAgendaDa(empresa);
  const hoje = dataSP(new Date());
  const [de, setDe] = useState(() => segundaDe(hoje));
  const [vendedor, setVendedor] = useState("todos");
  const [novo, setNovo] = useState(false);
  const [aberto, setAberto] = useState<ItemDaAgenda | null>(null);
  const podeMexer = pode(
    empresa,
    "admin",
    "comercial",
    "suporte",
    "cs",
    "social_media",
    "trafego",
    "treinador",
    "gestor_crm",
  );

  const visiveis =
    veTodos && vendedor !== "todos" ? itens.filter((i) => i.responsavel === vendedor) : itens;
  const atrasados = atrasadosAntesDe(visiveis, de);
  const dias = diasDaSemana(visiveis, de);

  return (
    <div>
      <Cabecalho titulo="Agenda" descricao="Reuniões, tarefas e próximos contatos da semana.">
        {podeMexer && <Button onClick={() => setNovo(true)}>Novo compromisso</Button>}
      </Cabecalho>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            aria-label="Semana anterior"
            onClick={() => setDe(somarDias(de, -7))}
          >
            Anterior
          </Button>
          <Button variant="outline" onClick={() => setDe(segundaDe(dataSP(new Date())))}>
            Hoje
          </Button>
          <Button
            variant="outline"
            aria-label="Próxima semana"
            onClick={() => setDe(somarDias(de, 7))}
          >
            Próxima
          </Button>
          <span className="text-sm text-muted-foreground">
            {fmtData(de).slice(0, 5)} a {fmtData(somarDias(de, 6)).slice(0, 5)}
          </span>
        </div>

        {veTodos && (
          <Campo rotulo="Vendedor" className="w-full sm:w-64">
            <Escolha
              rotulo="Vendedor"
              value={vendedor}
              onChange={setVendedor}
              opcoes={[
                { v: "todos", l: "Todos" },
                ...vendedores.filter(Boolean).map((v) => ({ v, l: v })),
              ]}
            />
          </Campo>
        )}
      </div>

      {carregando ? (
        <Carregando />
      ) : erro ? (
        <Falha erro={erro} />
      ) : (
        <div className="grid gap-4">
          {atrasados.length > 0 && (
            <section
              aria-label="Atrasados de semanas anteriores"
              className="rounded-lg border border-red-700 bg-red-50 p-3 text-red-950"
            >
              <h2 className="mb-2 text-sm font-semibold">
                Atrasados de semanas anteriores ({atrasados.length})
              </h2>
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {atrasados.map((item) => (
                  <CartaoItem key={item.chave} item={item} mostrarData aoAbrir={setAberto} />
                ))}
              </div>
            </section>
          )}

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {dias.map(({ dia, itens: doDia }) => {
              const ehHoje = dia === hoje;
              return (
                <li
                  key={dia}
                  {...(ehHoje ? { "aria-current": "date" as const } : {})}
                  className={`min-w-0 rounded-lg border p-3 ${
                    ehHoje ? "border-2 border-primary bg-accent/40" : "bg-card"
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                    <p className="text-sm font-semibold">
                      {DIAS[diaSemana(dia)]}{" "}
                      <span className="font-normal text-muted-foreground">
                        {fmtData(dia).slice(0, 5)}
                      </span>
                    </p>
                    {ehHoje && (
                      <span className="rounded bg-primary px-1.5 py-0.5 text-xs font-medium text-primary-foreground">
                        Hoje
                      </span>
                    )}
                  </div>
                  {doDia.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Nada marcado</p>
                  ) : (
                    <div className="grid gap-1.5">
                      {doDia.map((item) => (
                        <CartaoItem key={item.chave} item={item} aoAbrir={setAberto} />
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {novo && (
        <NovoCompromisso
          empresa={empresa}
          itens={itens}
          vendedores={vendedores}
          veTodos={veTodos}
          fechar={() => setNovo(false)}
        />
      )}
      {aberto && (
        <EditarCompromisso
          key={aberto.chave}
          empresa={empresa}
          item={aberto}
          itens={itens}
          vendedores={vendedores}
          veTodos={veTodos}
          podeMudar={podeMexer}
          fechar={() => setAberto(null)}
        />
      )}
    </div>
  );
}

function CartaoItem({
  item,
  mostrarData = false,
  aoAbrir,
}: {
  item: ItemDaAgenda;
  mostrarData?: boolean;
  aoAbrir: (item: ItemDaAgenda) => void;
}) {
  const horario = mostrarData ? fmtDataHora(item.inicio) : fmtHora(new Date(item.inicio));
  const atraso = item.atrasado ? (item.tipo === "contato" ? "Atrasado" : "Atrasada") : null;
  return (
    <button
      type="button"
      onClick={() => aoAbrir(item)}
      className={`grid w-full min-w-0 gap-0.5 rounded-md border px-2 py-1.5 text-left text-xs transition-colors ${estiloDoItem(item)}`}
    >
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold">
        <span>{horario}</span>
        <span>{ROTULO_TIPO[item.tipo]}</span>
        {atraso && <span>{atraso}</span>}
      </span>
      <span className="block [overflow-wrap:anywhere] font-medium">{item.titulo}</span>
      {item.contato && item.contato.trim() !== item.titulo.trim() && (
        <span className="block [overflow-wrap:anywhere] opacity-80">{item.contato}</span>
      )}
    </button>
  );
}
