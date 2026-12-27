import { useState } from "react";

import { Cabecalho, Carregando, Falha, Vazio } from "@/components/base";
import { Input } from "@/components/ui/input";
import { fmtData } from "@/lib/formato";
import { useClientesDa } from "@/modulos/crm/dados/empresa";

import { Foto } from "./comum";
import { combina } from "./quadro";
import { PartesDoCliente } from "./responsaveis";

export function Clientes({ empresa }: { empresa: string }) {
  const q = useClientesDa(empresa);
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
