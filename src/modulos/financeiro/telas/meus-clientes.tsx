import { useState } from "react";

import {
  Cabecalho,
  Carregando,
  Cartao,
  Dado,
  Escolha,
  Falha,
  SemPermissao,
  Vazio,
} from "@/components/base";
import { Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso, type Perfil } from "@/lib/acesso";
import { fmtData } from "@/lib/formato";
import { useGerenciadoresDa } from "@/modulos/crm/dados/empresa";
import { combina } from "@/modulos/crm/telas/empresa/quadro";
import { PartesDoCliente } from "@/modulos/crm/telas/empresa/responsaveis";
import { LinhaDaTarefa, NovaTarefa } from "@/modulos/crm/telas/empresa/tarefas";
import { useClientesDe } from "@/modulos/financeiro/dados/meus-clientes";
import { empresasComClientes, noGrupo, veMeusClientes } from "@/modulos/financeiro/regras/acesso";
import { meusClientes, type CartaoDoCliente } from "@/modulos/financeiro/regras/meus-clientes";

const VE_TODOS: Perfil[] = ["admin", "gestor_comercial", "cs"];
const MEXE_TAREFA: Perfil[] = [
  "admin",
  "comercial",
  "suporte",
  "cs",
  "social_media",
  "trafego",
  "treinador",
  "gestor_crm",
];
// Os outros cargos o banco não deixa ligar atividade a cliente.
const CRIA_ATIVIDADE: Perfil[] = ["admin", "gestor_comercial", "comercial", "suporte", "cs"];

export function MeusClientes() {
  const acesso = useAcesso();
  if (!noGrupo(veMeusClientes, acesso)) return <SemPermissao />;
  return <MeusClientesConteudo />;
}

