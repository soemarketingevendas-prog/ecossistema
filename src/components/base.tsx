import { Fragment, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export function Cabecalho({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descricao && <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>}
      </div>
      {children && <div className="flex max-w-full shrink-0 flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Cartao({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-lg border bg-card p-4", className)}>{children}</div>;
}

export function Vazio({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed bg-card px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function Carregando() {
  return <p className="text-sm text-muted-foreground">Carregando…</p>;
}

export function Falha({ erro }: { erro: unknown }) {
  const msg =
    erro && typeof erro === "object" && "message" in erro && typeof erro.message === "string"
      ? erro.message
      : "Não foi possível carregar. Tente de novo.";
  return <Vazio>{msg}</Vazio>;
}

export function SemPermissao() {
  return <Vazio>Seu perfil não tem acesso a esta tela.</Vazio>;
}

export function Campo({
  rotulo,
  className,
  children,
}: {
  rotulo: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label className="text-sm font-medium">{rotulo}</Label>
      {children}
    </div>
  );
}

export interface Opcao {
  v: string;
  l: string;
  grupo?: string;
}

function agruparOpcoes(opcoes: Opcao[]): [string, Opcao[]][] {
  const grupos = new Map<string, Opcao[]>();
  for (const o of opcoes) {
    const k = o.grupo ?? "";
    const lista = grupos.get(k);
    if (lista) lista.push(o);
    else grupos.set(k, [o]);
  }
  return [...grupos];
}

export function Escolha({
  value,
  onChange,
  opcoes,
  placeholder = "Escolha",
  disabled = false,
  className,
  rotulo,
}: {
  value: string;
  onChange: (v: string) => void;
  opcoes: Opcao[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  rotulo?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={cn("w-full bg-card", className)} aria-label={rotulo ?? placeholder}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {opcoes.some((o) => o.grupo)
          ? agruparOpcoes(opcoes).map(([grupo, itens]) =>
              grupo ? (
                <SelectGroup key={grupo}>
                  <SelectLabel>{grupo}</SelectLabel>
                  {itens.map((o) => (
                    <SelectItem key={o.v} value={o.v}>
                      {o.l}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ) : (
                <Fragment key="">
                  {itens.map((o) => (
                    <SelectItem key={o.v} value={o.v}>
                      {o.l}
                    </SelectItem>
                  ))}
                </Fragment>
              ),
            )
          : opcoes.map((o) => (
              <SelectItem key={o.v} value={o.v}>
                {o.l}
              </SelectItem>
            ))}
      </SelectContent>
    </Select>
  );
}

export function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}
