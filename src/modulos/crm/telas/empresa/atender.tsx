import { useState, type FormEvent } from "react";

import { Campo, Escolha } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  banco,
  useAtendentesDa,
  useGravar,
  useRespostasDa,
  useSetoresDa,
  type Conversa,
} from "@/modulos/crm/dados/empresa";
import type { RespostaRapida } from "@/modulos/crm/regras/conversas";

/** Passa a conversa para um setor ou uma pessoa. O motivo fica na conversa como nota interna. */
export function TransferirJanela({
  empresa,
  conversa,
  fechar,
}: {
  empresa: string;
  conversa: Conversa;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const setores = useSetoresDa(empresa);
  const pessoas = useAtendentesDa(empresa);
  const [para, setPara] = useState("");
  const [motivo, setMotivo] = useState("");
  const opcoes = [
    ...(setores.data ?? []).map((s) => ({ v: `s:${s.id}`, l: s.nome, grupo: "Setores" })),
    ...(pessoas.data ?? [])
      .filter((p) => p !== conversa.atendente)
      .map((p) => ({ v: `p:${p}`, l: p, grupo: "Pessoas" })),
  ];
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const deu = await gravar(
      () =>
        banco.rpc("transferir_conversa", {
          p_conversa: conversa.id,
          p_setor: para.startsWith("s:") ? para.slice(2) : null,
          p_atendente: para.startsWith("p:") ? para.slice(2) : null,
          p_motivo: motivo.trim(),
        }),
      "Conversa transferida.",
    );
    if (deu) fechar();
  };
  return (
    <Janela
      titulo={`Transferir a conversa com ${conversa.contato.nome}`}
      descricao="Escolha o setor ou a pessoa que vai continuar o atendimento. O motivo fica na conversa como nota interna: o cliente não vê."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-3">
        <Campo rotulo="Para quem">
          <Escolha
            rotulo="Para quem"
            placeholder={opcoes.length ? "Escolha o setor ou a pessoa" : "Ninguém para receber"}
            disabled={opcoes.length === 0}
            value={para}
            onChange={setPara}
            opcoes={opcoes}
          />
        </Campo>
        <Campo rotulo="Motivo">
          <Textarea
            aria-label="Motivo"
            rows={3}
            maxLength={500}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </Campo>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!para || !motivo.trim()}>
            Transferir
          </Button>
        </div>
      </form>
    </Janela>
  );
}

/** A direção e o gestor comercial criam, mudam e tiram os textos prontos da empresa. */
export function RespostasJanela({ empresa, fechar }: { empresa: string; fechar: () => void }) {
  const gravar = useGravar(empresa);
  const q = useRespostasDa(empresa);
  const [mudando, setMudando] = useState<RespostaRapida | null>(null);
  const [tirar, setTirar] = useState<RespostaRapida | null>(null);
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const limpar = () => {
    setMudando(null);
    setTitulo("");
    setTexto("");
  };
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const linha = { titulo: titulo.trim(), texto: texto.trim() };
    const deu = await gravar(
      async () =>
        mudando
          ? await banco.from("respostas_rapidas").update(linha).eq("id", mudando.id)
          : await banco.from("respostas_rapidas").insert({ empresa_id: empresa, ...linha }),
      "Resposta salva.",
    );
    if (deu) limpar();
  };
  return (
    <Janela
      titulo="Respostas rápidas"
      descricao='Textos prontos desta empresa. Quem atende digita "/" no campo da mensagem, escolhe um e ainda pode mudar antes de enviar.'
      larga
      fechar={fechar}
    >
      <ul className="grid gap-2">
        {(q.data ?? []).map((r) => (
          <li key={r.id} className="flex items-start gap-2 rounded-md border p-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{r.titulo}</span>
              <span className="block break-words whitespace-pre-wrap text-muted-foreground">
                {r.texto}
              </span>
            </span>
            <Button
              variant="outline"
              size="sm"
              aria-label={`Mudar ${r.titulo}`}
              onClick={() => {
                setMudando(r);
                setTitulo(r.titulo);
                setTexto(r.texto);
              }}
            >
              Mudar
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-label={`Tirar ${r.titulo}`}
              onClick={() => setTirar(r)}
            >
              Tirar
            </Button>
          </li>
        ))}
        {q.data?.length === 0 && (
          <li className="text-sm text-muted-foreground">Nenhuma resposta rápida ainda.</li>
        )}
      </ul>
      <form onSubmit={salvar} className="grid gap-3 border-t pt-3">
        <h3 className="text-sm font-semibold">
          {mudando ? `Mudar "${mudando.titulo}"` : "Nova resposta"}
        </h3>
        <Campo rotulo="Título">
          <Input
            aria-label="Título"
            minLength={2}
            maxLength={40}
            required
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Texto">
          <Textarea
            aria-label="Texto"
            rows={4}
            maxLength={4000}
            required
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </Campo>
        <div className="flex justify-end gap-2">
          {mudando && (
            <Button type="button" variant="outline" onClick={limpar}>
              Cancelar
            </Button>
          )}
          <Button type="submit" disabled={titulo.trim().length < 2 || !texto.trim()}>
            Salvar
          </Button>
        </div>
      </form>
      {tirar && (
        <Confirmar
          titulo={`Tirar a resposta "${tirar.titulo}"`}
          descricao="Ela sai da lista de quem atende. As mensagens já enviadas não mudam."
          botao="Tirar"
          fechar={() => setTirar(null)}
          aoConfirmar={() =>
            gravar(
              async () => await banco.from("respostas_rapidas").delete().eq("id", tirar.id),
              "Resposta tirada.",
            )
          }
        />
      )}
    </Janela>
  );
}
