import { Settings2, Trash2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { Campo, Carregando, Escolha, Falha } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  banco,
  useCamposDa,
  useGravar,
  useNegociosDa,
  usePartesDa,
  useProdutosDa,
  useQuemCuida,
  type CampoProprio,
  type Funil,
  type Produto,
} from "@/modulos/crm/dados/empresa";
import { chaveDoCampo, lerReais } from "@/modulos/crm/regras/oportunidade";
import {
  nomeDeQuemCuida,
  type ParteDaVenda,
  type PessoaQueCuida,
} from "@/modulos/crm/regras/responsaveis";
import { EditorFunil, NovoFunil } from "@/modulos/crm/telas/editor-funil";

const TIPOS = [
  { v: "texto", l: "Texto" },
  { v: "numero", l: "Número" },
  { v: "data", l: "Data" },
  { v: "sim_nao", l: "Sim ou não" },
  { v: "lista", l: "Lista de opções" },
];

/** Botão "Configurar" do pipeline. Só para a direção e o gestor de CRM: quem chama confere. */
export function Configurar({
  empresa,
  funil,
  principal,
  desenha,
  escolher,
  atualizar,
}: {
  empresa: string;
  funil: Funil | undefined;
  principal: Funil | undefined;
  /** Mostra etapas, checklist e funil novo. Espelha public.cuida_do_sensivel(). */
  desenha: boolean;
  escolher: (id: string) => void;
  atualizar: () => Promise<unknown>;
}) {
  const [janela, setJanela] = useState<
    "editar" | "novo" | "checklist" | "produtos" | "campos" | "partes" | null
  >(null);
  const negocios = useNegociosDa(empresa);
  const fechar = () => setJanela(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            <Settings2 className="size-4" /> Configurar
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {desenha && funil && (
            <>
              <DropdownMenuItem onSelect={() => setJanela("editar")}>
                Etapas do funil {funil.nome}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setJanela("checklist")}>
                Checklist do funil {funil.nome}
              </DropdownMenuItem>
            </>
          )}
          {desenha && (
            <>
              <DropdownMenuItem onSelect={() => setJanela("novo")}>Novo funil</DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem onSelect={() => setJanela("produtos")}>Produtos</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setJanela("campos")}>Campos da ficha</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setJanela("partes")}>
            Responsáveis da venda
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {janela === "novo" && (
        <NovoFunil
          empresa={empresa}
          modelos={[
            { v: "venda", l: "Venda" },
            { v: "prospeccao", l: "Prospecção" },
          ]}
          descricao="Ele começa com etapas prontas. Depois você muda como quiser."
          principal={principal}
          criado={escolher}
          atualizar={atualizar}
          fechar={fechar}
        />
      )}
      {janela === "editar" && funil && (
        <EditorFunil
          key={funil.id}
          funil={funil}
          principal={funil.id === principal?.id}
          negocios={negocios.data}
          nomes={["oportunidade", "oportunidades"]}
          apagado={() => {
            escolher("");
            fechar();
          }}
          atualizar={atualizar}
          fechar={fechar}
        />
      )}
      {janela === "checklist" && funil && (
        <Checklist empresa={empresa} funil={funil} fechar={fechar} />
      )}
      {janela === "produtos" && <Produtos empresa={empresa} fechar={fechar} />}
      {janela === "campos" && <Campos empresa={empresa} fechar={fechar} />}
      {janela === "partes" && <Partes empresa={empresa} fechar={fechar} />}
    </>
  );
}

function Lista({ children, vazio }: { children: ReactNode[]; vazio: string }) {
  if (children.length === 0) return <p className="text-sm text-muted-foreground">{vazio}</p>;
  return <ul className="divide-y rounded-lg border">{children}</ul>;
}

