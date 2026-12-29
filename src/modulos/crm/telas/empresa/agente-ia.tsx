import { useState, type FormEvent } from "react";

import { Campo, Carregando, Escolha, Falha } from "@/components/base";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAgenteDa } from "@/modulos/crm/dados/automacoes";
import { banco, useCamposDa, useCanaisDa, useGravar } from "@/modulos/crm/dados/empresa";
import {
  AGENTE_PADRAO,
  MAX_PERGUNTAS,
  faltaNoAgente,
  type AgenteIa,
} from "@/modulos/crm/regras/automacoes";

const SEM_CAMPO = "nenhum";

/** O agente de IA do primeiro atendimento. Um por empresa; sem linha no banco, está desligado. */
export function AgenteDeIa({ empresa }: { empresa: string }) {
  const q = useAgenteDa(empresa);
  return (
    <section aria-label="Agente de IA" className="mt-8">
      <h2 className="mb-1 text-lg font-semibold">Agente de IA</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Responde na hora quem escreve no WhatsApp, enquanto nenhuma pessoa da equipe escreveu na
        conversa. Avisa que é um atendimento virtual, faz as perguntas abaixo e passa a conversa
        para o vendedor. Se alguém da equipe assumir ou escrever, ele para.
      </p>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        // A chave refaz o formulário quando o banco devolve outra coisa.
        <AgenteForm
          key={JSON.stringify(q.data)}
          empresa={empresa}
          inicial={q.data ?? AGENTE_PADRAO}
        />
      )}
    </section>
  );
}

function AgenteForm({ empresa, inicial }: { empresa: string; inicial: AgenteIa }) {
  const gravar = useGravar(empresa);
  // Quem não vê os campos ou as conexões fica sem essas escolhas; o resto funciona.
  const campos = (useCamposDa(empresa).data ?? []).filter((c) => c.tipo === "texto");
  const canais = (useCanaisDa(empresa).data ?? []).filter((c) => c.usa_mensagens);
  const [a, setA] = useState<AgenteIa>(inicial);
  const muda = (p: Partial<AgenteIa>) => setA({ ...a, ...p });
  const mudaPergunta = (i: number, p: Partial<AgenteIa["perguntas"][number]>) =>
    muda({ perguntas: a.perguntas.map((x, n) => (n === i ? { ...x, ...p } : x)) });
  const falta = faltaNoAgente(a);
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    void gravar(
      async () =>
        await banco.from("agentes_ia").upsert(
          {
            empresa_id: empresa,
            ...a,
            nome: a.nome.trim(),
            perguntas: a.perguntas.map((p) => ({
              pergunta: p.pergunta.trim(),
              ...(p.campo && { campo: p.campo }),
            })),
          },
          { onConflict: "empresa_id" },
        ),
      a.ligado ? "Agente salvo e ligado." : "Agente salvo. Ele está desligado.",
    );
  };
  return (
    <form onSubmit={salvar} className="grid gap-4 rounded-lg border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <Switch
          aria-label="Ligar o agente de IA"
          checked={a.ligado}
          onCheckedChange={(v) => muda({ ligado: v })}
        />
        <span className="font-medium">{a.ligado ? "Ligado" : "Desligado"}</span>
      </div>
      <Campo rotulo="Nome com que ele se apresenta">
        <Input
          aria-label="Nome do agente"
          maxLength={60}
          placeholder="Assistente da empresa"
          value={a.nome}
          onChange={(e) => muda({ nome: e.target.value })}
        />
      </Campo>
      <Campo rotulo="O que ele deve saber">
        <Textarea
          aria-label="O que ele deve saber"
          rows={6}
          maxLength={6000}
          placeholder="Serviços, preços que ele pode informar, horário, endereço e o que ele não deve prometer."
          value={a.saber}
          onChange={(e) => muda({ saber: e.target.value })}
        />
        <p className="text-muted-foreground">
          Ele só responde com o que estiver escrito aqui. O que não estiver, ele passa para uma
          pessoa.
        </p>
      </Campo>
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 font-medium">Perguntas de qualificação</legend>
        {a.perguntas.length === 0 && (
          <p className="text-muted-foreground">
            Sem perguntas, ele tira a dúvida do cliente e passa a conversa.
          </p>
        )}
        <ol className="grid gap-2">
          {a.perguntas.map((p, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <Input
                aria-label={`Pergunta ${i + 1}`}
                className="min-w-48 flex-1"
                maxLength={200}
                value={p.pergunta}
                onChange={(e) => mudaPergunta(i, { pergunta: e.target.value })}
              />
              {campos.length > 0 && (
                <Escolha
                  rotulo={`Onde guardar a resposta ${i + 1}`}
                  className="w-52"
                  value={p.campo ?? SEM_CAMPO}
                  onChange={(v) => mudaPergunta(i, { campo: v === SEM_CAMPO ? null : v })}
                  opcoes={[
                    { v: SEM_CAMPO, l: "Só na nota do card" },
                    ...campos.map((c) => ({ v: c.id, l: `Campo: ${c.nome}` })),
                  ]}
                />
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => muda({ perguntas: a.perguntas.filter((_, n) => n !== i) })}
              >
                Tirar<span className="sr-only"> a pergunta {i + 1}</span>
              </Button>
            </li>
          ))}
        </ol>
        {a.perguntas.length < MAX_PERGUNTAS && (
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() => muda({ perguntas: [...a.perguntas, { pergunta: "" }] })}
            >
              Adicionar pergunta
            </Button>
          </div>
        )}
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 font-medium">Onde ele atende</legend>
        <label className="flex items-center gap-2">
          <Checkbox
            checked={a.canais === null}
            onCheckedChange={(v) => muda({ canais: v === true ? null : [] })}
          />
          Em todos os números de WhatsApp
        </label>
        {a.canais !== null &&
          canais.map((c) => (
            <label key={c.id} className="flex items-center gap-2 pl-6">
              <Checkbox
                checked={a.canais?.includes(c.id) ?? false}
                onCheckedChange={(v) =>
                  muda({
                    canais:
                      v === true
                        ? [...(a.canais ?? []), c.id]
                        : (a.canais ?? []).filter((x) => x !== c.id),
                  })
                }
              />
              {c.nome}
            </label>
          ))}
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 font-medium">Limites</legend>
        <label className="flex flex-wrap items-center gap-2">
          Até
          <Input
            type="number"
            aria-label="Mensagens por conversa"
            className="w-24"
            min={1}
            max={30}
            value={a.max_conversa || ""}
            onChange={(e) => muda({ max_conversa: Number(e.target.value) })}
          />
          mensagens por conversa e
          <Input
            type="number"
            aria-label="Mensagens por dia"
            className="w-24"
            min={1}
            max={5000}
            value={a.max_dia || ""}
            onChange={(e) => muda({ max_dia: Number(e.target.value) })}
          />
          por dia na empresa.
        </label>
        <p className="text-muted-foreground">
          Ao chegar no limite, ele avisa o cliente e passa a conversa para uma pessoa.
        </p>
      </fieldset>
      <p className="text-muted-foreground">
        Para gerar a resposta, o texto da conversa é enviado ao provedor de IA. O nome, o telefone e
        os dados do card do cliente não são enviados. A política de privacidade da empresa precisa
        informar esse uso.
      </p>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {falta && <p className="text-destructive">{falta}</p>}
        <Button type="submit" disabled={falta !== null}>
          Salvar agente
        </Button>
      </div>
    </form>
  );
}
