import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Carregando, Falha, Vazio } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  salvarEtapasDoAcesso,
  useFunisComEtapas,
  useLimitesDeEtapa,
} from "@/modulos/base/dados/etapas-do-acesso";
import {
  etapasValidas,
  resumoDasEtapas,
  type FunilComEtapas,
} from "@/modulos/base/regras/etapas-do-acesso";

export function ResumoDeEtapas({ acesso, empresa }: { acesso: string; empresa: string }) {
  const marcadas = useLimitesDeEtapa().data?.get(acesso);
  if (!marcadas) return null;
  return <ResumoComFunis marcadas={marcadas} empresa={empresa} />;
}

function ResumoComFunis({ marcadas, empresa }: { marcadas: string[]; empresa: string }) {
  const funis = useFunisComEtapas(empresa).data;
  if (!funis) return null;
  return (
    <p className="mt-0.5 text-xs break-words text-muted-foreground">
      Etapas: {resumoDasEtapas(marcadas, funis)}
    </p>
  );
}

export function EtapasDoAcesso({
  acesso,
  empresa,
  nome,
  fechar,
}: {
  acesso: string;
  empresa: string;
  nome: string;
  fechar: () => void;
}) {
  const limitesQ = useLimitesDeEtapa();
  const funisQ = useFunisComEtapas(empresa);

  if (limitesQ.isPending || funisQ.isPending) return <Carregando />;
  if (limitesQ.isError) {
    return (
      <div className="grid gap-3">
        <Falha erro={limitesQ.error} />
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={fechar}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }
  if (funisQ.isError) {
    return (
      <div className="grid gap-3">
        <Falha erro={funisQ.error} />
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={fechar}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  const funis = funisQ.data;
  if (!funis.some((f) => f.etapas.length > 0)) {
    return (
      <div className="grid gap-3">
        <Vazio>Nenhum funil com etapas cadastrado nesta empresa.</Vazio>
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={fechar}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <FormularioEtapas
      key={`${acesso}-${empresa}`}
      acesso={acesso}
      empresa={empresa}
      nome={nome}
      funis={funis}
      atual={limitesQ.data.get(acesso)}
      fechar={fechar}
    />
  );
}

function FormularioEtapas({
  acesso,
  empresa,
  nome,
  funis,
  atual,
  fechar,
}: {
  acesso: string;
  empresa: string;
  nome: string;
  funis: FunilComEtapas[];
  atual: string[] | undefined;
  fechar: () => void;
}) {
  const qc = useQueryClient();
  const temLimite = atual !== undefined;
  const [modo, setModo] = useState<"todas" | "marcadas">(temLimite ? "marcadas" : "todas");
  const [selecionadas, setSelecionadas] = useState<string[]>(() =>
    atual ? etapasValidas(atual, funis) : [],
  );
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  function alternarEtapa(id: string, marcada: boolean) {
    setAviso(null);
    setSelecionadas((lista) =>
      marcada ? (lista.includes(id) ? lista : [...lista, id]) : lista.filter((x) => x !== id),
    );
  }

  async function salvar() {
    if (modo === "todas") {
      if (!temLimite) {
        fechar();
        return;
      }
      setSalvando(true);
      const ok = await salvarEtapasDoAcesso(acesso, empresa, null);
      setSalvando(false);
      if (ok) {
        await qc.invalidateQueries({ queryKey: ["acesso-etapas"] });
        fechar();
      }
      return;
    }

    const ordenadas = etapasValidas(selecionadas, funis);
    if (ordenadas.length === 0) {
      setAviso("Marque pelo menos uma etapa.");
      return;
    }

    setSalvando(true);
    const ok = await salvarEtapasDoAcesso(acesso, empresa, ordenadas);
    setSalvando(false);
    if (ok) {
      await qc.invalidateQueries({ queryKey: ["acesso-etapas"] });
      fechar();
    }
  }

  const idTodas = `etapas-${acesso}-todas`;
  const idMarcadas = `etapas-${acesso}-marcadas`;

  return (
    <div className="grid gap-3">
      <p className="text-xs text-muted-foreground">
        A pessoa só vê e move oportunidades entre as etapas marcadas. O contato continua visível.
      </p>
      <RadioGroup
        aria-label={`Etapas do funil de ${nome}`}
        value={modo}
        onValueChange={(v) => {
          setModo(v as "todas" | "marcadas");
          setAviso(null);
        }}
        className="flex flex-wrap gap-x-4 gap-y-2"
      >
        <label htmlFor={idTodas} className="flex cursor-pointer items-center gap-2 text-sm">
          <RadioGroupItem id={idTodas} value="todas" />
          <span>Vê todas as etapas</span>
        </label>
        <label htmlFor={idMarcadas} className="flex cursor-pointer items-center gap-2 text-sm">
          <RadioGroupItem id={idMarcadas} value="marcadas" />
          <span>Vê só as etapas marcadas</span>
        </label>
      </RadioGroup>

      {modo === "marcadas" && (
        <div className="grid gap-3">
          {funis
            .filter((f) => f.etapas.length > 0)
            .map((f) => (
              <fieldset key={f.id} className="grid gap-2">
                <legend className="mb-1 text-sm font-medium">{f.nome}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {f.etapas.map((etapa) => {
                    const id = `etapa-${acesso}-${etapa.id}`;
                    return (
                      <label
                        key={etapa.id}
                        htmlFor={id}
                        className="flex cursor-pointer items-center gap-2 text-sm"
                      >
                        <Checkbox
                          id={id}
                          checked={selecionadas.includes(etapa.id)}
                          onCheckedChange={(v) => alternarEtapa(etapa.id, v === true)}
                        />
                        <span className="min-w-0 break-words">{etapa.nome}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
        </div>
      )}

      {aviso && (
        <p role="alert" className="text-sm text-destructive">
          {aviso}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" disabled={salvando} onClick={() => void salvar()}>
          Salvar etapas
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={salvando} onClick={fechar}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
