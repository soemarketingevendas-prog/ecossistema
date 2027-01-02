import { useState, type ReactNode } from "react";

import { Cabecalho, Campo, Carregando, Escolha, Falha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { useAcesso } from "@/lib/acesso";
import { dataSP, diaSemana, fmtData, fmtDataHora, fmtHora, somarDias } from "@/lib/formato";
import { DIAS } from "@/lib/rotulos";
import { segundaDe } from "@/lib/semana";
import { useAgendaDa, useAgendaDoGrupo } from "@/modulos/crm/dados/agenda";
import { useEspelhoDoGoogle, useGoogleAgenda } from "@/modulos/crm/dados/google";
import {
  atrasadosAntesDe,
  diasDaSemana,
  linkDoLocal,
  novaPara,
  type ItemDaAgenda,
} from "@/modulos/crm/regras/agenda";
import { telasDa } from "@/modulos/crm/regras/menu";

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
  return item.concluido || item.reuniao?.cancelada_em ? `${cor} opacity-75 line-through` : cor;
}

const MEXEM = [
  "admin",
  "comercial",
  "suporte",
  "cs",
  "social_media",
  "trafego",
  "treinador",
  "gestor_crm",
] as const;
const TODAS = "todas";

/** A agenda de uma empresa: reuniões, tarefas e retornos. */
export function Agenda({ empresa }: { empresa: string }) {
  return <Semana dados={useAgendaDa(empresa)} empresa={empresa} />;
}

/** A agenda da entrada da ROTA: as reuniões da pessoa em todas as empresas dela. */
export function AgendaDoGrupo() {
  const acesso = useAcesso();
  const minhas = acesso.empresas.filter((e) =>
    telasDa(e.id, acesso).some((t) => t.tela === "agenda"),
  );
  const [onde, setOnde] = useState(TODAS);
  const dados = useAgendaDoGrupo(minhas.map((e) => e.id));
  const daEmpresa = (id: string) => dados.itens.filter((i) => i.reuniao?.empresa_id === id);
  return (
    <Semana
      dados={{ ...dados, itens: onde === TODAS ? dados.itens : daEmpresa(onde) }}
      empresa={onde === TODAS ? (minhas.length === 1 ? minhas[0]!.id : null) : onde}
      empresas={minhas}
      itensDa={daEmpresa}
      filtro={
        minhas.length > 1 && (
          <Campo rotulo="Empresa" className="w-full sm:w-64">
            <Escolha
              rotulo="Empresa"
              value={onde}
              onChange={setOnde}
              opcoes={[{ v: TODAS, l: "Todas" }, ...minhas.map((e) => ({ v: e.id, l: e.nome }))]}
            />
          </Campo>
        )
      }
    />
  );
}

