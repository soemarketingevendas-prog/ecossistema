import { useId, useState } from "react";

import { Campo, Dado } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDataHora } from "@/lib/formato";
import { useEnviosDe } from "@/modulos/crm/dados/captacao";
import { banco, useContatosDa, useGravar, type Contato } from "@/modulos/crm/dados/empresa";
import { detalhesDaOrigem, ORIGENS } from "@/modulos/crm/regras/captacao";

import { combina } from "./quadro";

/** Obrigatória em todo cadastro. A lista só sugere: dá para escrever outra. */
export function CampoDeOrigem({
  valor,
  mudar,
  disabled = false,
}: {
  valor: string;
  mudar: (v: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Campo rotulo="Origem">
      <Input
        required
        aria-label="Origem"
        placeholder="De onde veio"
        list={id}
        maxLength={120}
        disabled={disabled}
        value={valor}
        onChange={(e) => mudar(e.target.value)}
      />
      <datalist id={id}>
        {ORIGENS.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </Campo>
  );
}

/** Os formulários enviados: o primeiro e o último dizem de onde a pessoa veio. */
export function DeOndeVeio({ empresa, contato }: { empresa: string; contato: string }) {
  const envios = useEnviosDe(empresa, contato).data ?? [];
  if (envios.length === 0) return null;
  return (
    <div className="grid gap-1.5">
      <p className="text-sm font-medium">Formulários enviados</p>
      <ul className="divide-y rounded-lg border text-sm">
        {envios.map((e, i) => (
          <li key={e.id}>
            <details className="px-3 py-2">
              <summary className="cursor-pointer break-words">
                {e.canal}, {e.campanha}
                <span className="block text-xs text-muted-foreground">
                  {[
                    fmtDataHora(e.criado_em),
                    i === 0 && "primeiro contato",
                    i > 0 && i === envios.length - 1 && "o mais recente",
                    e.gerou_card && "criou a oportunidade",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </summary>
              <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                <Dado rotulo="Nome informado">{e.nome}</Dado>
                <Dado rotulo="WhatsApp informado">{e.telefone}</Dado>
                {e.respostas.map((r) => (
                  <Dado key={r.pergunta} rotulo={r.pergunta}>
                    {r.resposta}
                  </Dado>
                ))}
                {detalhesDaOrigem(e.origem).map((d) => (
                  <Dado key={d.nome} rotulo={d.nome}>
                    {d.valor}
                  </Dado>
                ))}
                <Dado rotulo="Autorização aceita">{e.aceite}</Dado>
                <Dado rotulo="Ofertas">{e.ofertas ?? "Não autorizou"}</Dado>
              </dl>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Une dois cadastros da mesma pessoa. Não tem volta. */
export function JuntarContatos({
  empresa,
  contato,
  fechar,
}: {
  empresa: string;
  contato: Contato;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const contatos = useContatosDa(empresa).data ?? [];
  const [busca, setBusca] = useState("");
  const [outroId, setOutro] = useState(contato.repetido_de ?? "");
  // O apontado como igual é o mais antigo: a sugestão é ele ficar.
  const [ficaId, setFica] = useState(contato.repetido_de ?? contato.id);
  const outro = contatos.find((c) => c.id === outroId);

  if (!outro) {
    const achados = busca.trim()
      ? contatos.filter(
          (c) => c.id !== contato.id && combina(busca, c.nome, c.telefone, c.email, c.cidade),
        )
      : [];
    return (
      <Janela
        titulo={`Juntar ${contato.nome} com outro`}
        descricao="Procure o outro cadastro da mesma pessoa."
        fechar={fechar}
      >
        <Input
          type="search"
          aria-label="Procurar o outro cadastro"
          placeholder="Nome, telefone ou e-mail"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {busca.trim() && achados.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum contato encontrado.</p>
        )}
        {achados.length > 0 && (
          <ul className="divide-y rounded-lg border text-sm">
            {achados.slice(0, 8).map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left hover:bg-accent"
                  onClick={() => setOutro(c.id)}
                >
                  <span className="block font-medium break-words">{c.nome}</span>
                  <span className="block text-xs text-muted-foreground">
                    {[c.telefone, c.email].filter(Boolean).join(", ") || "Sem telefone e e-mail"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Janela>
    );
  }

  const sai = ficaId === contato.id ? outro : contato;
  return (
    <Confirmar
      titulo="Juntar os dois cadastros"
      descricao="Escolha qual fica. Oportunidades, conversas, atividades e formulários do outro passam para ele."
      botao="Juntar"
      fechar={fechar}
      aoConfirmar={() =>
        gravar(
          () => banco.rpc("juntar_contatos", { p_fica: ficaId, p_sai: sai.id }),
          "Cadastros juntados.",
        )
      }
    >
      <div role="radiogroup" aria-label="Qual fica" className="grid gap-3 sm:grid-cols-2">
        {[outro, contato].map((c) => (
          <label
            key={c.id}
            className="grid cursor-pointer gap-2 rounded-lg border p-3 text-sm has-checked:ring-2 has-checked:ring-ring"
          >
            <span className="flex items-center gap-2 font-medium">
              <input
                type="radio"
                name="fica"
                className="size-4 accent-primary"
                checked={ficaId === c.id}
                onChange={() => setFica(c.id)}
              />
              <span className="min-w-0 break-words">Fica: {c.nome}</span>
            </span>
            <span className="grid gap-2">
              {(
                [
                  ["WhatsApp", c.telefone],
                  ["E-mail", c.email],
                  ["Cidade", c.cidade],
                  ["Origem", c.origem],
                  ["Responsável", c.responsavel],
                ] as const
              ).map(([nome, valor]) => (
                <span key={nome} className="min-w-0">
                  <span className="block text-xs text-muted-foreground">{nome}</span>
                  <span className="block break-words">{valor ?? "—"}</span>
                </span>
              ))}
            </span>
          </label>
        ))}
      </div>
      <p role="alert" className="text-sm">
        O cadastro de <b>{sai.nome}</b> deixa de existir e não dá para desfazer. O que faltar no que
        fica é completado, e o telefone ou e-mail diferente vai para a observação.
      </p>
      <Button
        type="button"
        variant="link"
        className="justify-self-start px-0"
        onClick={() => {
          setOutro("");
          setFica(contato.id);
        }}
      >
        Escolher outro cadastro
      </Button>
    </Confirmar>
  );
}
