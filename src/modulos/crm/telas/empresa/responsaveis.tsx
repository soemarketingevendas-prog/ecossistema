import { useState } from "react";

import { Carregando, Escolha, Falha } from "@/components/base";
import { Confirmar } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { useAcesso } from "@/lib/acesso";
import {
  banco,
  useClientesDa,
  useGravar,
  usePartesDa,
  useQuemCuida,
  type Negocio,
  type ParteDoCliente,
} from "@/modulos/crm/dados/empresa";
import {
  escolhaInicial,
  faltaNaVenda,
  nomeDeQuemCuida,
  paraGravar,
} from "@/modulos/crm/regras/responsaveis";

/** Marca o que foi vendido e quem cuida de cada parte. */
export function JanelaDeResponsaveis({
  empresa,
  titulo,
  descricao,
  botao,
  atuais = [],
  salvar,
  fechar,
}: {
  empresa: string;
  titulo: string;
  descricao: string;
  botao: string;
  atuais?: ParteDoCliente[];
  salvar: (partes: ReturnType<typeof paraGravar>) => Promise<boolean>;
  fechar: () => void;
}) {
  const partes = usePartesDa(empresa);
  const pessoas = useQuemCuida(empresa);
  // Só o que a pessoa mexeu; o resto segue a sugestão.
  const [mudou, setMudou] = useState<Record<string, { marcada: boolean; quem: string }>>({});
  const erro = partes.error ?? pessoas.error;
  const lista = pessoas.data ?? [];
  const mostradas = (partes.data ?? []).filter(
    (p) => p.ativo || atuais.some((a) => a.parte === p.id),
  );
  const escolha = {
    ...escolhaInicial(mostradas, lista, atuais),
    ...mudou,
  };
  const falta = faltaNaVenda(mostradas, escolha);
  return (
    <Confirmar
      titulo={titulo}
      descricao={descricao}
      botao={botao}
      bloqueado={!partes.data || !pessoas.data || falta !== null}
      fechar={fechar}
      aoConfirmar={() => salvar(paraGravar(escolha))}
    >
      {erro ? (
        <Falha erro={erro} />
      ) : !partes.data || !pessoas.data ? (
        <Carregando />
      ) : (
        <>
          <ul className="grid gap-3">
            {mostradas.map((p) => {
              const { marcada, quem } = escolha[p.id]!;
              const feita = atuais.some((a) => a.parte === p.id && a.feita_em);
              const mudar = (parte: Partial<{ marcada: boolean; quem: string }>) =>
                setMudou((m) => ({ ...m, [p.id]: { marcada, quem, ...parte } }));
              return (
                <li key={p.id} className="grid gap-2 rounded-lg border p-3">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="size-5 accent-foreground"
                      checked={marcada}
                      disabled={feita}
                      onChange={() => mudar({ marcada: !marcada })}
                    />
                    <span className="min-w-0 break-words">
                      {p.nome}
                      {feita && " (já concluída)"}
                    </span>
                  </label>
                  {marcada && (
                    <Escolha
                      rotulo={`Quem cuida de ${p.nome}`}
                      placeholder="Escolha quem cuida"
                      disabled={feita}
                      value={quem}
                      onChange={(v) => mudar({ quem: v })}
                      opcoes={[
                        ...lista.map((x) => ({ v: x.email, l: nomeDeQuemCuida(x) })),
                        // Quem saiu da empresa continua aparecendo até alguém trocar.
                        ...(quem && !lista.some((x) => x.email === quem)
                          ? [{ v: quem, l: `${quem} (sem acesso)` }]
                          : []),
                      ]}
                    />
                  )}
                </li>
              );
            })}
          </ul>
          {falta && <p className="text-sm text-muted-foreground">{falta}</p>}
        </>
      )}
    </Confirmar>
  );
}

/** Na ficha da venda ganha: quem cuida de cada parte. Depois de escolhidos, só a direção troca. */
export function QuemCuida({
  empresa,
  negocio: n,
  podeMudar,
}: {
  empresa: string;
  negocio: Negocio;
  podeMudar: boolean;
}) {
  const direcao = useAcesso().pode(empresa, "admin");
  const catalogo = usePartesDa(empresa);
  const clientes = useClientesDa(empresa);
  const gravar = useGravar(empresa);
  const [aberta, setAberta] = useState(false);
  const cliente = clientes.data?.find((c) => c.id === n.contato_id);
  const atuais = (cliente?.partes ?? []).filter((p) => p.negocio === n.id);
  const temOpcao = catalogo.data?.some((p) => p.ativo) ?? false;
  // Sem o cliente na lista (prospecção), não há venda para dividir.
  if (!cliente || (atuais.length === 0 && !temOpcao)) return null;
  return (
    <section aria-label="Quem cuida" className="grid gap-2 rounded-lg border p-3">
      <h3 className="text-sm font-medium">Quem cuida</h3>
      {atuais.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ninguém foi escolhido nesta venda.</p>
      ) : (
        <PartesDoCliente partes={atuais} />
      )}
      {(direcao || (podeMudar && atuais.length === 0)) && (
        <Button type="button" variant="outline" onClick={() => setAberta(true)}>
          {atuais.length === 0 ? "Escolher responsáveis" : "Trocar responsáveis"}
        </Button>
      )}
      {aberta && (
        <JanelaDeResponsaveis
          empresa={empresa}
          titulo={`Responsáveis por ${n.contato.nome}`}
          descricao="Cada pessoa recebe a atividade e passa a ver este cliente."
          botao="Salvar responsáveis"
          atuais={atuais}
          fechar={() => setAberta(false)}
          salvar={(partes) =>
            gravar(
              () => banco.rpc("definir_responsaveis", { p_negocio: n.id, p_partes: partes }),
              "Responsáveis salvos.",
            )
          }
        />
      )}
    </section>
  );
}

export function PartesDoCliente({ partes }: { partes: ParteDoCliente[] }) {
  return (
    <ul className="grid gap-1 text-sm">
      {partes.map((p) => (
        <li key={`${p.negocio}-${p.parte}`} className="min-w-0 break-words">
          <span className="font-medium">{p.nome}:</span> {p.responsavel}
          <span className="text-muted-foreground">
            {p.feita_em ? " (concluída)" : " (em andamento)"}
          </span>
        </li>
      ))}
    </ul>
  );
}
