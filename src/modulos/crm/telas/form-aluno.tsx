import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Campo, Escolha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { executar } from "@/lib/executar";
import { msgErro } from "@/lib/formato";
import { ROTULO_CAMBIO, VIA } from "@/lib/rotulos";
import type { FunilComEtapas, Negocio } from "@/modulos/crm/dados/negocios";
import { entrada } from "@/modulos/crm/regras/etapas";

/** Diz de quem é o telefone quando ele já tem um atendimento em aberto. */
async function atendimentoAberto(telefone: string): Promise<string | null> {
  const chave = await supabase.rpc("chave_telefone", { t: telefone });
  if (chave.error) throw chave.error;
  if (!chave.data) return null;
  const { data, error } = await supabase
    .from("contatos")
    .select("nome,negocios(id,situacao)")
    .eq("empresa_id", VIA)
    .eq("telefone_chave", chave.data)
    .maybeSingle();
  if (error) throw error;
  return data?.negocios.some((n) => n.situacao === "aberto") ? data.nome : null;
}

/**
 * Sem `atual`, cadastra. Com `atual`, edita o cadastro que já existe.
 * `funil` é para cadastrar fora do principal, onde o banco sempre põe o aluno novo.
 */
export function FormAluno({
  atual,
  funil,
  fechar,
}: {
  atual?: Negocio["contato"];
  funil?: FunilComEtapas;
  fechar: () => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    nome: atual?.nome ?? "",
    telefone: atual?.telefone ?? "",
    email: atual?.email ?? "",
    cidade: atual?.cidade ?? "",
    bairro: atual?.bairro ?? "",
    categoria: atual?.aluno?.categoria ?? "",
    cambio: atual?.aluno?.cambio ?? "",
    modelos: atual?.aluno?.modelos ?? "",
    horarios: atual?.aluno?.horarios ?? "",
    origem: atual?.origem ?? "",
    observacao: atual?.observacao ?? "",
  });
  const [licenca, setLicenca] = useState(atual?.aluno?.licenca_aprendizagem ?? false);
  const [salvando, setSalvando] = useState(false);
  const campo = (k: keyof typeof f, max = 200) => ({
    value: f[k],
    maxLength: max,
    onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
  });
  const ou = (v: string) => v.trim() || null;

  async function cadastrar(): Promise<boolean> {
    try {
      const dono = f.telefone.trim() ? await atendimentoAberto(f.telefone) : null;
      if (dono) {
        toast.error(`Este telefone já tem um atendimento aberto, no nome de ${dono}.`);
        return false;
      }
    } catch (e) {
      toast.error(msgErro(e));
      return false;
    }
    const texto = (k: string, v: string) => (v.trim() ? { [k]: v.trim() } : {});
    let id: string | null = null;
    const ok = await executar(async () => {
      const r = await supabase.rpc("cadastrar_aluno", {
        p_nome: f.nome.trim(),
        p_telefone: f.telefone.trim(),
        p_licenca: licenca,
        ...texto("p_email", f.email.toLowerCase()),
        ...texto("p_cidade", f.cidade),
        ...texto("p_bairro", f.bairro),
        ...texto("p_origem", f.origem),
        ...texto("p_categoria", f.categoria),
        ...texto("p_cambio", f.cambio),
        ...texto("p_modelos", f.modelos),
        ...texto("p_horarios", f.horarios),
        ...texto("p_observacao", f.observacao),
      });
      id = r.data;
      return r;
    }, "Aluno cadastrado.");
    const etapa = funil && entrada(funil.etapas);
    if (ok && id && etapa) {
      const negocio: string = id;
      await executar(() =>
        supabase
          .from("negocios")
          .update({ funil_id: funil.id, etapa_id: etapa.id })
          .eq("id", negocio)
          .select("id"),
      );
    }
    return ok;
  }

  async function editar(id: string): Promise<boolean> {
    const contato = await executar(() =>
      supabase
        .from("contatos")
        .update({
          nome: f.nome.trim(),
          telefone: ou(f.telefone),
          email: ou(f.email.toLowerCase()),
          cidade: ou(f.cidade),
          bairro: ou(f.bairro),
          origem: ou(f.origem),
          observacao: ou(f.observacao),
        })
        .eq("id", id)
        .select("id"),
    );
    if (!contato) return false;
    return executar(
      () =>
        supabase
          .from("alunos")
          .upsert({
            contato_id: id,
            categoria: f.categoria || null,
            cambio: f.cambio || null,
            modelos: ou(f.modelos),
            horarios: ou(f.horarios),
            licenca_aprendizagem: licenca,
          })
          .select("contato_id"),
      "Cadastro atualizado.",
    );
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!f.nome.trim()) return;
    setSalvando(true);
    const ok = atual ? await editar(atual.id) : await cadastrar();
    setSalvando(false);
    await qc.invalidateQueries({ queryKey: ["negocios"] });
    if (ok) fechar();
  }

  return (
    <Janela
      larga
      titulo={atual ? `Editar ${atual.nome}` : "Novo aluno"}
      descricao="Para achar o instrutor, a cidade e a categoria são necessárias."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" className="sm:col-span-2">
          <Input aria-label="Nome" required {...campo("nome")} />
        </Campo>
        <Campo rotulo="WhatsApp">
          <Input
            aria-label="WhatsApp"
            inputMode="tel"
            required={!atual}
            {...campo("telefone", 30)}
          />
        </Campo>
        <Campo rotulo="E-mail">
          <Input aria-label="E-mail" type="email" {...campo("email", 255)} />
        </Campo>
        <Campo rotulo="Cidade">
          <Input aria-label="Cidade" {...campo("cidade", 100)} />
        </Campo>
        <Campo rotulo="Bairro">
          <Input aria-label="Bairro" {...campo("bairro", 100)} />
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
        <Campo rotulo="Modelos preferidos">
          <Input aria-label="Modelos preferidos" {...campo("modelos")} />
        </Campo>
        <Campo rotulo="Horários">
          <Input aria-label="Horários" {...campo("horarios")} />
        </Campo>
        <Campo rotulo="Origem" className="sm:col-span-2">
          <Input
            aria-label="Origem"
            placeholder="Indicação, anúncio, Instagram…"
            {...campo("origem")}
          />
        </Campo>
        <Campo rotulo="Observação" className="sm:col-span-2">
          <Textarea aria-label="Observação" {...campo("observacao", 1000)} />
        </Campo>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <Checkbox checked={licenca} onCheckedChange={(v) => setLicenca(v === true)} />
          Já tem a licença de aprendizagem
        </label>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={salvando || !f.nome.trim()}>
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}
