import { useState, type FormEvent } from "react";

import { Campo, Cartao } from "@/components/base";
import { Janela } from "@/components/janela";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { fmtReais } from "@/lib/semana";
import { useGravarCrm } from "@/modulos/base/dados/crms";
import {
  emTexto,
  inteiroCerto,
  inteiroOuNada,
  valorCerto,
  type Modulo,
  type PainelCrms,
  type Plano,
} from "@/modulos/base/regras/crms";
import { lerReais } from "@/modulos/crm/regras/oportunidade";

import { ListaDeModulos } from "./modulos";

export function Planos({ painel, editar }: { painel: PainelCrms; editar: boolean }) {
  const [aberto, setAberto] = useState<Plano | "novo" | null>(null);
  return (
    <div className="grid gap-3">
      {editar && (
        <Button className="justify-self-start" onClick={() => setAberto("novo")}>
          Novo plano
        </Button>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {painel.planos.map((p) => (
          <li key={p.id}>
            <Cartao className="grid h-full content-start gap-1 text-sm">
              <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold">
                {p.nome} {!p.ativo && <Badge variant="outline">Fora de venda</Badge>}
              </h3>
              {p.mensalidade !== undefined && (
                <p>
                  {fmtReais(p.mensalidade)} por mês, implantação de {fmtReais(p.setup ?? 0)}
                </p>
              )}
              <p className="text-muted-foreground">
                Usuários: {p.max_usuarios ?? "sem limite"}. Canais: {p.max_canais ?? "sem limite"}
              </p>
              <p className="text-muted-foreground">
                Por mês: {p.max_mensagens?.toLocaleString("pt-BR") ?? "sem limite de"} mensagens,{" "}
                {p.max_tokens_ia?.toLocaleString("pt-BR") ?? "sem limite de"} tokens de IA
              </p>
              <p className="text-muted-foreground">
                Módulos:{" "}
                {painel.modulos
                  .filter((m) => p.modulos.includes(m.id))
                  .map((m) => m.nome)
                  .join(", ") || "nenhum"}
              </p>
              {editar && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 justify-self-start"
                  aria-label={`Editar ${p.nome}`}
                  onClick={() => setAberto(p)}
                >
                  Editar
                </Button>
              )}
            </Cartao>
          </li>
        ))}
      </ul>
      {aberto && (
        <Editor
          plano={aberto === "novo" ? undefined : aberto}
          modulos={painel.modulos}
          fechar={() => setAberto(null)}
        />
      )}
    </div>
  );
}

function Editor({
  plano,
  modulos,
  fechar,
}: {
  plano: Plano | undefined;
  modulos: Modulo[];
  fechar: () => void;
}) {
  const gravar = useGravarCrm();
  const [f, setF] = useState({
    nome: plano?.nome ?? "",
    mensalidade: emTexto(plano?.mensalidade),
    setup: emTexto(plano?.setup),
    max_usuarios: emTexto(plano?.max_usuarios),
    max_canais: emTexto(plano?.max_canais),
    max_mensagens: emTexto(plano?.max_mensagens),
    max_tokens_ia: emTexto(plano?.max_tokens_ia),
  });
  const [ligados, setLigados] = useState(plano?.modulos ?? ["crm"]);
  const [ativo, setAtivo] = useState(plano?.ativo ?? true);
  const [enviando, setEnviando] = useState(false);
  const pronto =
    f.nome.trim().length > 1 &&
    valorCerto(f.mensalidade) &&
    valorCerto(f.setup) &&
    inteiroCerto(f.max_usuarios, 1) &&
    inteiroCerto(f.max_canais) &&
    inteiroCerto(f.max_mensagens, 1, 12) &&
    inteiroCerto(f.max_tokens_ia, 1, 12);
  const campo = (id: keyof typeof f, rotulo: string, extra = {}) => (
    <Campo rotulo={rotulo}>
      <Input
        aria-label={rotulo}
        maxLength={60}
        value={f[id]}
        onChange={(e) => setF({ ...f, [id]: e.target.value })}
        {...extra}
      />
    </Campo>
  );
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const ok = await gravar(
      "salvar_plano",
      {
        p: {
          id: plano?.id ?? null,
          nome: f.nome,
          mensalidade: lerReais(f.mensalidade),
          setup: lerReais(f.setup),
          max_usuarios: inteiroOuNada(f.max_usuarios),
          max_canais: inteiroOuNada(f.max_canais),
          max_mensagens: inteiroOuNada(f.max_mensagens),
          max_tokens_ia: inteiroOuNada(f.max_tokens_ia),
          modulos: ligados,
          ativo,
        },
      },
      "Plano salvo.",
    );
    setEnviando(false);
    if (ok) fechar();
  }
  const semLimite = { inputMode: "numeric", placeholder: "Sem limite" };
  return (
    <Janela
      titulo={plano ? `Plano ${plano.nome}` : "Novo plano"}
      descricao="Preço e módulos valem para contratos novos. O limite vale na hora para quem já tem o plano, sem tirar ninguém."
      fechar={fechar}
    >
      <form onSubmit={salvar} className="grid gap-3">
        {campo("nome", "Nome do plano")}
        <div className="grid gap-3 sm:grid-cols-2">
          {campo("mensalidade", "Mensalidade (R$)", { inputMode: "decimal" })}
          {campo("setup", "Implantação (R$)", { inputMode: "decimal" })}
          {campo("max_usuarios", "Limite de usuários", semLimite)}
          {campo("max_canais", "Limite de canais", semLimite)}
          {campo("max_mensagens", "Mensagens por mês", semLimite)}
          {campo("max_tokens_ia", "Uso de IA por mês (tokens)", semLimite)}
        </div>
        <ListaDeModulos
          modulos={modulos}
          ligados={ligados}
          marca=""
          mudar={(id, v) => setLigados((l) => (v ? [...l, id] : l.filter((x) => x !== id)))}
        />
        <label className="flex items-center justify-between gap-3 text-sm">
          À venda
          <Switch aria-label="À venda" checked={ativo} onCheckedChange={setAtivo} />
        </label>
        <Button type="submit" className="justify-self-end" disabled={!pronto || enviando}>
          Salvar plano
        </Button>
      </form>
    </Janela>
  );
}
