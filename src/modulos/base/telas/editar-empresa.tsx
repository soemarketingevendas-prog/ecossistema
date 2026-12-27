import { useNavigate } from "@tanstack/react-router";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { Campo } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/lib/acesso";
import { MARCAS } from "@/marcas";
import { SEM_COR } from "@/marcas/paleta";
import { useDesativadas, useGravarCrm } from "@/modulos/base/dados/crms";
import { reduzirLogo } from "@/modulos/base/regras/logo";

export interface EmpresaEditavel {
  id: string;
  nome: string;
  cor?: string | undefined;
  logo?: string | undefined;
}

/** Só o diretor do grupo chega aqui, e o banco confere de novo. */
export function EditarEmpresa({
  empresa,
  fechar,
  aoSair,
}: {
  empresa: EmpresaEditavel;
  fechar: () => void;
  /** A empresa deixou de aparecer: foi desativada ou excluída. */
  aoSair?: () => void;
}) {
  const gravar = useGravarCrm();
  const [nome, setNome] = useState(empresa.nome);
  const [cor, setCor] = useState(empresa.cor ?? SEM_COR);
  // undefined: não mexeu. Vazia: tirou.
  const [logo, setLogo] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [passo, setPasso] = useState<"editar" | "desativar" | "excluir">("editar");
  const original = Object.hasOwn(MARCAS, empresa.id);
  const imagem = logo ?? empresa.logo;

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    // Deixa escolher o mesmo arquivo outra vez.
    e.target.value = "";
    if (!arquivo) return;
    try {
      setLogo(await reduzirLogo(arquivo));
    } catch {
      toast.error("Não foi possível ler a imagem. Use PNG, JPG ou WebP.");
    }
  }
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const ok = await gravar(
      "editar_empresa_do_grupo",
      {
        p_empresa: empresa.id,
        p_nome: nome.trim(),
        p_cor: original ? null : cor,
        p_logo: logo ?? null,
      },
      "Empresa atualizada.",
    );
    setEnviando(false);
    if (ok) fechar();
  }
  async function tirar(funcao: string, p: object, aviso: string) {
    const ok = await gravar(funcao, { p_empresa: empresa.id, ...p }, aviso);
    if (ok) aoSair?.();
    return ok;
  }

  if (passo === "desativar")
    return (
      <Confirmar
        titulo={`Desativar ${empresa.nome}`}
        descricao="Ela some das telas de todos e nada é apagado. Dá para reativar na tela de entrada."
        botao="Desativar"
        fechar={fechar}
        aoConfirmar={() =>
          tirar("ativar_empresa_do_grupo", { p_ativa: false }, "Empresa desativada.")
        }
      />
    );
  if (passo === "excluir")
    return (
      <Confirmar
        titulo={`Excluir ${empresa.nome}`}
        descricao="Não dá para desfazer. Apaga a empresa, a configuração e os acessos dela. Com clientes, vendas ou outros registros, o sistema recusa."
        botao="Excluir de vez"
        campo={`Digite ${empresa.nome} para confirmar`}
        fechar={fechar}
        aoConfirmar={(p_nome) => tirar("excluir_empresa_do_grupo", { p_nome }, "Empresa excluída.")}
      />
    );
  return (
    <Janela
      titulo={`Editar ${empresa.nome}`}
      descricao={
        original
          ? "A cor e a logo desta empresa são as oficiais. Aqui muda só o nome."
          : "O endereço da empresa no sistema continua o mesmo."
      }
      fechar={fechar}
    >
      <form onSubmit={enviar} className="grid gap-4">
        <Campo rotulo="Nome da empresa">
          <Input
            aria-label="Nome da empresa"
            maxLength={60}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        {!original && (
          <>
            <Campo rotulo="Cor">
              <Input
                aria-label="Cor"
                type="color"
                className="w-20 p-1"
                value={cor}
                onChange={(e) => setCor(e.target.value)}
              />
            </Campo>
            <Campo rotulo="Logo">
              <Input
                aria-label="Logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void escolher(e)}
              />
            </Campo>
            {imagem && (
              <div className="flex items-center gap-3">
                <div className="w-40">
                  <Logo id={empresa.id} nome={empresa.nome} imagem={imagem} tamanho="grande" />
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setLogo("")}>
                  Tirar logo
                </Button>
              </div>
            )}
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {!original && (
            <>
              <Button type="button" variant="ghost" onClick={() => setPasso("desativar")}>
                Desativar
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="mr-auto text-destructive"
                onClick={() => setPasso("excluir")}
              >
                Excluir
              </Button>
            </>
          )}
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button type="submit" disabled={enviando || nome.trim().length < 2}>
            Salvar
          </Button>
        </div>
      </form>
    </Janela>
  );
}

/** Dentro da empresa, em Acessos. */
export function BotaoEditarEmpresa({ id }: { id: string }) {
  const { empresas, souSuper } = useAcesso();
  const navigate = useNavigate();
  const [aberto, setAberto] = useState(false);
  const empresa = empresas.find((e) => e.id === id);
  if (!souSuper || empresa?.tipo !== "propria") return null;
  return (
    <>
      <Button variant="outline" onClick={() => setAberto(true)}>
        Editar empresa
      </Button>
      {aberto && (
        <EditarEmpresa
          empresa={empresa}
          fechar={() => setAberto(false)}
          aoSair={() => void navigate({ to: "/inicio", replace: true })}
        />
      )}
    </>
  );
}

/** Na tela de entrada: a única forma de trazer de volta uma empresa que saiu das telas. */
export function Desativadas() {
  const q = useDesativadas();
  const gravar = useGravarCrm();
  if (!q.data?.length) return null;
  return (
    <section aria-label="Empresas desativadas" className="mt-4 text-sm">
      <h2 className="font-semibold">Empresas desativadas</h2>
      <ul className="mt-2 divide-y rounded-lg border bg-card">
        {q.data.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0 break-words">{e.nome}</span>
            <Button
              variant="outline"
              size="sm"
              aria-label={`Reativar ${e.nome}`}
              onClick={() =>
                void gravar(
                  "ativar_empresa_do_grupo",
                  { p_empresa: e.id, p_ativa: true },
                  "Empresa reativada.",
                )
              }
            >
              Reativar
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
