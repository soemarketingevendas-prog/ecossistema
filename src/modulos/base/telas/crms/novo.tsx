import { useState, type FormEvent } from "react";

import { Campo, Escolha } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { useGravarCrm } from "@/modulos/base/dados/crms";
import { mexeValores, type PainelCrms } from "@/modulos/base/regras/crms";

import { CamposLicenca, corpoDa, formDo, licencaPronta } from "./campos-licenca";
import { ListaDeModulos } from "./modulos";

export function NovoCrm({
  painel,
  abrir,
  fechar,
}: {
  painel: PainelCrms;
  abrir: (id: string) => void;
  fechar: () => void;
}) {
  const valores = mexeValores(useAcesso());
  const gravar = useGravarCrm();
  const [tipo, setTipo] = useState("cliente");
  const [marca, setMarca] = useState("");
  const [admin, setAdmin] = useState("");
  const [form, setForm] = useState(formDo());
  const [modulos, setModulos] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const doGrupo = painel.crms.filter((c) => c.tipo === "propria");
  const externo = tipo === "cliente";
  const pronto = externo
    ? marca !== "" && admin.trim() !== "" && modulos.length > 0 && licencaPronta(form, valores)
    : marca !== "";

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!externo) {
      fechar();
      abrir(doGrupo.find((c) => c.marca === marca)?.id ?? "");
      return;
    }
    setEnviando(true);
    const ok = await gravar(
      "criar_crm",
      { p: { ...corpoDa(form, valores), marca, admin: admin.trim(), modulos } },
      "CRM criado. O administrador já pode criar a senha na tela de entrada.",
    );
    setEnviando(false);
    if (ok) fechar();
  }

  return (
    <Janela
      larga
      titulo="Novo CRM"
      descricao="Interno é de uma empresa do grupo. Externo é de um cliente que compra o acesso."
      fechar={fechar}
    >
      <form onSubmit={enviar} className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Para quem">
            <Escolha
              rotulo="Para quem"
              value={tipo}
              onChange={setTipo}
              opcoes={[
                { v: "cliente", l: "Cliente externo" },
                { v: "propria", l: "Empresa do grupo (interno)" },
              ]}
            />
          </Campo>
          <Campo rotulo={externo ? "Empresa que vendeu" : "Empresa"}>
            <Escolha
              rotulo={externo ? "Empresa que vendeu" : "Empresa"}
              value={marca}
              onChange={setMarca}
              opcoes={doGrupo.map((c) => ({ v: c.marca, l: c.nome }))}
            />
          </Campo>
        </div>
        {externo ? (
          <>
            <p className="text-sm text-muted-foreground">
              O cliente nasce com o padrão da empresa que vendeu: funis, checklist, produtos,
              campos, etiquetas e departamentos.
            </p>
            <CamposLicenca
              contrato={null}
              form={form}
              planos={painel.planos}
              valores={valores}
              mudar={(f) => {
                if (f.plano !== form.plano)
                  setModulos(painel.planos.find((p) => p.id === f.plano)?.modulos ?? []);
                setForm(f);
              }}
            />
            <Campo rotulo="E-mail do administrador do cliente">
              <Input
                aria-label="E-mail do administrador do cliente"
                type="email"
                maxLength={255}
                value={admin}
                onChange={(e) => setAdmin(e.target.value)}
              />
            </Campo>
            <div className="grid gap-1.5">
              <h3 className="text-sm font-medium">Módulos</h3>
              <ListaDeModulos
                modulos={painel.modulos}
                ligados={modulos}
                // Cliente nunca recebe o módulo de aulas, nem o da Via Direta.
                marca=""
                mudar={(id, v) =>
                  setModulos((atual) => (v ? [...atual, id] : atual.filter((x) => x !== id)))
                }
              />
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            As empresas do grupo já têm CRM. O próximo passo é escolher os módulos dela.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button type="submit" disabled={!pronto || enviando}>
            {externo ? "Criar CRM" : "Escolher módulos"}
          </Button>
        </div>
      </form>
    </Janela>
  );
}
