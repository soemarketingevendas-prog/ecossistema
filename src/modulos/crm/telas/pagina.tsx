import { Check, MessageCircle } from "lucide-react";
import { useEffect } from "react";

import { Falha, Vazio } from "@/components/base";
import { Button } from "@/components/ui/button";
import { contarPagina, enviarFormulario, usePagina } from "@/modulos/crm/dados/captacao";
import { origemDe, whatsappDaPagina, type Pagina } from "@/modulos/crm/regras/captacao";

import { CorpoDoFormulario } from "./formulario";

/** A landing page da campanha, aberta a quem não tem login. Não cita a ROTA. */
export function PaginaDaCampanha({ codigo }: { codigo: string }) {
  const q = usePagina(codigo);
  const existe = !!q.data;
  const origem = () => origemDe(window.location.href, document.referrer);

  useEffect(() => {
    if (q.data) document.title = `${q.data.titulo} — ${q.data.empresa}`;
  }, [q.data]);
  useEffect(() => {
    if (existe) contarPagina(codigo, "visita", origemDe(window.location.href, document.referrer));
  }, [codigo, existe]);

  if (q.isPending)
    return <p className="p-8 text-center text-sm text-muted-foreground">Carregando…</p>;
  if (q.isError)
    return (
      <div className="mx-auto max-w-md p-4">
        <Falha erro={{ message: "Não foi possível carregar. Atualize a página." }} />
      </div>
    );
  if (!q.data)
    return (
      <div className="mx-auto max-w-md p-4">
        <Vazio>Esta página não está mais disponível.</Vazio>
      </div>
    );
  return (
    <CorpoDaPagina
      pagina={q.data}
      codigo={codigo}
      enviar={(dados) => enviarFormulario(codigo, { ...dados, origem: origem() })}
      atualizar={() => void q.refetch()}
      aoClicar={() => contarPagina(codigo, "clique", origem())}
    />
  );
}

/** Sem `enviar`, é a prévia: mostra tudo e não manda nem conta nada. */
export function CorpoDaPagina({
  pagina: p,
  codigo,
  enviar,
  atualizar,
  aoClicar,
}: {
  pagina: Pagina;
  codigo: string;
  enviar?: Parameters<typeof CorpoDoFormulario>[0]["enviar"];
  atualizar?: () => void;
  aoClicar?: () => void;
}) {
  return (
    <main data-marca={p.marca} className="bg-background text-foreground">
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-10 md:py-14">
        <header className="grid content-start gap-3">
          <h1 className="text-3xl font-bold break-words md:text-4xl">{p.titulo}</h1>
          {p.subtitulo && (
            <p className="text-lg break-words whitespace-pre-wrap text-muted-foreground">
              {p.subtitulo}
            </p>
          )}
        </header>
        <div className="grid content-start gap-3 md:col-start-2 md:row-span-2 md:row-start-1">
          <CorpoDoFormulario
            form={p}
            {...(enviar && { enviar })}
            {...(atualizar && { atualizar })}
            botao={p.botao}
            naPagina
            semTitulo={p.titulo === p.oferta}
          />
          {p.com_whatsapp && p.whatsapp && (
            <Button asChild variant="outline">
              <a
                href={whatsappDaPagina(p.whatsapp, p.oferta, codigo)}
                target="_blank"
                rel="noreferrer"
                onClick={aoClicar}
              >
                <MessageCircle className="size-4" /> Prefiro falar no WhatsApp
              </a>
            </Button>
          )}
        </div>
        <section
          aria-label="Por que vale a pena"
          className="grid content-start gap-5 md:col-start-1"
        >
          {p.beneficios.length > 0 && (
            <ul className="grid gap-3">
              {p.beneficios.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                  <span className="min-w-0 break-words">{b}</span>
                </li>
              ))}
            </ul>
          )}
          {p.imagem && (
            <img
              src={p.imagem}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full rounded-xl border object-cover"
            />
          )}
        </section>
      </div>
    </main>
  );
}
