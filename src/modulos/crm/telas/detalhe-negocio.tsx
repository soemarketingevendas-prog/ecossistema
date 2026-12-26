import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Campo, Carregando, Dado, Escolha, Falha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import { deInputLocal, fmtData, fmtDataHora, paraInputLocal } from "@/lib/formato";
import { ROTULO_CAMBIO, VIA, rotulo } from "@/lib/rotulos";
import { haQuantoTempo } from "@/lib/semana";
import { useMoverEtapa, type FunilComEtapas, type Negocio } from "@/modulos/crm/dados/negocios";
import { destinos, entrada } from "@/modulos/crm/regras/etapas";

import { FormAluno } from "./form-aluno";

export function DetalheNegocio({
  negocio: n,
  funis,
  fechar,
}: {
  negocio: Negocio;
  funis: FunilComEtapas[];
  fechar: () => void;
}) {
  const { email, pode, temModulo } = useAcesso();
  const qc = useQueryClient();
  const [editando, setEditando] = useState(false);
  const [destino, setDestino] = useState("");
  const [motivo, setMotivo] = useState("");
  const [contato, setContato] = useState(paraInputLocal(n.proximo_contato));
  const moverEtapa = useMoverEtapa();
  const etapas = funis.find((f) => f.id === n.funil_id)?.etapas ?? [];
  const outros = funis.filter((f) => f.id !== n.funil_id);
  const equipe = pode(VIA, "admin", "gestor_comercial", "suporte");
  const vende = pode(VIA, "comercial");
  const meu = n.responsavel === email;
  const podeMudar = equipe || (vende && meu);
  const podeAssumir = !meu && (equipe || (vende && n.responsavel === null));
  const opcoes = destinos(n.etapa, etapas);
  const perdido = etapas.find((e) => e.id === destino)?.tipo === "perdido";
  const c = n.contato;
  const recarregar = () => qc.invalidateQueries({ queryKey: ["negocios"] });

  async function mudarResponsavel(novo: string) {
    const ok =
      (await executar(() =>
        supabase.from("contatos").update({ responsavel: novo }).eq("id", c.id).select("id"),
      )) &&
      (await executar(
        () => supabase.from("negocios").update({ responsavel: novo }).eq("id", n.id).select("id"),
        "Responsável alterado.",
      ));
    if (ok) await recarregar();
  }
  async function mover() {
    const etapa = etapas.find((e) => e.id === destino);
    if (!etapa || (perdido && !motivo.trim())) return;
    if (await moverEtapa(n.id, etapa, perdido ? motivo.trim() : undefined)) {
      setDestino("");
      setMotivo("");
    }
  }
  async function trocarFunil(id: string) {
    const funil = outros.find((f) => f.id === id);
    const etapa = funil && entrada(funil.etapas);
    if (!etapa) return;
    const ok = await executar(
      () =>
        supabase
          .from("negocios")
          .update({ funil_id: id, etapa_id: etapa.id })
          .eq("id", n.id)
          .select("id"),
      `Passou para o funil ${funil.nome}.`,
    );
    if (ok) await recarregar();
  }
  async function salvarContato() {
    const ok = await executar(
      () =>
        supabase
          .from("negocios")
          .update({ proximo_contato: deInputLocal(contato) })
          .eq("id", n.id)
          .select("id"),
      contato ? "Próximo contato salvo." : "Próximo contato retirado.",
    );
    if (ok) await recarregar();
  }

  if (editando) return <FormAluno atual={c} fechar={() => setEditando(false)} />;
  return (
    <Janela
      larga
      fechar={fechar}
      descricao={`Cadastrado em ${fmtData(n.criado_em)}. Nesta etapa ${haQuantoTempo(n.etapa_desde)}.`}
      titulo={
        <span className="flex flex-wrap items-center gap-2">
          {c.nome}
          <Badge variant="secondary">{n.etapa.nome}</Badge>
        </span>
      }
    >
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Dado rotulo="WhatsApp">{c.telefone || "—"}</Dado>
        <Dado rotulo="E-mail">{c.email || "—"}</Dado>
        <Dado rotulo="Cidade e bairro">
          {[c.cidade, c.bairro].filter(Boolean).join(", ") || "—"}
        </Dado>
        <Dado rotulo="Categoria">{c.aluno?.categoria || "—"}</Dado>
        <Dado rotulo="Câmbio">{rotulo(ROTULO_CAMBIO, c.aluno?.cambio)}</Dado>
        <Dado rotulo="Licença de aprendizagem">
          {c.aluno?.licenca_aprendizagem ? "Sim" : "Não"}
        </Dado>
        <Dado rotulo="Modelos preferidos">{c.aluno?.modelos || "—"}</Dado>
        <Dado rotulo="Horários">{c.aluno?.horarios || "—"}</Dado>
        <Dado rotulo="Origem">{c.origem || "—"}</Dado>
        <Dado rotulo="Responsável">{n.responsavel ?? "Sem responsável"}</Dado>
        {c.observacao && <Dado rotulo="Observação">{c.observacao}</Dado>}
        {n.motivo_perda && <Dado rotulo="Motivo da perda">{n.motivo_perda}</Dado>}
      </dl>

      <div className="flex flex-wrap gap-2">
        {podeMudar && (
          <Button variant="outline" onClick={() => setEditando(true)}>
            Editar cadastro
          </Button>
        )}
        {podeAssumir && (
          <Button variant="outline" onClick={() => void mudarResponsavel(email)}>
            Assumir atendimento
          </Button>
        )}
        {podeMudar &&
          n.situacao === "aberto" &&
          !n.etapa.automatica &&
          temModulo(VIA, "aulas") &&
          pode(VIA, "admin", "comercial") &&
          (pode(VIA, "admin") || meu) && (
            <Button asChild>
              <Link to="/vendas" search={{ negocio: n.id, nova: true }}>
                Vender pacote
              </Link>
            </Button>
          )}
      </div>
      {!podeMudar && podeAssumir && (
        <p className="text-xs text-muted-foreground">
          Assuma o atendimento para editar, mudar a etapa ou marcar contato.
        </p>
      )}
      {pode(VIA, "admin", "gestor_comercial") && (
        <TrocarResponsavel atual={n.responsavel} trocar={mudarResponsavel} />
      )}

      {podeMudar && (
        <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
          <div className="grid content-start gap-2">
            {opcoes.length > 0 ? (
              <>
                <Campo rotulo="Mover para">
                  <Escolha
                    rotulo="Mover para"
                    value={destino}
                    onChange={setDestino}
                    placeholder="Escolha a etapa"
                    opcoes={opcoes.map((e) => ({ v: e.id, l: e.nome }))}
                  />
                </Campo>
                {perdido && (
                  <Campo rotulo="Motivo da perda">
                    <Input
                      aria-label="Motivo da perda"
                      value={motivo}
                      maxLength={300}
                      onChange={(e) => setMotivo(e.target.value)}
                    />
                  </Campo>
                )}
                <Button
                  variant="outline"
                  disabled={!destino || (perdido && !motivo.trim())}
                  onClick={() => void mover()}
                >
                  Mover
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Esta etapa muda sozinha quando o pagamento entrar. Para voltar atrás, desfaça a
                venda em Vendas.
              </p>
            )}
          </div>
          <div className="grid content-start gap-2">
            <Campo rotulo="Próximo contato">
              <Input
                type="datetime-local"
                aria-label="Próximo contato"
                value={contato}
                onChange={(e) => setContato(e.target.value)}
              />
            </Campo>
            <Button variant="outline" onClick={() => void salvarContato()}>
              Salvar contato
            </Button>
          </div>
        </div>
      )}
      {podeMudar && outros.length > 0 && n.situacao === "aberto" && !n.etapa.automatica && (
        <Campo rotulo="Passar para outro funil" className="sm:max-w-xs">
          <Escolha
            rotulo="Passar para outro funil"
            value=""
            onChange={(v) => void trocarFunil(v)}
            placeholder="Escolha o funil"
            opcoes={outros.map((f) => ({ v: f.id, l: f.nome }))}
          />
        </Campo>
      )}
      <Historico negocio={n.id} podeAnotar={podeMudar} />
    </Janela>
  );
}

