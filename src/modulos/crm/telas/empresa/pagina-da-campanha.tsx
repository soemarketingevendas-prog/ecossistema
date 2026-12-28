import { useState, type FormEvent } from "react";

import { Campo } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAcesso } from "@/lib/acesso";
import { banco, useGravar } from "@/modulos/crm/dados/empresa";
import {
  linkDaPagina,
  perguntasDe,
  type Campanha,
  type Captacao as Dados,
  type Formulario,
} from "@/modulos/crm/regras/captacao";
import { CorpoDaPagina } from "@/modulos/crm/telas/pagina";

/** O formulário como o cliente vê, montado com o que está na tela: serve às prévias. */
export function useFormDaPrevia(empresa: string, d: Dados) {
  const cadastro = useAcesso().empresas.find((e) => e.id === empresa);
  return (c: {
    oferta: string;
    agradecimento: string;
    whatsapp: string | null;
    perguntas: Formulario["perguntas"];
  }): Formulario => ({
    empresa: cadastro?.nome ?? "empresa",
    marca: d.marca,
    cliente: cadastro?.tipo === "cliente",
    cor: cadastro?.cor ?? null,
    logo: cadastro?.logo ?? null,
    oferta: c.oferta || "Oferta da campanha",
    agradecimento: c.agradecimento,
    whatsapp: c.whatsapp || null,
    texto: d.lgpd?.texto ?? "Aqui entra o texto de autorização da empresa.",
    politica: d.lgpd?.politica ?? "#",
    ofertas: d.lgpd?.ofertas ?? "Aqui entra o convite para receber ofertas.",
    versao: "",
    perguntas: c.perguntas,
  });
}

/** A landing page da campanha: textos, prévia, link e números. */
export function PaginaDaCampanhaJanela({
  empresa,
  dados: d,
  campanha: c,
  podeMexer,
  copiar,
  fechar,
}: {
  empresa: string;
  dados: Dados;
  campanha: Campanha;
  podeMexer: boolean;
  copiar: (texto: string, aviso: string) => Promise<void>;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const formDaPrevia = useFormDaPrevia(empresa, d);
  const [previa, setPrevia] = useState(false);
  const [f, setF] = useState({
    titulo: c.pagina?.titulo ?? c.oferta,
    subtitulo: c.pagina?.subtitulo ?? "",
    beneficios: (c.pagina?.beneficios ?? []).join("\n"),
    imagem: c.pagina?.imagem ?? "",
    botao: c.pagina?.botao ?? "Quero saber mais",
    whatsapp: c.pagina?.whatsapp ?? !!c.whatsapp,
  });
  const mudar = (parte: Partial<typeof f>) => setF((antes) => ({ ...antes, ...parte }));
  const beneficios = f.beneficios
    .split("\n")
    .map((b) => b.trim())
    .filter(Boolean);
  const link = linkDaPagina(window.location.origin, c.codigo);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () => banco.rpc("salvar_pagina", { p_campanha: c.id, p: { ...f, beneficios } }),
      c.pagina ? "Página salva." : "Página criada.",
    );
    if (ok) fechar();
  }

  if (previa)
    return (
      <Janela
        larga
        titulo="Como o cliente vê"
        descricao="É só uma prévia: nada é enviado nem contado."
        fechar={() => setPrevia(false)}
      >
        <div className="overflow-hidden rounded-lg border">
          <CorpoDaPagina
            codigo={c.codigo}
            pagina={{
              ...formDaPrevia({ ...c, perguntas: perguntasDe(c.perguntas, d.campos) }),
              titulo: f.titulo || "Título da página",
              subtitulo: f.subtitulo || null,
              beneficios,
              imagem: f.imagem || null,
              botao: f.botao || "Enviar",
              com_whatsapp: f.whatsapp && !!c.whatsapp,
            }}
          />
        </div>
        <Button variant="outline" onClick={() => setPrevia(false)}>
          Voltar para a página
        </Button>
      </Janela>
    );

  return (
    <Janela
      larga
      titulo={`Página de ${c.nome}`}
      descricao="Uma página pronta para receber o anúncio, com o formulário da campanha."
      fechar={fechar}
    >
      {c.pagina && (
        <div className="grid gap-2 rounded-lg border p-3 text-sm">
          <p className="tabular-nums">
            <b>{c.visitas}</b> {c.visitas === 1 ? "visita" : "visitas"} · <b>{c.cliques}</b>{" "}
            {c.cliques === 1 ? "clique no WhatsApp" : "cliques no WhatsApp"} · <b>{c.leads}</b>{" "}
            {c.leads === 1 ? "lead" : "leads"}
          </p>
          <p className="break-all text-muted-foreground">{link}</p>
          {!c.ativa && (
            <p role="status" className="text-muted-foreground">
              A página só abre com a campanha ligada.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void copiar(link, "Link da página copiado.")}
            >
              Copiar link da página
            </Button>
            {c.ativa && (
              <Button asChild variant="outline">
                <a href={link} target="_blank" rel="noreferrer">
                  Abrir a página
                </a>
              </Button>
            )}
          </div>
        </div>
      )}
      <form onSubmit={salvar} className="grid gap-4">
        <fieldset disabled={!podeMexer} className="grid gap-4">
          <Campo rotulo="Título">
            <Input
              required
              aria-label="Título"
              minLength={2}
              maxLength={120}
              value={f.titulo}
              onChange={(e) => mudar({ titulo: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Subtítulo">
            <Textarea
              aria-label="Subtítulo"
              maxLength={300}
              rows={2}
              value={f.subtitulo}
              onChange={(e) => mudar({ subtitulo: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Benefícios, um por linha (até 6)">
            <Textarea
              aria-label="Benefícios, um por linha (até 6)"
              rows={4}
              value={f.beneficios}
              onChange={(e) => mudar({ beneficios: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Link da imagem">
            <Input
              type="url"
              aria-label="Link da imagem"
              placeholder="https://"
              maxLength={500}
              value={f.imagem}
              onChange={(e) => mudar({ imagem: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Texto do botão de enviar">
            <Input
              required
              aria-label="Texto do botão de enviar"
              minLength={2}
              maxLength={40}
              value={f.botao}
              onChange={(e) => mudar({ botao: e.target.value })}
            />
          </Campo>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              aria-label="Mostrar botão de WhatsApp"
              checked={f.whatsapp && !!c.whatsapp}
              disabled={!c.whatsapp}
              onCheckedChange={(whatsapp) => mudar({ whatsapp })}
            />
            {c.whatsapp
              ? "Mostrar botão de WhatsApp"
              : "Para ter o botão de WhatsApp, informe o WhatsApp ao editar a campanha."}
          </label>
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2">
          {podeMexer && c.pagina && (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto text-destructive"
              onClick={() =>
                void gravar(
                  () => banco.rpc("apagar_pagina", { p_campanha: c.id }),
                  "Página tirada do ar.",
                ).then((ok) => ok && fechar())
              }
            >
              Tirar do ar
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => setPrevia(true)}>
            Ver prévia
          </Button>
          {podeMexer && <Button type="submit">Salvar</Button>}
        </div>
      </form>
    </Janela>
  );
}
