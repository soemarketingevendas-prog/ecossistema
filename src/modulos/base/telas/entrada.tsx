import { Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Campo, Carregando, Falha, Vazio } from "@/components/base";
import { Janela } from "@/components/janela";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSair } from "@/hooks/use-sair";
import { supabase } from "@/integrations/supabase/client";
import { VERSAO } from "@/lib/versao";
import { nomeDaMarca } from "@/marcas";
import { SEM_COR } from "@/marcas/paleta";
import { useGravarCrm } from "@/modulos/base/dados/crms";
import { useMeuAcesso } from "@/modulos/base/dados/meu-acesso";
import {
  NOME_MODULO,
  idDe,
  paraQuemEntrou,
  type EmpresaDaEntrada,
} from "@/modulos/base/regras/entrada";
import {
  casaDe,
  destinoDoLink,
  veAcessosDa,
  veAcessosDoGrupo,
} from "@/modulos/base/regras/navegacao";
import { Desativadas, EditarEmpresa } from "@/modulos/base/telas/editar-empresa";
import { Entrar, IrPara } from "@/modulos/base/telas/inicio";
import { VerComo } from "@/modulos/base/telas/ver-como";

/**
 * Antes do login, só a ROTA. As empresas aparecem depois, e só as que o banco libera para a pessoa.
 * Com `empresa`, é o link próprio dela: nada nesta tela pode citar a ROTA nem as outras.
 */
export function Entrada({ inicial = "", empresa }: { inicial?: string; empresa?: string }) {
  // undefined enquanto não se sabe; null para quem não entrou.
  const [email, setEmail] = useState<string | null>();
  const sair = useSair();
  useEffect(() => {
    void supabase.auth
      .getSession()
      .then(({ data }) => setEmail(data.session?.user.email?.toLowerCase() ?? null))
      .catch(() => setEmail(null));
  }, []);

  if (email === null) return <Login aoEntrar={setEmail} empresa={empresa} />;
  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-5xl">
        {email === undefined ? (
          <Carregando />
        ) : (
          <QuemEntrou
            login={email}
            inicial={inicial}
            empresa={empresa}
            sair={async () => {
              await sair();
              setEmail(null);
            }}
          />
        )}
        <p className="mt-6 text-center text-xs text-muted-foreground">{VERSAO}</p>
      </div>
    </div>
  );
}

function Seletor({
  empresas,
  inicial,
  acao,
  children,
}: {
  empresas: EmpresaDaEntrada[];
  inicial: string;
  acao?: ReactNode;
  children: (e: EmpresaDaEntrada | undefined) => ReactNode;
}) {
  const [id, setId] = useState(inicial);
  const atual = empresas.find((e) => e.id === id);
  return (
    <div className="grid items-start gap-4 md:grid-cols-[1.35fr_1fr]">
      <section aria-label="Empresas">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {empresas.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                data-marca={e.id}
                aria-label={e.nome}
                aria-pressed={e.id === id}
                onClick={() => setId(e.id === id ? "" : e.id)}
                style={e.cor ? { borderTopColor: e.cor } : undefined}
                className="flex h-24 w-full min-w-0 items-center justify-center rounded-xl border border-t-4 border-t-primary bg-card p-2 text-sm break-words hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden aria-pressed:ring-2 aria-pressed:ring-ring"
              >
                <Logo id={e.id} nome={e.nome} imagem={e.logo} tamanho="grande" />
              </button>
            </li>
          ))}
        </ul>
        {acao && <div className="mt-4">{acao}</div>}
      </section>
      <section
        aria-label={atual?.nome ?? "ROTA"}
        data-marca={atual?.id}
        style={atual?.cor ? { borderTopColor: atual.cor } : undefined}
        className="rounded-xl border border-t-4 border-t-primary bg-card p-5 text-foreground"
      >
        <h2 className="text-xl font-semibold break-words">{atual?.nome ?? "Todas as empresas"}</h2>
        {atual && (
          <ul aria-label="Módulos" className="mt-3 flex flex-wrap gap-2">
            {atual.modulos.map((m) => (
              <li key={m}>
                <Badge variant="secondary">{NOME_MODULO[m] ?? m}</Badge>
              </li>
            ))}
          </ul>
        )}
        {children(atual)}
      </section>
    </div>
  );
}

function Login({
  aoEntrar,
  empresa = "",
}: {
  aoEntrar: (email: string) => void;
  empresa?: string | undefined;
}) {
  const marca = nomeDaMarca(empresa);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    setEnviando(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: senha,
      });
      if (error) {
        toast.error(
          /invalid login/i.test(error.message)
            ? "E-mail ou senha incorretos."
            : /not confirmed/i.test(error.message)
              ? "Confirme seu e-mail antes de entrar. Veja sua caixa de entrada."
              : "Não foi possível entrar. Tente de novo.",
        );
        return;
      }
      aoEntrar(email.trim().toLowerCase());
    } catch {
      toast.error("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main
      data-marca={marca ? empresa : undefined}
      className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8"
    >
      <h1 className="mb-6 w-full max-w-60 text-center text-3xl font-semibold tracking-tight">
        {marca ? <Logo id={empresa} nome={marca} tamanho="grande" /> : empresa ? "Entrar" : "ROTA"}
      </h1>
      <div className="w-full max-w-sm rounded-xl border border-t-4 border-t-primary bg-card p-6">
        <p className="text-sm text-muted-foreground">Entre com o seu e-mail e a sua senha.</p>
        <form onSubmit={enviar} className="mt-4 grid gap-4">
          <Campo rotulo="E-mail">
            <Input
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-label="E-mail"
            />
          </Campo>
          <Campo rotulo="Senha">
            <Input
              type="password"
              autoComplete="current-password"
              required
              maxLength={72}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              aria-label="Senha"
            />
          </Campo>
          <Button type="submit" disabled={enviando}>
            Entrar
          </Button>
        </form>
        <Link
          to="/auth"
          search={empresa ? { empresa } : {}}
          className="mt-4 inline-block text-sm underline"
        >
          Criar senha ou esqueci a senha
        </Link>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">{VERSAO}</p>
    </main>
  );
}