function MeusClientesConteudo() {
  const acesso = useAcesso();
  const empresas = empresasComClientes(acesso);
  const q = useClientesDe(empresas);
  const [busca, setBusca] = useState("");
  const [escopo, setEscopo] = useState("eu");
  const [aberto, setAberto] = useState<{ empresa: string; id: string } | null>(null);
  const [novaEm, setNovaEm] = useState<{ empresa: string; id: string } | null>(null);

  const veTodos = (e: string) => acesso.ve(e, ...VE_TODOS);
  const podeVerTodos = empresas.some((e) => veTodos(e.id));
  const quem = escopo === "todos" && podeVerTodos ? null : acesso.email;
  const agora = new Date();
  const todos = meusClientes(q.clientes, q.tarefas, quem, veTodos, agora);
  const lista = todos.filter((c) => combina(busca, c.nome));
  const ativos = todos.filter((c) => c.ativo);
  const qtdEmpresas = new Set(ativos.map((c) => c.empresa_id)).size;
  const resumo =
    ativos.length === 0
      ? "Nenhum cliente ativo."
      : `${ativos.length} ${ativos.length === 1 ? "cliente ativo" : "clientes ativos"}, em ${qtdEmpresas} ${qtdEmpresas === 1 ? "empresa" : "empresas"}`;
  const clienteAberto = aberto
    ? todos.find((c) => c.id === aberto.id && c.empresa_id === aberto.empresa)
    : undefined;

  return (
    <div className="min-w-0">
      <Cabecalho
        titulo="Meus clientes"
        descricao="Os seus clientes de todas as empresas e o que falta fazer."
      />
      <div className="mb-4 grid gap-2 sm:flex sm:flex-wrap">
        <Input
          type="search"
          aria-label="Buscar cliente"
          placeholder="Buscar por nome"
          className="bg-card sm:w-72"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {podeVerTodos && (
          <Escolha
            rotulo="De quem"
            className="sm:w-48"
            value={escopo}
            onChange={setEscopo}
            opcoes={[
              { v: "eu", l: "Só os meus" },
              { v: "todos", l: "De toda a equipe" },
            ]}
          />
        )}
      </div>
      {q.isPending ? (
        <Carregando />
      ) : q.error ? (
        <Falha erro={q.error} />
      ) : todos.length === 0 ? (
        <Vazio>Nenhum cliente no seu nome ainda.</Vazio>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{resumo}</p>
          {lista.length === 0 ? (
            <Vazio>Nenhum cliente encontrado.</Vazio>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {lista.map((c) => (
                <Cartao
                  key={`${c.empresa_id}-${c.id}`}
                  className="flex min-w-0 flex-col justify-between gap-3"
                >
                  <div className="grid min-w-0 gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="min-w-0 font-semibold break-words">{c.nome}</h2>
                      <Badge
                        variant={
                          c.atrasadas > 0 ? "destructive" : c.ativo ? "secondary" : "outline"
                        }
                        className="shrink-0"
                      >
                        {c.atrasadas > 0
                          ? `${c.atrasadas} ${c.atrasadas === 1 ? "atrasada" : "atrasadas"}`
                          : c.ativo
                            ? "Ativo"
                            : "Em dia"}
                      </Badge>
                    </div>
                    <p className="text-xs break-words text-muted-foreground">
                      {[c.empresa, ...c.servicos].join(", ")}
                    </p>
                    {c.abertas.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhuma atividade em aberto.</p>
                    ) : (
                      <div className="grid gap-1">
                        <ul className="grid gap-1 text-sm">
                          {c.abertas.slice(0, 3).map((t) => {
                            const atrasada = Boolean(t.vence_em && new Date(t.vence_em) < agora);
                            return (
                              <li key={t.id} className="flex items-baseline justify-between gap-2">
                                <span className="min-w-0 truncate">{t.titulo}</span>
                                {t.vence_em && (
                                  <span
                                    className={`shrink-0 text-xs tabular-nums ${atrasada ? "font-medium text-destructive" : "text-muted-foreground"}`}
                                  >
                                    {fmtData(t.vence_em)}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                        {c.abertas.length > 3 && (
                          <p className="text-xs text-muted-foreground">
                            e mais {c.abertas.length - 3}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="self-start"
                    aria-label={`Abrir projeto de ${c.nome}`}
                    onClick={() => setAberto({ empresa: c.empresa_id, id: c.id })}
                  >
                    Abrir projeto
                  </Button>
                </Cartao>
              ))}
            </div>
          )}
        </>
      )}
      {clienteAberto && (
        <JanelaProjeto
          cliente={clienteAberto}
          fechar={() => setAberto(null)}
          criarAtividade={() => {
            // Troca de janela em vez de empilhar duas.
            setNovaEm({ empresa: clienteAberto.empresa_id, id: clienteAberto.id });
            setAberto(null);
          }}
        />
      )}
      {novaEm && (
        <NovaTarefa
          empresa={novaEm.empresa}
          contato={novaEm.id}
          fechar={() => {
            setAberto(novaEm);
            setNovaEm(null);
          }}
        />
      )}
    </div>
  );
}

function JanelaProjeto({
  cliente,
  fechar,
  criarAtividade,
}: {
  cliente: CartaoDoCliente;
  fechar: () => void;
  criarAtividade: () => void;
}) {
  const acesso = useAcesso();
  const gerenciador = useGerenciadoresDa(cliente.empresa_id).data?.get(cliente.id);
  const podeMexer = acesso.pode(cliente.empresa_id, ...MEXE_TAREFA);
  const podeCriar = acesso.pode(cliente.empresa_id, ...CRIA_ATIVIDADE);
  const atividades = [...cliente.abertas, ...cliente.feitas];

  return (
    <Janela
      larga
      titulo={cliente.nome}
      descricao={[cliente.empresa, ...cliente.servicos].join(", ")}
      fechar={fechar}
    >
      <div className="grid gap-4">
        <dl className="grid gap-3 sm:grid-cols-3">
          <Dado rotulo="Telefone">{cliente.telefone ?? "—"}</Dado>
          <Dado rotulo="E-mail">{cliente.email ?? "—"}</Dado>
          <Dado rotulo="Cidade">{cliente.cidade ?? "—"}</Dado>
        </dl>
        {!!cliente.partes?.length && (
          <section className="grid gap-2">
            <h3 className="text-sm font-medium">O que foi contratado</h3>
            <PartesDoCliente partes={cliente.partes} />
          </section>
        )}
        {gerenciador && (
          <div>
            <Button asChild variant="outline" size="sm">
              <a
                href={gerenciador}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir o gerenciador de anúncios de ${cliente.nome}`}
              >
                Gerenciador de anúncios
              </a>
            </Button>
          </div>
        )}
        <section className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Atividades</h3>
            {podeCriar && (
              <Button size="sm" onClick={criarAtividade}>
                Nova atividade
              </Button>
            )}
          </div>
          {atividades.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma atividade em aberto.</p>
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {atividades.map((t) => (
                <li key={t.id}>
                  <LinhaDaTarefa empresa={cliente.empresa_id} tarefa={t} podeMexer={podeMexer} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Janela>
  );
}