function Checklist({
  empresa,
  funil,
  fechar,
}: {
  empresa: string;
  funil: Funil;
  fechar: () => void;
}) {
  const gravar = useGravar(empresa);
  const [texto, setTexto] = useState("");
  const [apagar, setApagar] = useState<{ id: string; texto: string } | null>(null);

  async function criar(e: FormEvent) {
    e.preventDefault();
    const ordem = (funil.checklist.at(-1)?.ordem ?? 0) + 1;
    const ok = await gravar(
      () =>
        banco
          .from("funil_checklist")
          .insert({ funil_id: funil.id, texto: texto.trim(), ordem })
          .select("id"),
      "Item criado.",
    );
    if (ok) setTexto("");
  }
  if (apagar)
    return (
      <Confirmar
        titulo={`Apagar "${apagar.texto}"`}
        descricao="O item some de todas as oportunidades deste funil, inclusive onde já foi marcado."
        botao="Apagar item"
        fechar={() => setApagar(null)}
        aoConfirmar={() =>
          gravar(
            () => banco.from("funil_checklist").delete().eq("id", apagar.id).select("id"),
            "Item apagado.",
          )
        }
      />
    );
  return (
    <Janela
      titulo={`Checklist do funil ${funil.nome}`}
      descricao="A venda só pode ser marcada como ganha com todos os itens feitos."
      fechar={fechar}
    >
      <Lista vazio="Nenhum item. A venda pode ser ganha sem conferência.">
        {funil.checklist.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
            <span className="min-w-0 break-words">{i.texto}</span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Apagar ${i.texto}`}
              onClick={() => setApagar(i)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </Lista>
      <form onSubmit={criar} className="flex gap-2">
        <Input
          aria-label="Novo item"
          placeholder="Ex.: Contrato assinado"
          maxLength={120}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <Button type="submit" disabled={!texto.trim()}>
          Adicionar
        </Button>
      </form>
    </Janela>
  );
}

function Produtos({ empresa, fechar }: { empresa: string; fechar: () => void }) {
  const q = useProdutosDa(empresa);
  const gravar = useGravar(empresa);
  const [nome, setNome] = useState("");
  const [preco, setPreco] = useState("");

  async function criar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () =>
        banco
          .from("produtos")
          .insert({ empresa_id: empresa, nome: nome.trim(), preco: lerReais(preco), ativo: true })
          .select("id"),
      "Produto criado.",
    );
    if (!ok) return;
    setNome("");
    setPreco("");
  }
  return (
    <Janela
      larga
      titulo="Produtos"
      descricao="Mudar o preço vale para as próximas oportunidades. As que já têm o produto ficam como estão."
      fechar={fechar}
    >
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <Lista vazio="Nenhum produto cadastrado.">
          {q.data.map((p) => (
            <LinhaDoProduto key={p.id} empresa={empresa} produto={p} />
          ))}
        </Lista>
      )}
      <form onSubmit={criar} className="flex flex-wrap items-end gap-2">
        <Campo rotulo="Novo produto" className="min-w-40 flex-1">
          <Input
            aria-label="Novo produto"
            maxLength={120}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Preço (R$)" className="w-32">
          <Input
            aria-label="Preço (R$)"
            inputMode="decimal"
            value={preco}
            onChange={(e) => setPreco(e.target.value)}
          />
        </Campo>
        <Button type="submit" disabled={!nome.trim() || !(lerReais(preco) >= 0)}>
          Adicionar
        </Button>
      </form>
    </Janela>
  );
}

function LinhaDoProduto({ empresa, produto: p }: { empresa: string; produto: Produto }) {
  const gravar = useGravar(empresa);
  const original = String(p.preco).replace(".", ",");
  const [nome, setNome] = useState(p.nome);
  const [preco, setPreco] = useState(original);
  const mudou = nome.trim() !== p.nome || preco !== original;
  const mudar = (dados: Partial<Produto>, aviso: string) =>
    void gravar(() => banco.from("produtos").update(dados).eq("id", p.id).select("id"), aviso);
  return (
    <li className={`flex flex-wrap items-center gap-2 p-2 ${p.ativo ? "" : "opacity-60"}`}>
      <Input
        aria-label={`Nome de ${p.nome}`}
        className="min-w-40 flex-1"
        maxLength={120}
        value={nome}
        onChange={(e) => setNome(e.target.value)}
      />
      <Input
        aria-label={`Preço de ${p.nome}`}
        className="w-28"
        inputMode="decimal"
        value={preco}
        onChange={(e) => setPreco(e.target.value)}
      />
      {mudou ? (
        <Button
          disabled={!nome.trim() || !(lerReais(preco) >= 0)}
          onClick={() => mudar({ nome: nome.trim(), preco: lerReais(preco) }, "Produto salvo.")}
        >
          Salvar
        </Button>
      ) : (
        <Button
          variant="outline"
          onClick={() =>
            mudar({ ativo: !p.ativo }, p.ativo ? "Produto desativado." : "Produto ativado.")
          }
        >
          {p.ativo ? "Desativar" : "Ativar"}
        </Button>
      )}
    </li>
  );
}

function Campos({ empresa, fechar }: { empresa: string; fechar: () => void }) {
  const q = useCamposDa(empresa);
  const gravar = useGravar(empresa);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState("texto");
  const [opcoes, setOpcoes] = useState("");
  const [apagar, setApagar] = useState<CampoProprio | null>(null);
  const lista = [
    ...new Set(
      opcoes
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  ];
  const pronto = chaveDoCampo(nome) !== "" && (tipo !== "lista" || lista.length > 1);

  async function criar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () =>
        banco
          .from("campos")
          .insert({
            empresa_id: empresa,
            alvo: "negocio",
            chave: chaveDoCampo(nome),
            nome: nome.trim(),
            tipo,
            opcoes: tipo === "lista" ? lista : null,
            ordem: (q.data?.length ?? 0) + 1,
          })
          .select("id"),
      "Campo criado.",
    );
    if (!ok) return;
    setNome("");
    setOpcoes("");
  }
  if (apagar)
    return (
      <Confirmar
        titulo={`Apagar o campo ${apagar.nome}`}
        descricao="Ele some da ficha de todas as oportunidades."
        botao="Apagar campo"
        fechar={() => setApagar(null)}
        aoConfirmar={() =>
          gravar(
            () => banco.from("campos").delete().eq("id", apagar.id).select("id"),
            "Campo apagado.",
          )
        }
      />
    );
  return (
    <Janela
      titulo="Campos da ficha"
      descricao="O que esta empresa quer anotar em cada oportunidade, além do que já existe."
      fechar={fechar}
    >
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <Lista vazio="Nenhum campo criado.">
          {q.data.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
              <span className="min-w-0">
                <span className="block break-words">{c.nome}</span>
                <span className="block text-xs break-words text-muted-foreground">
                  {c.opcoes?.join(", ") ?? TIPOS.find((t) => t.v === c.tipo)?.l}
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Apagar ${c.nome}`}
                onClick={() => setApagar(c)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </Lista>
      )}
      <form onSubmit={criar} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Novo campo">
            <Input
              aria-label="Novo campo"
              placeholder="Ex.: Número de alunos"
              maxLength={60}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Tipo">
            <Escolha rotulo="Tipo" value={tipo} onChange={setTipo} opcoes={TIPOS} />
          </Campo>
        </div>
        {tipo === "lista" && (
          <Campo rotulo="Opções, separadas por vírgula">
            <Input
              aria-label="Opções, separadas por vírgula"
              placeholder="Pequena, Média, Grande"
              maxLength={300}
              value={opcoes}
              onChange={(e) => setOpcoes(e.target.value)}
            />
          </Campo>
        )}
        <Button type="submit" className="justify-self-end" disabled={!pronto}>
          Criar campo
        </Button>
      </form>
    </Janela>
  );
}

