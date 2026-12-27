import { Campo, Escolha } from "@/components/base";
import { Input } from "@/components/ui/input";
import {
  emTexto,
  inteiroCerto,
  valorCerto,
  type Crm,
  type Licenca,
  type Plano,
} from "@/modulos/base/regras/crms";
import { lerReais } from "@/modulos/crm/regras/oportunidade";

const VAZIA = {
  nome: "",
  plano: "",
  primeiro_vencimento: "",
  teste_ate: "",
  usuarios_extra: "",
  canais_extra: "",
  mensalidade: "",
  adicionais: "",
  setup: "",
  contato: "",
  documento: "",
  telefone: "",
  email: "",
};
export type FormLicenca = typeof VAZIA;

export function formDo(c?: Crm): FormLicenca {
  const l = c?.licenca;
  if (!l) return { ...VAZIA, nome: c?.nome ?? "", adicionais: "0" };
  return {
    nome: c.nome,
    plano: l.plano_id,
    primeiro_vencimento: l.primeiro_vencimento,
    teste_ate: l.teste_ate ?? "",
    usuarios_extra: String(l.usuarios_extra),
    canais_extra: String(l.canais_extra),
    mensalidade: emTexto(l.mensalidade),
    adicionais: emTexto(l.adicionais),
    setup: emTexto(l.setup),
    contato: l.contato ?? "",
    documento: l.documento ?? "",
    telefone: l.telefone ?? "",
    email: l.email ?? "",
  };
}

export const licencaPronta = (f: FormLicenca, valores: boolean) =>
  f.nome.trim() !== "" &&
  f.plano !== "" &&
  f.primeiro_vencimento !== "" &&
  inteiroCerto(f.usuarios_extra) &&
  inteiroCerto(f.canais_extra) &&
  (!valores || [f.mensalidade, f.adicionais, f.setup].every(valorCerto));

/** O que as funções do banco esperam. Sem ver valores, eles nem vão. */
export function corpoDa(f: FormLicenca, valores: boolean) {
  const { mensalidade, adicionais, setup, ...resto } = f;
  return {
    ...resto,
    teste_ate: f.teste_ate || null,
    usuarios_extra: Number(f.usuarios_extra),
    canais_extra: Number(f.canais_extra),
    ...(valores && {
      mensalidade: lerReais(mensalidade),
      adicionais: lerReais(adicionais),
      setup: lerReais(setup),
    }),
  };
}

export function CamposLicenca({
  form,
  mudar,
  planos,
  valores,
  contrato,
}: {
  form: FormLicenca;
  mudar: (f: FormLicenca) => void;
  planos: Plano[];
  valores: boolean;
  /** O contrato em vigor. Sem ele, é o primeiro. */
  contrato: Licenca | null;
}) {
  const texto = (
    campo: keyof FormLicenca,
    rotulo: string,
    extra: React.ComponentProps<typeof Input> = {},
  ) => (
    <Campo rotulo={rotulo}>
      <Input
        aria-label={rotulo}
        maxLength={120}
        value={form[campo]}
        onChange={(e) => mudar({ ...form, [campo]: e.target.value })}
        {...extra}
      />
    </Campo>
  );
  function escolherPlano(id: string) {
    const p = planos.find((x) => x.id === id);
    mudar({
      ...form,
      plano: id,
      // Voltar ao plano do contrato devolve o preço combinado.
      mensalidade: emTexto(contrato?.plano_id === id ? contrato.mensalidade : p?.mensalidade),
      setup: contrato ? form.setup : emTexto(p?.setup),
    });
  }
  const numero = { inputMode: "numeric", placeholder: "0" } as const;
  const dinheiro = { inputMode: "decimal" } as const;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {texto("nome", "Nome do cliente")}
      <Campo rotulo="Plano">
        <Escolha
          rotulo="Plano"
          value={form.plano}
          onChange={escolherPlano}
          opcoes={planos
            .filter((p) => p.ativo || p.id === form.plano)
            .map((p) => ({ v: p.id, l: p.nome }))}
        />
      </Campo>
      {texto("primeiro_vencimento", "Primeiro vencimento", { type: "date" })}
      {texto("teste_ate", "Em teste até (opcional)", { type: "date" })}
      {valores && (
        <>
          {texto("mensalidade", "Mensalidade (R$)", dinheiro)}
          {texto("adicionais", "Adicionais por mês (R$)", dinheiro)}
          {!contrato && texto("setup", "Implantação (R$)", dinheiro)}
          <p className="self-end text-xs text-muted-foreground">
            As mensalidades vencem todo mês no dia do primeiro vencimento.
            {!contrato && " A implantação vira cobrança ao salvar. Se já foi paga, use 0."}
          </p>
        </>
      )}
      {texto("usuarios_extra", "Usuários além do plano", numero)}
      {texto("canais_extra", "Canais além do plano", numero)}
      {texto("contato", "Responsável (opcional)")}
      {texto("documento", "CNPJ ou CPF (opcional)")}
      {texto("telefone", "Telefone (opcional)", { type: "tel" })}
      {texto("email", "E-mail de cobrança (opcional)", { type: "email" })}
    </div>
  );
}
