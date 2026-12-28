import { useState, type FormEvent } from "react";

import { Campo } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { banco, useGravar, type Contato, type Funil } from "@/modulos/crm/dados/empresa";
import { lerReais } from "@/modulos/crm/regras/oportunidade";

import { CampoDeOrigem } from "./origem";

/** Com funil, cria o contato e já abre a oportunidade. Sem funil, só o contato. */
export function NovaOportunidade({
  empresa,
  funil,
  contato: pronto,
  fechar,
}: {
  empresa: string;
  funil?: Funil;
  /** Quando o contato já existe, só falta abrir a oportunidade. */
  contato?: Contato;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const [f, setF] = useState({
    nome: pronto?.nome ?? "",
    telefone: "",
    email: "",
    cidade: "",
    origem: "",
    valor: "",
  });
  const [enviando, setEnviando] = useState(false);
  const valor = lerReais(f.valor);
  const campo = (chave: keyof typeof f, rotulo: string, tipo = "text") => (
    <Campo rotulo={rotulo}>
      <Input
        type={tipo}
        aria-label={rotulo}
        maxLength={120}
        value={f[chave]}
        onChange={(e) => setF({ ...f, [chave]: e.target.value })}
      />
    </Campo>
  );
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const ok = await gravar(
      async () => {
        if (pronto && funil)
          return banco.rpc("abrir_negocio", {
            p_contato: pronto.id,
            p_funil: funil.id,
            p_valor: valor,
          });
        const contato = await banco.rpc("salvar_contato", {
          p_empresa: empresa,
          p_nome: f.nome.trim(),
          p_telefone: f.telefone.trim() || null,
          p_email: f.email.trim() || null,
          p_cidade: f.cidade.trim() || null,
          p_origem: f.origem.trim() || null,
        });
        if (contato.error || !funil) return contato;
        return banco.rpc("abrir_negocio", {
          p_contato: contato.data,
          p_funil: funil.id,
          p_valor: valor,
        });
      },
      funil ? "Oportunidade criada." : "Contato salvo.",
    );
    setEnviando(false);
    if (ok) fechar();
  }
  return (
    <Janela
      titulo={funil ? "Nova oportunidade" : "Novo contato"}
      descricao={
        funil
          ? `Entra na primeira etapa do funil ${funil.nome}.`
          : "Se o telefone já existir, o cadastro antigo é mantido."
      }
      fechar={fechar}
    >
      <form onSubmit={enviar} className="grid gap-4">
        {!pronto && campo("nome", "Nome")}
        <div className="grid gap-4 sm:grid-cols-2">
          {!pronto && (
            <>
              {campo("telefone", "WhatsApp", "tel")}
              {campo("email", "E-mail", "email")}
              {campo("cidade", "Cidade")}
              <CampoDeOrigem valor={f.origem} mudar={(origem) => setF({ ...f, origem })} />
            </>
          )}
          {funil && campo("valor", "Valor (R$)")}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button
            type="submit"
            disabled={enviando || !f.nome.trim() || (!pronto && !f.origem.trim()) || !(valor >= 0)}
          >
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}