const NINGUEM = "ninguem";

/** O que a empresa vende em partes e quem costuma cuidar de cada uma. */
function Partes({ empresa, fechar }: { empresa: string; fechar: () => void }) {
  const q = usePartesDa(empresa);
  const pessoas = useQuemCuida(empresa);
  const gravar = useGravar(empresa);
  const [nome, setNome] = useState("");
  const erro = q.error ?? pessoas.error;

  async function criar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () =>
        banco
          .from("partes_da_venda")
          .insert({
            empresa_id: empresa,
            nome: nome.trim(),
            sugerido: null,
            prazo_dias: 3,
            ativo: true,
          })
          .select("id"),
      "Parte criada.",
    );
    if (ok) setNome("");
  }
  return (
    <Janela
      larga
      titulo="Responsáveis da venda"
      descricao="O que esta empresa vende e quem costuma cuidar. Ao ganhar a venda, o vendedor confirma ou escolhe outra pessoa."
      fechar={fechar}
    >
      {erro ? (
        <Falha erro={erro} />
      ) : !q.data || !pessoas.data ? (
        <Carregando />
      ) : (
        <Lista vazio="Nada cadastrado. A venda é ganha sem perguntar quem cuida.">
          {q.data.map((p) => (
            <LinhaDaParte key={p.id} empresa={empresa} parte={p} pessoas={pessoas.data} />
          ))}
        </Lista>
      )}
      <form onSubmit={criar} className="flex gap-2">
        <Input
          aria-label="Nova parte da venda"
          placeholder="Ex.: Implantação do CRM"
          maxLength={60}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <Button type="submit" disabled={nome.trim().length < 2}>
          Adicionar
        </Button>
      </form>
    </Janela>
  );
}

