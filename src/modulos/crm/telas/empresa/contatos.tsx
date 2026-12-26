import { useState, type FormEvent } from "react";

import { Cabecalho, Campo, Carregando, Escolha, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { fmtReais } from "@/lib/semana";
import {
  banco,
  useContatosDa,
  useEtiquetasDa,
  useGravar,
  useNegociosDa,
  type Contato,
} from "@/modulos/crm/dados/empresa";

import { EditorDeEtiquetas, Foto, Selos } from "./comum";
import { NovaOportunidade } from "./nova-oportunidade";
import { usePodeMudar } from "./oportunidade";
import { combina } from "./quadro";

export function Contatos({ empresa }: { empresa: string }) {
  const { pode } = useAcesso();
  const q = useContatosDa(empresa);
  const etiquetas = useEtiquetasDa(empresa);
  const [busca, setBusca] = useState("");
  const [etiqueta, setEtiqueta] = useState("todas");
  const [aberto, setAberto] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  const lista = (q.data ?? []).filter(
    (c) =>
      combina(busca, c.nome, c.telefone, c.email, c.cidade) &&
      (etiqueta === "todas" || c.contato_etiquetas.some((e) => e.etiqueta_id === etiqueta)),
  );
  const contato = q.data?.find((c) => c.id === aberto);
  return (
    <div>
      <Cabecalho titulo="Contatos" descricao="Todas as pessoas e empresas com quem você fala.">
        {pode(empresa, "admin", "comercial", "suporte") && (
          <Button onClick={() => setNovo(true)}>Novo contato</Button>
        )}
      </Cabecalho>
      <div className="mb-4 grid gap-2 sm:flex">
        <Input
          type="search"
          aria-label="Buscar contato"
          placeholder="Buscar por nome, telefone ou cidade"
          className="bg-card sm:w-72"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Escolha
          rotulo="Etiqueta"
          className="sm:w-52"
          value={etiqueta}
          onChange={setEtiqueta}
          opcoes={[
            { v: "todas", l: "Todas as etiquetas" },
            ...(etiquetas.data ?? []).map((e) => ({ v: e.id, l: e.nome })),
          ]}
        />
      </div>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : lista.length === 0 ? (
        <Vazio>Nenhum contato encontrado.</Vazio>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {lista.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setAberto(c.id)}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-3 text-left text-sm hover:bg-accent lg:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]"
              >
                <Foto nome={c.nome} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{c.nome}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {c.email ?? "Sem e-mail"}
                  </span>
                </span>
                <span className="col-start-2 lg:col-start-auto">
                  {c.telefone ?? "Sem telefone"}
                </span>
                <span className="col-start-2 text-muted-foreground lg:col-start-auto">
                  {c.cidade ?? "Sem cidade"}
                </span>
                <span className="col-start-2 lg:col-start-auto">
                  <Selos empresa={empresa} contato={c} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {novo && <NovaOportunidade empresa={empresa} fechar={() => setNovo(false)} />}
      {contato && (
        <FichaDoContato
          key={contato.id}
          empresa={empresa}
          contato={contato}
          fechar={() => setAberto(null)}
        />
      )}
    </div>
  );
}

function FichaDoContato({
  empresa,
  contato: c,
  fechar,
}: {
  empresa: string;
  contato: Contato;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const podeMudar = usePodeMudar(empresa)(c);
  const negocios = useNegociosDa(empresa).data?.filter((n) => n.contato_id === c.id) ?? [];
  const [f, setF] = useState({
    nome: c.nome,
    telefone: c.telefone ?? "",
    email: c.email ?? "",
    cidade: c.cidade ?? "",
    origem: c.origem ?? "",
    observacao: c.observacao ?? "",
  });
  const campo = (chave: keyof typeof f, rotulo: string) => (
    <Campo rotulo={rotulo}>
      <Input
        aria-label={rotulo}
        maxLength={300}
        disabled={!podeMudar}
        value={f[chave]}
        onChange={(e) => setF({ ...f, [chave]: e.target.value })}
      />
    </Campo>
  );
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const dados = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null]));
    const ok = await gravar(
      () => banco.from("contatos").update(dados).eq("id", c.id).select("id"),
      "Contato salvo.",
    );
    if (ok) fechar();
  }
  return (
    <Janela
      titulo={c.nome}
      descricao="Dados, etiquetas e oportunidades do contato."
      fechar={fechar}
    >
      <div className="grid gap-1.5">
        <p className="text-sm font-medium">Etiquetas</p>
        <EditorDeEtiquetas empresa={empresa} contato={c} editar={podeMudar} />
      </div>
      <form onSubmit={salvar} className="grid gap-4">
        {campo("nome", "Nome")}
        <div className="grid gap-4 sm:grid-cols-2">
          {campo("telefone", "WhatsApp")}
          {campo("email", "E-mail")}
          {campo("cidade", "Cidade")}
          {campo("origem", "Origem")}
        </div>
        {campo("observacao", "Observação")}
        {podeMudar && (
          <Button type="submit" className="justify-self-end" disabled={!f.nome.trim()}>
            Salvar contato
          </Button>
        )}
      </form>
      <div className="grid gap-1.5">
        <p className="text-sm font-medium">Oportunidades</p>
        {negocios.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma oportunidade.</p>
        )}
        {negocios.map((n) => (
          <p key={n.id} className="flex justify-between gap-3 rounded-md border px-3 py-2 text-sm">
            <span>{n.etapa.nome}</span>
            <span className="tabular-nums">{fmtReais(n.valor)}</span>
          </p>
        ))}
      </div>
    </Janela>
  );
}