function Semana({
  dados,
  empresa,
  empresas,
  itensDa,
  filtro,
}: {
  dados: ReturnType<typeof useAgendaDa>;
  /** A empresa da tela. No grupo, a escolhida no filtro; sem escolha, a tela pergunta ao criar. */
  empresa: string | null;
  /** Só no grupo: as empresas da pessoa. */
  empresas?: { id: string; nome: string }[];
  itensDa?: (empresa: string) => ItemDaAgenda[];
  filtro?: ReactNode;
}) {
  const { pode, email } = useAcesso();
  const { itens, veTodos, vendedores, carregando, erro } = dados;
  const mexeEm = (id: string) => pode(id, ...MEXEM);
  const nomeDa = (id?: string) => empresas?.find((e) => e.id === id)?.nome;
  const [novoEm, setNovoEm] = useState<string | null>(null);
  const [perguntar, setPerguntar] = useState(false);
  const hoje = dataSP(new Date());
  const [de, setDe] = useState(() => segundaDe(hoje));
  const [vendedor, setVendedor] = useState("todos");
  const [aberto, setAberto] = useState<ItemDaAgenda | null>(null);
  const podeMexer = empresas ? empresas.some((e) => mexeEm(e.id)) : !!empresa && mexeEm(empresa);
  const doAberto = aberto?.reuniao?.empresa_id ?? empresa;

  const visiveis =
    veTodos && vendedor !== "todos" ? itens.filter((i) => i.responsavel === vendedor) : itens;
  const atrasados = atrasadosAntesDe(visiveis, de);
  const dias = diasDaSemana(visiveis, de);
  const google = useGoogleAgenda();
  // A reunião que também está no Google da pessoa aparece uma vez só.
  const doGoogle = useEspelhoDoGoogle(de, !!google.conta).filter(
    (g) =>
      !visiveis.some(
        (i) =>
          i.titulo === g.titulo && new Date(i.inicio).getTime() === new Date(g.inicio).getTime(),
      ),
  );

  return (
    <div>
      <Cabecalho
        titulo="Agenda"
        descricao={
          empresas
            ? "As suas reuniões da semana, em todas as empresas."
            : "Reuniões, tarefas e próximos contatos da semana."
        }
      >
        {google.conta ? (
          <span className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            Google Agenda: {google.conta}
            <Button variant="ghost" size="sm" onClick={() => void google.desligar()}>
              Desligar
            </Button>
          </span>
        ) : (
          google.configurado && (
            <Button variant="outline" onClick={() => void google.ligar()}>
              Ligar Google Agenda
            </Button>
          )
        )}
        {podeMexer && (
          <Button onClick={() => (empresa ? setNovoEm(empresa) : setPerguntar(true))}>
            Novo compromisso
          </Button>
        )}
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

        {filtro}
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
                  <CartaoItem
                    key={item.chave}
                    item={item}
                    mostrarData
                    nova={novaPara(item.reuniao, email)}
                    empresa={nomeDa(item.reuniao?.empresa_id)}
                    aoAbrir={setAberto}
                  />
                ))}
              </div>
            </section>
          )}

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {dias.map(({ dia, itens: doDia }) => {
              const ehHoje = dia === hoje;
              const espelho = doGoogle.filter((g) => dataSP(new Date(g.inicio)) === dia);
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
                  {doDia.length + espelho.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Nada marcado</p>
                  ) : (
                    <div className="grid gap-1.5">
                      {doDia.map((item) => (
                        <CartaoItem
                          key={item.chave}
                          item={item}
                          nova={novaPara(item.reuniao, email)}
                          empresa={nomeDa(item.reuniao?.empresa_id)}
                          aoAbrir={setAberto}
                        />
                      ))}
                      {espelho.map((g) => {
                        const link = linkDoLocal(g.link);
                        const texto = (
                          <>
                            <span className="block font-semibold">
                              {g.diaInteiro ? "Dia inteiro" : fmtHora(new Date(g.inicio))} Do Google
                            </span>
                            <span className="block [overflow-wrap:anywhere] font-medium">
                              {g.titulo}
                            </span>
                          </>
                        );
                        const estilo =
                          "block rounded-md border border-dashed border-border px-2 py-1.5 text-xs text-muted-foreground";
                        return link ? (
                          <a
                            key={g.id}
                            href={link}
                            target="_blank"
                            rel="noreferrer"
                            className={`${estilo} hover:border-foreground/50`}
                          >
                            {texto}
                          </a>
                        ) : (
                          <div key={g.id} className={estilo}>
                            {texto}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {perguntar && (
        <Janela
          titulo="Em qual empresa?"
          descricao="Escolha a empresa do novo compromisso."
          fechar={() => setPerguntar(false)}
        >
          <div className="grid gap-2">
            {(empresas ?? [])
              .filter((e) => mexeEm(e.id))
              .map((e) => (
                <Button
                  key={e.id}
                  variant="outline"
                  onClick={() => {
                    setPerguntar(false);
                    setNovoEm(e.id);
                  }}
                >
                  {e.nome}
                </Button>
              ))}
          </div>
        </Janela>
      )}
      {novoEm && (
        <NovoCompromisso
          empresa={novoEm}
          itens={itensDa ? itensDa(novoEm) : itens}
          vendedores={vendedores}
          veTodos={veTodos}
          fechar={() => setNovoEm(null)}
        />
      )}
      {aberto && doAberto && (
        <EditarCompromisso
          key={aberto.chave}
          empresa={doAberto}
          item={aberto}
          itens={itensDa ? itensDa(doAberto) : itens}
          vendedores={vendedores}
          veTodos={veTodos}
          podeMudar={mexeEm(doAberto)}
          fechar={() => setAberto(null)}
        />
      )}
    </div>
  );
}

function CartaoItem({
  item,
  mostrarData = false,
  nova = false,
  empresa,
  aoAbrir,
}: {
  item: ItemDaAgenda;
  mostrarData?: boolean;
  /** A pessoa foi incluída e ainda não abriu. */
  nova?: boolean;
  /** Nome da empresa, na agenda do grupo. */
  empresa?: string | undefined;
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
        {item.reuniao?.cancelada_em && <span>Cancelada</span>}
        {nova && (
          <span className="rounded bg-primary px-1 text-primary-foreground no-underline">Novo</span>
        )}
      </span>
      <span className="block [overflow-wrap:anywhere] font-medium">{item.titulo}</span>
      {item.contato && item.contato.trim() !== item.titulo.trim() && (
        <span className="block [overflow-wrap:anywhere] opacity-80">{item.contato}</span>
      )}
      {empresa && <span className="block [overflow-wrap:anywhere] opacity-80">{empresa}</span>}
    </button>
  );
}