function LinhaDaParte({
  empresa,
  parte: p,
  pessoas,
}: {
  empresa: string;
  parte: ParteDaVenda;
  pessoas: PessoaQueCuida[];
}) {
  const gravar = useGravar(empresa);
  const [nome, setNome] = useState(p.nome);
  const [quem, setQuem] = useState(p.sugerido ?? NINGUEM);
  const [prazo, setPrazo] = useState(String(p.prazo_dias));
  const mudou =
    nome.trim() !== p.nome || quem !== (p.sugerido ?? NINGUEM) || prazo !== String(p.prazo_dias);
  const prazoCerto = /^\d{1,3}$/.test(prazo) && Number(prazo) <= 365;
  const mudar = (dados: Partial<ParteDaVenda>, aviso: string) =>
    void gravar(
      () => banco.from("partes_da_venda").update(dados).eq("id", p.id).select("id"),
      aviso,
    );
  return (
    <li className={`flex flex-wrap items-end gap-2 p-2 ${p.ativo ? "" : "opacity-60"}`}>
      <Input
        aria-label={`Nome de ${p.nome}`}
        className="min-w-44 flex-1"
        maxLength={60}
        value={nome}
        onChange={(e) => setNome(e.target.value)}
      />
      <Escolha
        rotulo={`Quem costuma cuidar de ${p.nome}`}
        className="min-w-44 flex-1"
        value={quem}
        onChange={setQuem}
        opcoes={[
          { v: NINGUEM, l: "Escolher em cada venda" },
          ...pessoas.map((x) => ({ v: x.email, l: nomeDeQuemCuida(x) })),
          ...(p.sugerido && !pessoas.some((x) => x.email === p.sugerido)
            ? [{ v: p.sugerido, l: `${p.sugerido} (sem acesso)` }]
            : []),
        ]}
      />
      <Campo rotulo="Prazo em dias" className="w-28">
        <Input
          aria-label={`Prazo em dias de ${p.nome}`}
          inputMode="numeric"
          value={prazo}
          onChange={(e) => setPrazo(e.target.value)}
        />
      </Campo>
      {mudou ? (
        <Button
          disabled={nome.trim().length < 2 || !prazoCerto}
          onClick={() =>
            mudar(
              {
                nome: nome.trim(),
                sugerido: quem === NINGUEM ? null : quem,
                prazo_dias: Number(prazo),
              },
              "Parte salva.",
            )
          }
        >
          Salvar
        </Button>
      ) : (
        <Button
          variant="outline"
          onClick={() =>
            mudar({ ativo: !p.ativo }, p.ativo ? "Parte desativada." : "Parte ativada.")
          }
        >
          {p.ativo ? "Desativar" : "Ativar"}
        </Button>
      )}
    </li>
  );
}
