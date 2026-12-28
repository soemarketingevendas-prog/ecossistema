import { useState, type FormEvent } from "react";

import { Cabecalho, Campo, Carregando, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { fmtData } from "@/lib/formato";
import {
  banco,
  useClientesDa,
  useGerenciadoresDa,
  useGravar,
  type Cliente,
} from "@/modulos/crm/dados/empresa";

import { Foto } from "./comum";
import { combina } from "./quadro";
import { PartesDoCliente } from "./responsaveis";

export function Clientes({ empresa }: { empresa: string }) {
  const q = useClientesDa(empresa);
  const gerenciadores = useGerenciadoresDa(empresa).data;
  const direcao = useAcesso().pode(empresa, "admin");
  const [mudar, setMudar] = useState<Cliente | null>(null);
  const [busca, setBusca] = useState("");
  const lista = (q.data ?? []).filter((c) => combina(busca, c.nome, c.telefone, c.email, c.cidade));
  return (
    <div>
      <Cabecalho titulo="Clientes" descricao="Quem já comprou nesta empresa." />
      <div className="mb-4 grid gap-2 sm:flex">
        <Input
          type="search"
          aria-label="Buscar cliente"
          placeholder="Buscar por nome, telefone ou cidade"
          className="bg-card sm:w-72"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <Vazio>Quem comprar aparece aqui.</Vazio>
      ) : lista.length === 0 ? (
        <Vazio>Nenhum cliente encontrado.</Vazio>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {lista.map((c) => (
            <li
              key={c.id}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-3 text-sm lg:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)]"
            >
              <Foto nome={c.nome} />
              <div className="min-w-0">
                <p className="truncate font-medium">{c.nome}</p>
                <p className="truncate text-xs text-muted-foreground">{c.email ?? "Sem e-mail"}</p>
              </div>
              <p className="col-start-2 min-w-0 break-words lg:col-start-auto">
                {c.telefone ?? "Sem telefone"}
              </p>
              <p className="col-start-2 min-w-0 truncate text-muted-foreground lg:col-start-auto">
                {c.cidade ?? "Sem cidade"}
              </p>
              <div className="col-start-2 min-w-0 lg:col-start-auto">
                <span className="block text-xs text-muted-foreground">Primeira compra</span>
                <span className="block tabular-nums">{fmtData(c.primeira_compra)}</span>
              </div>
              <div className="col-start-2 min-w-0 lg:col-start-auto">
                <span className="block text-xs text-muted-foreground">Último contato</span>
                <span className="block tabular-nums">{fmtData(c.ultimo_contato)}</span>
              </div>
              {!!c.partes?.length && (
                <div className="col-start-2 min-w-0 lg:col-end-[-1]">
                  <PartesDoCliente partes={c.partes} />
                </div>
              )}
              {(gerenciadores?.has(c.id) || (direcao && gerenciadores)) && (
                <div className="col-start-2 flex min-w-0 flex-wrap gap-2 lg:col-end-[-1]">
                  {gerenciadores.has(c.id) && (
                    <Button asChild variant="outline" size="sm">
                      {/* Só abre o endereço: o login na plataforma é o da própria pessoa. */}
                      <a
                        href={gerenciadores.get(c.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir o gerenciador de anúncios de ${c.nome}`}
                      >
                        Gerenciador de anúncios
                      </a>
                    </Button>
                  )}
                  {direcao && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Endereço do gerenciador de ${c.nome}`}
                      onClick={() => setMudar(c)}
                    >
                      {gerenciadores.has(c.id)
                        ? "Trocar endereço"
                        : "Definir gerenciador de anúncios"}
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {mudar && (
        <GerenciadorJanela
          empresa={empresa}
          cliente={mudar}
          atual={gerenciadores?.get(mudar.id) ?? ""}
          fechar={() => setMudar(null)}
        />
      )}
    </div>
  );
}

function GerenciadorJanela({
  empresa,
  cliente,
  atual,
  fechar,
}: {
  empresa: string;
  cliente: Cliente;
  atual: string;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const [endereco, setEndereco] = useState(atual);
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const deu = await gravar(
      () => banco.rpc("salvar_gerenciador", { p_contato: cliente.id, p_endereco: endereco.trim() }),
      endereco.trim() ? "Endereço salvo." : "Endereço tirado.",
    );
    if (deu) fechar();
  };
  return (
    <Janela
      titulo={`Gerenciador de anúncios de ${cliente.nome}`}
      descricao="Cole o endereço do gerenciador de anúncios (BM) deste cliente. Quem cuida do cliente ganha um botão que abre esse endereço; a entrada na plataforma é com o login de cada pessoa."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-3">
        <Campo rotulo="Endereço do gerenciador">
          <Input
            type="url"
            aria-label="Endereço do gerenciador"
            placeholder="https://business.facebook.com/…"
            maxLength={500}
            pattern="https://.+"
            title="O endereço precisa começar com https://"
            value={endereco}
            onChange={(e) => setEndereco(e.target.value)}
          />
        </Campo>
        <p className="text-xs text-muted-foreground">Deixe vazio para tirar o botão.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={endereco.trim() === atual}>
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}
