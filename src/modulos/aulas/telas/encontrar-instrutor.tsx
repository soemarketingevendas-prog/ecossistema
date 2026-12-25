import { Link } from "@tanstack/react-router";
import { useState } from "react";

import {
  Cabecalho,
  Campo,
  Carregando,
  Cartao,
  Escolha,
  Falha,
  SemPermissao,
  Vazio,
} from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { dataSP } from "@/lib/formato";
import { ROTULO_CAMBIO, VIA } from "@/lib/rotulos";
import { useBuscaInstrutores, type Filtro } from "@/modulos/aulas/dados/busca";
import { useNegocios } from "@/modulos/crm/dados/negocios";

import { CartaoInstrutor } from "./cartao-instrutor";
import { DiasDaAgenda } from "./dias-da-agenda";

export function EncontrarInstrutor() {
  const { pode } = useAcesso();
  if (!pode(VIA, "admin", "comercial", "suporte")) return <SemPermissao />;
  return <Busca podeVender={pode(VIA, "admin", "comercial")} />;
}

function Busca({ podeVender }: { podeVender: boolean }) {
  const [negocioId, setNegocioId] = useState("");
  const [f, setF] = useState<Filtro>({
    cidade: "",
    categoria: "",
    cambio: "tanto_faz",
    bairro: "",
  });
  const [busca, setBusca] = useState<Filtro | null>(null);
  const [agenda, setAgenda] = useState<{ id: string; nome: string } | null>(null);
  const [registrada, setRegistrada] = useState(false);
  const alunos = useNegocios();
  const abertos = (alunos.data ?? [])
    .filter((n) => n.situacao === "aberto")
    .sort((a, b) => a.contato.nome.localeCompare(b.contato.nome));
  const negocio = abertos.find((n) => n.id === negocioId);
  const ficha = negocio?.contato.aluno;
  const resultado = useBuscaInstrutores(busca);

  function buscar(filtro: Filtro) {
    setRegistrada(false);
    const limpo = { ...filtro, cidade: filtro.cidade.trim(), bairro: filtro.bairro.trim() };
    setBusca(limpo.cidade && limpo.categoria ? limpo : null);
  }
  function escolherAluno(id: string) {
    setNegocioId(id);
    const c = abertos.find((n) => n.id === id)?.contato;
    if (!c) return;
    const novo = {
      cidade: c.cidade ?? "",
      categoria: c.aluno?.categoria ?? "",
      cambio: c.aluno?.cambio ?? "tanto_faz",
      bairro: c.bairro ?? "",
    };
    setF(novo);
    buscar(novo);
  }
  async function registrarProcura() {
    if (!busca) return;
    const ok = await executar(
      () =>
        supabase.from("procura_sem_instrutor").insert({
          contato_id: negocio?.contato_id ?? null,
          cidade: busca.cidade,
          categoria: busca.categoria,
          cambio: busca.cambio,
        }),
      "Procura registrada.",
    );
    if (ok) setRegistrada(true);
  }

  return (
    <div>
      <Cabecalho
        titulo="Encontrar instrutor"
        descricao="Os filtros já vêm preenchidos com o que o aluno pediu no cadastro."
      />
      <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Cartao className="grid gap-4">
          <Campo rotulo="Aluno">
            {alunos.isError ? (
              <Falha erro={alunos.error} />
            ) : (
              <Escolha
                rotulo="Aluno"
                value={negocioId}
                onChange={escolherAluno}
                placeholder={
                  alunos.isPending
                    ? "Carregando…"
                    : abertos.length === 0
                      ? "Nenhum aluno em atendimento"
                      : "Escolha o aluno"
                }
                disabled={abertos.length === 0}
                opcoes={abertos.map((n) => ({ v: n.id, l: n.contato.nome }))}
              />
            )}
            {ficha && (ficha.modelos || ficha.horarios) && (
              <p className="text-xs text-muted-foreground">
                {[ficha.modelos && `Prefere ${ficha.modelos}`, ficha.horarios]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
          </Campo>
          <Campo rotulo="Cidade">
            <Input
              aria-label="Cidade"
              value={f.cidade}
              maxLength={100}
              onChange={(e) => setF({ ...f, cidade: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Bairro, para ordenar">
            <Input
              aria-label="Bairro, para ordenar"
              value={f.bairro}
              maxLength={100}
              onChange={(e) => setF({ ...f, bairro: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Categoria">
            <Escolha
              rotulo="Categoria"
              value={f.categoria}
              onChange={(v) => setF({ ...f, categoria: v })}
              opcoes={["A", "B", "A+B"].map((c) => ({ v: c, l: c }))}
            />
          </Campo>
          <Campo rotulo="Câmbio">
            <Escolha
              rotulo="Câmbio"
              value={f.cambio}
              onChange={(v) => setF({ ...f, cambio: v })}
              opcoes={Object.entries(ROTULO_CAMBIO).map(([v, l]) => ({ v, l }))}
            />
          </Campo>
          <Button disabled={!f.cidade.trim() || !f.categoria} onClick={() => buscar(f)}>
            Buscar
          </Button>
        </Cartao>

        <div className="grid gap-3">
          {!busca ? (
            <Vazio>Escolha um aluno ou informe cidade e categoria para buscar.</Vazio>
          ) : resultado.isPending ? (
            <Carregando />
          ) : resultado.isError ? (
            <Falha erro={resultado.error} />
          ) : resultado.data.length === 0 ? (
            <Vazio>
              <p>Nenhum instrutor credenciado em {busca.cidade} para este pedido.</p>
              {registrada ? (
                <p className="mt-3 font-medium text-foreground">Procura registrada.</p>
              ) : (
                <Button className="mt-4" onClick={() => void registrarProcura()}>
                  Registrar procura
                </Button>
              )}
            </Vazio>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {resultado.data.length === 1
                  ? "1 instrutor credenciado"
                  : `${resultado.data.length} instrutores credenciados`}{" "}
                em {busca.cidade}
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {resultado.data.map((i) => (
                  <CartaoInstrutor key={i.id} i={i}>
                    {podeVender && negocio && !negocio.etapa.automatica && (
                      <Button asChild>
                        <Link
                          to="/vendas"
                          search={{ negocio: negocio.id, instrutor: i.id, nova: true }}
                        >
                          Selecionar
                        </Link>
                      </Button>
                    )}
                    <Button variant="outline" onClick={() => setAgenda({ id: i.id, nome: i.nome })}>
                      Ver agenda
                    </Button>
                  </CartaoInstrutor>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {agenda && (
        <Janela
          larga
          titulo={`Agenda de ${agenda.nome}`}
          descricao="Próximos 7 dias, no horário de Brasília."
          fechar={() => setAgenda(null)}
        >
          <DiasDaAgenda instrutor={agenda.id} de={dataSP(new Date())} />
        </Janela>
      )}
    </div>
  );
}
