import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Campo, Escolha, type Opcao } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { executar } from "@/lib/executar";
import { podeApagar, type Etapa } from "@/modulos/crm/regras/etapas";

interface FunilEditavel {
  id: string;
  nome: string;
  ordem: number;
  etapas: Etapa[];
}

export function NovoFunil({
  empresa,
  modelos,
  descricao,
  principal,
  criado,
  atualizar,
  fechar,
}: {
  empresa: string;
  /** Com mais de um, a pessoa escolhe de qual copiar as etapas. */
  modelos: [Opcao, ...Opcao[]];
  descricao: string;
  principal: FunilEditavel | undefined;
  criado: (id: string) => void;
  atualizar: () => Promise<unknown>;
  fechar: () => void;
}) {
  const [modelo, setModelo] = useState(modelos[0].v);
  return (
    <Confirmar
      titulo="Novo funil"
      descricao={descricao}
      campo="Nome do funil"
      botao="Criar funil"
      fechar={fechar}
      aoConfirmar={async (nome) => {
        // O funil novo nasce com a ordem do modelo. O principal vai para o começo antes,
        // senão o banco poderia pôr os próximos leads no funil errado.
        if (principal && principal.ordem > 0) {
          const ok = await executar(() =>
            supabase.from("funis").update({ ordem: 0 }).eq("id", principal.id).select("id"),
          );
          if (!ok) return false;
        }
        let id: string | null = null;
        const ok = await executar(async () => {
          const r = await supabase.rpc("criar_funil", {
            p_empresa: empresa,
            p_modelo: modelo,
            p_nome: nome,
          });
          id = r.data;
          return r;
        }, "Funil criado.");
        await atualizar();
        if (ok && id) criado(id);
        return ok;
      }}
    >
      {modelos.length > 1 && (
        <Campo rotulo="Começar com as etapas de">
          <Escolha
            rotulo="Começar com as etapas de"
            value={modelo}
            onChange={setModelo}
            opcoes={modelos}
          />
        </Campo>
      )}
    </Confirmar>
  );
}

export function EditorFunil({
  funil,
  principal,
  negocios,
  nomes: [um, varios],
  apagado,
  atualizar,
  fechar,
}: {
  funil: FunilEditavel;
  principal: boolean;
  /** Vazio enquanto carrega: sem saber quem está na etapa, não dá para apagar. */
  negocios: { etapa_id: string }[] | undefined;
  /** Como a empresa chama quem está no funil, no singular e no plural. */
  nomes: [string, string];
  apagado: () => void;
  atualizar: () => Promise<unknown>;
  fechar: () => void;
}) {
  const [nome, setNome] = useState(funil.nome);
  const [etapas, setEtapas] = useState<Etapa[]>(funil.etapas);
  const [salvando, setSalvando] = useState(false);
  const [apagando, setApagando] = useState(false);
  const quantos = (etapa: string) => (negocios ?? []).filter((n) => n.etapa_id === etapa).length;

  function trocar(n: number, com: number) {
    const lista = [...etapas];
    const [a, b] = [lista[n], lista[com]];
    if (!a || !b) return;
    lista[n] = b;
    lista[com] = a;
    setEtapas(lista);
  }

  async function gravar(): Promise<boolean> {
    const fora = funil.etapas.filter((e) => !etapas.some((x) => x.id === e.id)).map((e) => e.id);
    // Apaga primeiro: se alguma etapa estiver em uso, o banco recusa e nada mais muda.
    if (
      fora.length > 0 &&
      !(await executar(() => supabase.from("funil_etapas").delete().in("id", fora).select("id")))
    ) {
      return false;
    }
    if (
      nome.trim() !== funil.nome &&
      !(await executar(() =>
        supabase.from("funis").update({ nome: nome.trim() }).eq("id", funil.id).select("id"),
      ))
    ) {
      return false;
    }
    return executar(
      () =>
        supabase
          .from("funil_etapas")
          .upsert(
            etapas.map((e, n) => ({
              id: e.id,
              funil_id: funil.id,
              nome: e.nome.trim(),
              ordem: n + 1,
              tipo: e.tipo,
            })),
          )
          .select("id"),
      "Funil salvo.",
    );
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const ok = await gravar();
    setSalvando(false);
    await atualizar();
    if (ok) fechar();
  }

  if (apagando) {
    return (
      <Confirmar
        titulo={`Apagar o funil ${funil.nome}`}
        descricao={`Não dá para desfazer. Se houver ${um} nele, o banco não deixa apagar.`}
        botao="Apagar funil"
        fechar={() => setApagando(false)}
        aoConfirmar={async () => {
          const ok = await executar(
            () => supabase.from("funis").delete().eq("id", funil.id).select("id"),
            "Funil apagado.",
          );
          if (ok) {
            apagado();
            await atualizar();
          }
          return ok;
        }}
      />
    );
  }
  return (
    <Janela
      larga
      titulo="Editar funil"
      descricao="O lead novo entra na primeira etapa aberta da lista."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4">
        <Campo rotulo="Nome do funil">
          <Input
            aria-label="Nome do funil"
            required
            maxLength={100}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        <ol className="grid gap-3">
          {etapas.map((e, n) => {
            const total = quantos(e.id);
            const nota = e.automatica
              ? "Muda sozinha pela venda"
              : total > 0
                ? `${total} ${total === 1 ? um : varios} aqui: mova antes de apagar`
                : !podeApagar(e, etapas)
                  ? "O sistema precisa desta etapa"
                  : null;
            return (
              <li key={e.id}>
                <div className="flex items-center gap-1">
                  <Input
                    aria-label={`Nome da etapa ${n + 1}`}
                    required
                    maxLength={60}
                    placeholder="Nome da etapa"
                    value={e.nome}
                    onChange={(ev) =>
                      setEtapas(
                        etapas.map((x) => (x.id === e.id ? { ...x, nome: ev.target.value } : x)),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Subir ${e.nome}`}
                    disabled={n === 0}
                    onClick={() => trocar(n, n - 1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Descer ${e.nome}`}
                    disabled={n === etapas.length - 1}
                    onClick={() => trocar(n, n + 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Apagar ${e.nome}`}
                    disabled={!negocios || total > 0 || !podeApagar(e, etapas)}
                    onClick={() => setEtapas(etapas.filter((x) => x.id !== e.id))}
                  >
                    <Trash2 />
                  </Button>
                </div>
                {nota && <p className="mt-1 text-xs text-muted-foreground">{nota}</p>}
              </li>
            );
          })}
        </ol>
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() => {
            const nova: Etapa = {
              id: crypto.randomUUID(),
              chave: null,
              nome: "",
              ordem: 0,
              tipo: "aberta",
              automatica: false,
            };
            // Entra depois da última etapa em que ainda se trabalha o lead.
            const abertas = etapas.filter((e) => e.tipo === "aberta" && !e.automatica);
            const lugar = etapas.indexOf(abertas[abertas.length - 1] as Etapa) + 1;
            setEtapas([...etapas.slice(0, lugar), nova, ...etapas.slice(lugar)]);
          }}
        >
          Nova etapa
        </Button>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          {!principal && (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto text-destructive"
              onClick={() => setApagando(true)}
            >
              Apagar funil
            </Button>
          )}
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={salvando || !nome.trim() || etapas.some((e) => !e.nome.trim())}
          >
            Salvar funil
          </Button>
        </div>
      </form>
    </Janela>
  );
}