function TrocarResponsavel({
  atual,
  trocar,
}: {
  atual: string | null;
  trocar: (email: string) => Promise<void>;
}) {
  const q = useQuery({
    queryKey: ["vendedores", VIA],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("acessos")
        .select("email")
        .eq("empresa_id", VIA)
        .in("perfil", ["comercial", "gestor_comercial"])
        .eq("ativo", true)
        .order("email");
      if (error) throw error;
      return [...new Set(data.map((a) => a.email))];
    },
  });
  if (!q.data || q.data.length === 0) return null;
  return (
    <Campo rotulo="Passar para outro vendedor" className="sm:max-w-xs">
      <Escolha
        rotulo="Passar para outro vendedor"
        value={atual && q.data.includes(atual) ? atual : ""}
        onChange={(v) => void trocar(v)}
        opcoes={q.data.map((e) => ({ v: e, l: e }))}
      />
    </Campo>
  );
}

function Historico({ negocio, podeAnotar }: { negocio: string; podeAnotar: boolean }) {
  const { email } = useAcesso();
  const qc = useQueryClient();
  const [nota, setNota] = useState("");
  const q = useQuery({
    queryKey: ["negocio-historico", negocio],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("negocio_historico")
        .select("*")
        .eq("negocio_id", negocio)
        .order("criado_em", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  async function anotar(e: FormEvent) {
    e.preventDefault();
    const texto = nota.trim();
    if (!texto) return;
    const ok = await executar(() =>
      supabase.from("negocio_historico").insert({ negocio_id: negocio, texto, autor: email }),
    );
    if (ok) {
      setNota("");
      await qc.invalidateQueries({ queryKey: ["negocio-historico", negocio] });
    }
  }
  return (
    <div className="border-t pt-4">
      <h3 className="mb-2 text-sm font-semibold">Histórico</h3>
      {podeAnotar && (
        <form onSubmit={anotar} className="mb-3 grid gap-2">
          <Textarea
            aria-label="Nova anotação"
            placeholder="Escreva uma anotação"
            value={nota}
            maxLength={2000}
            onChange={(e) => setNota(e.target.value)}
          />
          <Button
            type="submit"
            variant="outline"
            className="justify-self-start"
            disabled={!nota.trim()}
          >
            Adicionar anotação
          </Button>
        </form>
      )}
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nada registrado ainda.</p>
      ) : (
        <ul className="grid gap-2">
          {q.data.map((h) => (
            <li key={h.id} className="rounded-md border p-3 text-sm">
              <p className="whitespace-pre-wrap">
                {h.tipo === "etapa" ? `Mudou de ${h.texto}` : h.texto}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {h.autor ?? "Sistema"}, {fmtDataHora(h.criado_em)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