function QuemEntrou({
  login,
  inicial,
  empresa,
  sair,
}: {
  login: string;
  inicial: string;
  empresa: string | undefined;
  sair: () => Promise<void>;
}) {
  const [nova, setNova] = useState(false);
  const [editar, setEditar] = useState<EmpresaDaEntrada>();
  const { carregando, erro, acesso } = useMeuAcesso(login);
  const botaoSair = (
    <Button variant="outline" onClick={() => void sair()}>
      Sair
    </Button>
  );
  if (carregando) return <Carregando />;
  const destino =
    acesso && (empresa ? destinoDoLink(empresa, acesso) : acesso.rota ? "" : casaDe(acesso));
  if (destino) return <IrPara id={destino} />;
  if (!acesso || empresa)
    return (
      <div className="grid gap-4">
        <VerComo />
        {erro ? (
          <Falha erro={erro} />
        ) : (
          <Vazio>
            Seu acesso ainda não foi liberado ou já terminou. Fale com o diretor da empresa.
          </Vazio>
        )}
        <div>{botaoSair}</div>
      </div>
    );
  const empresas = paraQuemEntrou(acesso);
  return (
    <>
      <header className="mb-6">
        <p className="text-lg font-semibold tracking-tight">ROTA</p>
        <h1 className="mt-1 text-2xl font-semibold">Em qual empresa você vai entrar?</h1>
      </header>
      <div className="mb-4 empty:hidden">
        <VerComo />
      </div>
      <Seletor
        empresas={empresas}
        inicial={empresas.length === 1 ? (empresas[0]?.id ?? "") : inicial}
        acao={
          acesso.souSuper && (
            <>
              <Button variant="outline" onClick={() => setNova(true)}>
                Nova empresa do grupo
              </Button>
              <Desativadas />
            </>
          )
        }
      >
        {(e) => (
          <>
            <p className="mt-3 text-sm break-words text-muted-foreground">
              {e
                ? `Seu cargo: ${acesso.cargos(e.id).join(", ")}`
                : `Você entrou como ${acesso.email}.`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild>
                {e ? (
                  <Entrar id={e.id}>Abrir {e.nome}</Entrar>
                ) : (
                  <Link to="/inicio">Abrir o Início</Link>
                )}
              </Button>
              {(e ? veAcessosDa(e.id, acesso) : veAcessosDoGrupo(acesso)) && (
                <Button asChild variant="outline">
                  {e ? (
                    <Link to="/marca/$marcaId/$tela" params={{ marcaId: e.id, tela: "acessos" }}>
                      Pessoas e permissões
                    </Link>
                  ) : (
                    <Link to="/acessos">Pessoas e permissões</Link>
                  )}
                </Button>
              )}
              {e?.doGrupo && acesso.souSuper && (
                <Button variant="outline" onClick={() => setEditar(e)}>
                  Editar empresa
                </Button>
              )}
              {botaoSair}
            </div>
          </>
        )}
      </Seletor>
      {editar && <EditarEmpresa empresa={editar} fechar={() => setEditar(undefined)} />}
      {nova && (
        <NovaEmpresa existentes={acesso.empresas.map((e) => e.id)} fechar={() => setNova(false)} />
      )}
    </>
  );
}

function NovaEmpresa({ existentes, fechar }: { existentes: string[]; fechar: () => void }) {
  const gravar = useGravarCrm();
  const [nome, setNome] = useState("");
  const [cor, setCor] = useState(SEM_COR);
  const [enviando, setEnviando] = useState(false);
  // Pega também a grafia antiga: "Elevalto" é a ElevAuto.
  const repetida = existentes.includes(idDe(nome));

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    setEnviando(true);
    const ok = await gravar(
      "criar_empresa_do_grupo",
      { p_nome: nome.trim(), p_cor: cor },
      "Empresa criada, com o CRM ligado e o funil de vendas.",
    );
    setEnviando(false);
    if (ok) fechar();
  }

  return (
    <Janela
      titulo="Nova empresa do grupo"
      descricao="Para cliente que compra o CRM, use Clientes e CRMs, na SOE Sales."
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
        {repetida && (
          <p role="alert" className="text-sm text-destructive">
            Esta empresa já existe no grupo.
          </p>
        )}
        <Campo rotulo="Cor na tela de entrada">
          <Input
            aria-label="Cor na tela de entrada"
            type="color"
            className="w-20 p-1"
            value={cor}
            onChange={(e) => setCor(e.target.value)}
          />
        </Campo>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={fechar}>
            Voltar
          </Button>
          <Button type="submit" disabled={enviando || repetida || nome.trim().length < 2}>
            Criar empresa
          </Button>
        </div>
      </form>
    </Janela>
  );
}
