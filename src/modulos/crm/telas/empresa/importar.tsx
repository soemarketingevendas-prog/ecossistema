import { useQueryClient } from "@tanstack/react-query";
import { useState, type ChangeEvent } from "react";

import { Campo, Carregando, Escolha, Falha, type Opcao } from "@/components/base";
import { Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { traduzirErro } from "@/lib/executar";
import { useFunisDa, useVendedoresDa } from "@/modulos/crm/dados/empresa";
import { importarContatos, type Resultado } from "@/modulos/crm/dados/importacao";
import {
  adivinharColunas,
  CAMPOS,
  lerPlanilha,
  montarLinhas,
  type CampoDaPlanilha,
} from "@/modulos/crm/regras/planilha";

import { CampoDeOrigem } from "./origem";

type Passo = "arquivo" | "colunas" | "conferencia" | "gravacao";

const NAO_IMPORTAR = "nao";
const SEM_FUNIL = "nenhum";
const SEM_RESPONSAVEL = "ninguem";
const MAX_ERROS = 100;

const OPCOES_CAMPO: Opcao[] = [
  { v: NAO_IMPORTAR, l: "Não importar" },
  ...CAMPOS.map((c) => ({ v: c.v, l: c.l })),
];

const DESCRICAO: Record<Passo, string> = {
  arquivo: "Escolha o arquivo da planilha para começar.",
  colunas: "Diga o que cada coluna da planilha representa.",
  conferencia: "Confira o resumo antes de gravar os contatos.",
  gravacao: "Acompanhe a gravação dos contatos.",
};

interface ColunaVisivel {
  indice: number;
  rotulo: string;
  exemplo: string;
}

function paraCampo(valor: string): CampoDaPlanilha | "" {
  if (valor === NAO_IMPORTAR) return "";
  return CAMPOS.find((c) => c.v === valor)?.v ?? "";
}

function colunasDaTabela(tabela: string[][]): ColunaVisivel[] {
  const total = tabela.reduce((max, l) => Math.max(max, l.length), 0);
  const cabecalho = tabela[0] ?? [];
  const dados = tabela.slice(1);
  const saida: ColunaVisivel[] = [];
  for (let i = 0; i < total; i++) {
    const titulo = (cabecalho[i] ?? "").trim();
    let exemplo = "";
    for (const linha of dados) {
      const celula = (linha[i] ?? "").trim();
      if (celula) {
        exemplo = celula;
        break;
      }
    }
    if (!titulo && !exemplo) continue;
    saida.push({ indice: i, rotulo: titulo || `Coluna ${i + 1}`, exemplo });
  }
  return saida;
}

function ListaDeErros({ erros }: { erros: Resultado["erros"] }) {
  if (erros.length === 0) return null;
  const visiveis = erros.slice(0, MAX_ERROS);
  const deFora = erros.length - visiveis.length;
  return (
    <div className="grid min-w-0 gap-1.5">
      <p className="text-sm font-medium">Erros encontrados</p>
      <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border bg-card text-sm">
        {visiveis.map((e, i) => (
          <li key={`${e.linha}-${i}`} className="grid min-w-0 gap-0.5 px-3 py-2">
            <span className="font-medium break-words">
              Linha {e.linha}
              {e.nome ? ` — ${e.nome}` : ""}
            </span>
            <span className="text-xs text-muted-foreground break-words">{e.motivo}</span>
          </li>
        ))}
      </ul>
      {deFora > 0 && (
        <p className="text-xs text-muted-foreground">
          {deFora === 1
            ? "Mais 1 erro ficou de fora da lista."
            : `Mais ${deFora} erros ficaram de fora da lista.`}
        </p>
      )}
    </div>
  );
}

export function ImportarPlanilha({ empresa, fechar }: { empresa: string; fechar: () => void }) {
  const qc = useQueryClient();
  const funisQ = useFunisDa(empresa);
  const vendedoresQ = useVendedoresDa(empresa, true);

  const [passo, setPasso] = useState<Passo>("arquivo");
  const [lendoArquivo, setLendoArquivo] = useState(false);
  const [erroArquivo, setErroArquivo] = useState<string | null>(null);
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [tabela, setTabela] = useState<string[][]>([]);
  const [colunas, setColunas] = useState<(CampoDaPlanilha | "")[]>([]);
  const [origemPadrao, setOrigemPadrao] = useState("Planilha importada");
  const [funil, setFunil] = useState<string | null>(null);
  const [responsavel, setResponsavel] = useState(SEM_RESPONSAVEL);

  const [conferindo, setConferindo] = useState(false);
  const [conferencia, setConferencia] = useState<Resultado | null>(null);

  const [gravando, setGravando] = useState(false);
  const [andamento, setAndamento] = useState<{ feitas: number; total: number } | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const funis = funisQ.data ?? [];
  const vendedores = vendedoresQ.data ?? [];
  const funilAtual = funil ?? funis[0]?.id ?? SEM_FUNIL;
  const colunasVisiveis = colunasDaTabela(tabela);

  const temNome = colunas.includes("nome");
  const temContato = colunas.includes("telefone") || colunas.includes("email");
  const temOrigem = origemPadrao.trim().length > 0;
  const temEtapa = colunas.includes("etapa");
  const etapaIgnorada = temEtapa && funilAtual === SEM_FUNIL;

  const faltando: string[] = [];
  if (!temNome) faltando.push("Escolha qual coluna é o Nome.");
  if (!temContato) faltando.push("Escolha pelo menos uma coluna de Telefone ou E-mail.");
  if (!temOrigem) faltando.push("Informe a origem para quem não tem origem na planilha.");

  function mudarColuna(indice: number, campo: CampoDaPlanilha | "") {
    setColunas((atual) => atual.map((c, j) => (j === indice ? campo : c)));
  }

  function destino() {
    return {
      empresa,
      funil: funilAtual === SEM_FUNIL ? null : funilAtual,
      responsavel: responsavel === SEM_RESPONSAVEL ? null : responsavel,
    };
  }

  async function escolherArquivo(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setErroArquivo(null);
    setLendoArquivo(true);
    try {
      const lida = await lerPlanilha(arquivo);
      const total = lida.reduce((max, l) => Math.max(max, l.length), 0);
      const titulos = Array.from({ length: total }, (_, i) => lida[0]?.[i] ?? "");
      setTabela(lida);
      setNomeArquivo(arquivo.name);
      setColunas(adivinharColunas(titulos));
      setConferencia(null);
      setResultado(null);
      setPasso("colunas");
    } catch (erro) {
      setErroArquivo(
        erro instanceof Error ? erro.message : "Não foi possível ler o arquivo escolhido.",
      );
      e.target.value = "";
    } finally {
      setLendoArquivo(false);
    }
  }

  async function conferir() {
    if (faltando.length > 0) return;
    setPasso("conferencia");
    setConferindo(true);
    setConferencia(null);
    try {
      const linhas = montarLinhas(tabela, colunas, origemPadrao.trim());
      const res = await importarContatos(linhas, destino(), false);
      setConferencia(res);
    } catch (erro) {
      setConferencia({
        novos: 0,
        existem: 0,
        juntadas: 0,
        erros: [],
        parou: {
          message: erro instanceof Error ? erro.message : "Não foi possível conferir a planilha.",
        },
      });
    } finally {
      setConferindo(false);
    }
  }

  async function importar() {
    if (!conferencia || conferencia.parou || conferencia.novos === 0) return;
    setPasso("gravacao");
    setGravando(true);
    setAndamento(null);
    setResultado(null);
    try {
      const linhas = montarLinhas(tabela, colunas, origemPadrao.trim());
      const res = await importarContatos(linhas, destino(), true, (feitas, total) => {
        setAndamento({ feitas, total });
      });
      setResultado(res);
    } catch (erro) {
      setResultado({
        novos: 0,
        existem: 0,
        juntadas: 0,
        erros: [],
        parou: {
          message: erro instanceof Error ? erro.message : "A importação parou antes de terminar.",
        },
      });
    } finally {
      setGravando(false);
      void qc.invalidateQueries({ queryKey: ["crm", empresa] });
    }
  }

  return (
    <Janela
      titulo="Importar planilha"
      descricao={DESCRICAO[passo]}
      larga
      fechar={gravando ? () => {} : fechar}
    >
      {passo === "arquivo" && (
        <div className="grid min-w-0 gap-4">
          <Campo rotulo="Arquivo da planilha">
            <Input
              type="file"
              aria-label="Arquivo da planilha"
              accept=".xlsx,.csv"
              disabled={lendoArquivo}
              onChange={escolherArquivo}
            />
            <p className="text-xs text-muted-foreground">
              Excel (.xlsx) ou CSV, com os títulos na primeira linha. Até 5.000 contatos.
            </p>
          </Campo>
          {lendoArquivo && <Carregando />}
          {erroArquivo && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive break-words"
            >
              {erroArquivo}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={fechar}>
              Fechar
            </Button>
          </div>
        </div>
      )}

      {passo === "colunas" && (
        <div className="grid min-w-0 gap-4">
          {nomeArquivo && (
            <p className="text-xs text-muted-foreground break-words">Arquivo: {nomeArquivo}</p>
          )}

          {funisQ.isPending || vendedoresQ.isPending ? (
            <Carregando />
          ) : funisQ.isError || vendedoresQ.isError ? (
            <>
              <Falha erro={funisQ.error ?? vendedoresQ.error} />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={fechar}>
                  Fechar
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="grid min-w-0 gap-1.5">
                <div className="hidden px-3 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,13rem)] sm:gap-3">
                  <span>Coluna</span>
                  <span>Exemplo</span>
                  <span>Vai para</span>
                </div>
                <ul className="min-w-0 divide-y rounded-lg border bg-card">
                  {colunasVisiveis.map((col) => (
                    <li
                      key={col.indice}
                      className="grid min-w-0 gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,13rem)] sm:items-center sm:gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground sm:hidden">Coluna</p>
                        <p className="text-sm font-medium break-words">{col.rotulo}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground sm:hidden">Exemplo</p>
                        <p className="text-sm text-muted-foreground break-words">
                          {col.exemplo || "Sem exemplo"}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="mb-1 text-xs text-muted-foreground sm:hidden">Vai para</p>
                        <Escolha
                          rotulo={`Vai para: ${col.rotulo}`}
                          value={colunas[col.indice] || NAO_IMPORTAR}
                          onChange={(v) => mudarColuna(col.indice, paraCampo(v))}
                          opcoes={OPCOES_CAMPO}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="grid min-w-0 gap-1">
                  <CampoDeOrigem valor={origemPadrao} mudar={setOrigemPadrao} />
                  <p className="text-xs text-muted-foreground">
                    Para quem não tem origem na planilha.
                  </p>
                </div>
                <Campo rotulo="Colocar no funil" className="min-w-0">
                  <Escolha
                    rotulo="Colocar no funil"
                    value={funilAtual}
                    onChange={setFunil}
                    opcoes={[
                      { v: SEM_FUNIL, l: "Só contatos, sem oportunidade" },
                      ...funis.map((f) => ({ v: f.id, l: f.nome })),
                    ]}
                  />
                </Campo>
                <Campo rotulo="Responsável" className="min-w-0 sm:col-span-2">
                  <Escolha
                    rotulo="Responsável"
                    value={responsavel}
                    onChange={setResponsavel}
                    opcoes={[
                      { v: SEM_RESPONSAVEL, l: "Ninguém por enquanto" },
                      ...vendedores.map((v) => ({ v, l: v })),
                    ]}
                  />
                </Campo>
              </div>

              {etapaIgnorada && (
                <p
                  role="status"
                  className="rounded-lg border px-3 py-2 text-sm text-muted-foreground break-words"
                >
                  A coluna de etapa do funil será ignorada porque você escolheu importar só
                  contatos, sem oportunidade.
                </p>
              )}

              {faltando.length > 0 && (
                <p role="status" className="text-sm text-muted-foreground break-words">
                  {faltando.join(" ")}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setErroArquivo(null);
                    setPasso("arquivo");
                  }}
                >
                  Trocar arquivo
                </Button>
                <Button
                  type="button"
                  disabled={faltando.length > 0}
                  onClick={() => void conferir()}
                >
                  Conferir
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {passo === "conferencia" && (
        <div className="grid min-w-0 gap-4">
          {conferindo || !conferencia ? (
            <Carregando />
          ) : (
            <>
              {conferencia.parou && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive break-words"
                >
                  {traduzirErro(conferencia.parou)}
                </p>
              )}

              {!conferencia.parou && (
                <>
                  <ul className="grid gap-2 rounded-lg border bg-card p-4 text-sm tabular-nums">
                    <li className="font-medium">
                      {conferencia.novos === 1 ? "1 novo" : `${conferencia.novos} novos`}
                    </li>
                    <li className="text-muted-foreground">
                      {conferencia.existem === 1
                        ? "1 já existe e não muda"
                        : `${conferencia.existem} já existem e não mudam`}
                    </li>
                    {conferencia.juntadas > 0 && (
                      <li className="text-muted-foreground">
                        {conferencia.juntadas === 1
                          ? "1 repetido na planilha, juntado"
                          : `${conferencia.juntadas} repetidos na planilha, juntados`}
                      </li>
                    )}
                    <li className="text-muted-foreground">{conferencia.erros.length} com erro</li>
                  </ul>
                  <ListaDeErros erros={conferencia.erros} />
                </>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setPasso("colunas")}>
                  Voltar
                </Button>
                <Button
                  type="button"
                  disabled={Boolean(conferencia.parou) || conferencia.novos === 0}
                  onClick={() => void importar()}
                >
                  {conferencia.novos === 1
                    ? "Importar 1 contato"
                    : `Importar ${conferencia.novos} contatos`}
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {passo === "gravacao" && (
        <div className="grid min-w-0 gap-4">
          {gravando || !resultado ? (
            <div role="status" className="grid gap-1 rounded-lg border bg-card px-4 py-3 text-sm">
              <p className="font-medium">Importando contatos…</p>
              {andamento && (
                <p className="tabular-nums text-muted-foreground">
                  {andamento.feitas} de {andamento.total}
                </p>
              )}
            </div>
          ) : (
            <>
              {resultado.parou && (
                <div
                  role="alert"
                  className="grid gap-1 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive break-words"
                >
                  <p className="font-medium">{traduzirErro(resultado.parou)}</p>
                  <p>
                    {resultado.novos === 1
                      ? "1 contato entrou."
                      : `${resultado.novos} contatos entraram.`}{" "}
                    Você pode importar a mesma planilha de novo sem repetir ninguém.
                  </p>
                </div>
              )}

              <ul className="grid gap-2 rounded-lg border bg-card p-4 text-sm tabular-nums">
                <li className="font-medium">
                  {resultado.novos === 1
                    ? "1 contato importado"
                    : `${resultado.novos} contatos importados`}
                </li>
                <li className="text-muted-foreground">
                  {resultado.existem === 1
                    ? "1 já existia e não mudou"
                    : `${resultado.existem} já existiam e não mudaram`}
                </li>
                {resultado.juntadas > 0 && (
                  <li className="text-muted-foreground">
                    {resultado.juntadas === 1
                      ? "1 repetido na planilha, juntado"
                      : `${resultado.juntadas} repetidos na planilha, juntados`}
                  </li>
                )}
                <li className="text-muted-foreground">{resultado.erros.length} com erro</li>
              </ul>

              <ListaDeErros erros={resultado.erros} />
            </>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" disabled={gravando} onClick={fechar}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </Janela>
  );
}
