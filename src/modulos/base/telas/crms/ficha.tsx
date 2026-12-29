import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Campo, Carregando, Escolha, Falha } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcesso, type Perfil } from "@/lib/acesso";
import { dataSP } from "@/lib/formato";
import { ROTULO_PERFIL, rotulo } from "@/lib/rotulos";
import {
  useAcessosDoCrm,
  useCobrancas,
  useConsumoDosCrms,
  useGravarCrm,
} from "@/modulos/base/dados/crms";
import {
  CARGOS_DE_CLIENTE,
  RECURSOS,
  consumoEmTexto,
  emTexto,
  gereCrms,
  inteiroCerto,
  inteiroOuNada,
  mexeValores,
  valorCerto,
  veValores,
  type Consumo,
  type Crm,
  type PainelCrms,
} from "@/modulos/base/regras/crms";
import { ImplantacaoDoCliente } from "@/modulos/base/telas/implantacao";
import { lerReais } from "@/modulos/crm/regras/oportunidade";

import { CamposLicenca, corpoDa, formDo, licencaPronta } from "./campos-licenca";
import { ListaDeCobrancas } from "./cobrancas";
import { ListaDeModulos } from "./modulos";

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2 border-t pt-4">
      <h3 className="font-semibold">{titulo}</h3>
      {children}
    </section>
  );
}

export function Ficha({
  crm,
  painel,
  fechar,
}: {
  crm: Crm;
  painel: PainelCrms;
  fechar: () => void;
}) {
  const acesso = useAcesso();
  const gere = gereCrms(acesso);
  const gravar = useGravarCrm();
  const [suspender, setSuspender] = useState(false);
  const [desligar, setDesligar] = useState<string | null>(null);
  const cliente = crm.tipo === "cliente";
  const mudarModulo = (id: string, ligar: boolean) =>
    gravar(
      "ligar_modulo_crm",
      { p_empresa: crm.id, p_modulo: id, p_ativo: ligar },
      ligar ? "Módulo ligado." : "Módulo desligado.",
    );
  return (
    <Janela
      larga
      titulo={crm.nome}
      descricao={cliente ? `Cliente da ${crm.marca_nome}` : "Empresa do grupo"}
      fechar={fechar}
    >
      <div className="grid gap-5">
        {cliente && gere && <Contrato crm={crm} painel={painel} />}
        <Secao titulo="Módulos">
          <ListaDeModulos
            modulos={painel.modulos}
            ligados={crm.modulos}
            marca={cliente ? "" : crm.marca}
            disabled={!gere}
            mudar={(id, v) => (v ? void mudarModulo(id, true) : setDesligar(id))}
          />
        </Secao>
        {cliente ? (
          gere && <Usuarios crm={crm} />
        ) : (
          <Secao titulo="Usuários">
            <p className="text-sm text-muted-foreground">
              A equipe do grupo é cadastrada em{" "}
              <Link
                to="/marca/$marcaId/$tela"
                params={{ marcaId: crm.id, tela: "acessos" }}
                className="underline"
              >
                Acessos de {crm.nome}
              </Link>
              , pela direção.
            </p>
          </Secao>
        )}
        {cliente && gere && crm.ativa && (
          <Secao titulo="Implantação">
            <ImplantacaoDoCliente empresa={crm.id} />
          </Secao>
        )}
        {gere && <ConsumoDoMes crm={crm} />}
        {cliente && veValores(acesso) && (
          <CobrancasDoCliente crm={crm} editar={mexeValores(acesso)} />
        )}
        {cliente && gere && (
          <Secao titulo="Entrada do cliente">
            {crm.ativa ? (
              <Button
                variant="outline"
                className="justify-self-start"
                onClick={() => setSuspender(true)}
              >
                Suspender CRM
              </Button>
            ) : (
              <Button
                className="justify-self-start"
                onClick={() =>
                  void gravar(
                    "suspender_crm",
                    { p_empresa: crm.id, p_suspender: false },
                    "CRM reativado.",
                  )
                }
              >
                Reativar CRM
              </Button>
            )}
          </Secao>
        )}
      </div>
      {suspender && (
        <Confirmar
          titulo={`Suspender ${crm.nome}`}
          descricao="Ninguém do cliente entra até você reativar. Nada é apagado, e as mensalidades param de ser geradas."
          botao="Suspender"
          fechar={() => setSuspender(false)}
          aoConfirmar={() =>
            gravar("suspender_crm", { p_empresa: crm.id, p_suspender: true }, "CRM suspenso.")
          }
        />
      )}
      {desligar && (
        <Confirmar
          titulo={`Desligar ${painel.modulos.find((m) => m.id === desligar)?.nome} em ${crm.nome}`}
          descricao="As telas do módulo somem para toda a equipe dessa empresa. Os dados ficam guardados e voltam quando você ligar de novo."
          botao="Desligar módulo"
          fechar={() => setDesligar(null)}
          aoConfirmar={() => mudarModulo(desligar, false)}
        />
      )}
    </Janela>
  );
}

function Contrato({ crm, painel }: { crm: Crm; painel: PainelCrms }) {
  const qc = useQueryClient();
  const valores = mexeValores(useAcesso());
  const gravar = useGravarCrm();
  // O painel se atualiza por baixo; o banco recusa se o contrato não for mais este.
  const [aberto, setAberto] = useState(crm);
  const [form, setForm] = useState(() => formDo(crm));
  const [enviando, setEnviando] = useState(false);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const ok = await gravar(
      "salvar_licenca",
      {
        p_empresa: crm.id,
        p: { ...corpoDa(form, valores), antes: { nome: aberto.nome, ...aberto.licenca } },
      },
      "Contrato salvo. Cobranças já geradas não mudam.",
    );
    setEnviando(false);
    if (!ok) return;
    // Direto da consulta: a propriedade `crm` só chega na próxima renderização.
    const salvo = qc
      .getQueryData<PainelCrms>(["crms", "painel"])
      ?.crms.find((c) => c.id === crm.id);
    if (!salvo) return;
    setAberto(salvo);
    setForm(formDo(salvo));
  }
  return (
    <form onSubmit={salvar} className="grid gap-3">
      <CamposLicenca
        contrato={aberto.licenca}
        form={form}
        mudar={setForm}
        planos={painel.planos}
        valores={valores}
      />
      <Button
        type="submit"
        className="justify-self-end"
        disabled={enviando || !licencaPronta(form, valores)}
      >
        Salvar contrato
      </Button>
    </form>
  );
}

function ConsumoDoMes({ crm }: { crm: Crm }) {
  const q = useConsumoDosCrms();
  return (
    <Secao titulo="Consumo do mês">
      <p className="text-sm text-muted-foreground">
        O limite vem do plano. Preencha ao lado só se esta empresa tiver um limite diferente. Quando
        o limite acaba, as pessoas continuam respondendo; param as boas-vindas automáticas e o
        agente de IA, até o mês seguinte.
      </p>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        RECURSOS.map((r) => {
          const c = q.data[crm.id]?.[r.id];
          // A chave refaz o campo quando o banco devolve outro limite.
          return c && <LimiteProprio key={`${r.id}-${c.cota}`} crm={crm} recurso={r} consumo={c} />;
        })
      )}
    </Secao>
  );
}

function LimiteProprio({
  crm,
  recurso,
  consumo,
}: {
  crm: Crm;
  recurso: (typeof RECURSOS)[number];
  consumo: Consumo;
}) {
  const gravar = useGravarCrm();
  const [texto, setTexto] = useState(emTexto(consumo.cota));
  const rotulo = `Limite de ${recurso.nome.toLowerCase()} só desta empresa`;
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void gravar(
          "salvar_cota",
          { p_empresa: crm.id, p_recurso: recurso.id, p_limite: inteiroOuNada(texto) },
          "Limite salvo.",
        );
      }}
    >
      <p className="min-w-48 flex-1 text-sm">
        {recurso.nome}
        <span className="block text-muted-foreground">
          {consumoEmTexto(consumo.usado, consumo.limite)}
        </span>
      </p>
      <Campo rotulo="Limite só desta empresa" className="w-44">
        <Input
          aria-label={rotulo}
          inputMode="numeric"
          placeholder="O do plano"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
      </Campo>
      <Button
        type="submit"
        variant="outline"
        disabled={!inteiroCerto(texto, 0, 12) || texto.trim() === emTexto(consumo.cota)}
      >
        Salvar limite
      </Button>
    </form>
  );
}

function Usuarios({ crm }: { crm: Crm }) {
  const q = useAcessosDoCrm(crm.id, true);
  const gravar = useGravarCrm();
  const [email, setEmail] = useState("");
  const [cargo, setCargo] = useState("");
  const mudar = (e: string, perfil: string, ativo: boolean, aviso: string) =>
    gravar(
      "mudar_acesso_crm",
      { p_empresa: crm.id, p_email: e, p_perfil: perfil, p_ativo: ativo },
      aviso,
    );
  const nome = (p: Perfil) =>
    p === "admin" ? "Administrador do cliente" : rotulo(ROTULO_PERFIL, p);
  async function incluir(e: FormEvent) {
    e.preventDefault();
    if (!(await mudar(email, cargo, true, "Usuário liberado."))) return;
    setEmail("");
    setCargo("");
  }
  return (
    <Secao titulo="Usuários">
      <p className="text-sm text-muted-foreground">
        A pessoa cria a própria senha na tela de entrada, com este e-mail.
      </p>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <ul className="divide-y rounded-lg border">
          {q.data.map((a) => (
            <li
              key={`${a.email}-${a.perfil}`}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
            >
              <span className="min-w-0 break-words">
                {a.email}
                <span className="block text-xs text-muted-foreground">
                  {nome(a.perfil)}
                  {a.ativo ? "" : ", desativado"}
                </span>
              </span>
              <Button
                variant="outline"
                size="sm"
                aria-label={`${a.ativo ? "Desativar" : "Reativar"} ${a.email}, ${nome(a.perfil)}`}
                onClick={() =>
                  void mudar(
                    a.email,
                    a.perfil,
                    !a.ativo,
                    a.ativo ? "Usuário desativado." : "Usuário reativado.",
                  )
                }
              >
                {a.ativo ? "Desativar" : "Reativar"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={incluir} className="flex flex-wrap items-end gap-2">
        <Campo rotulo="E-mail do usuário" className="min-w-48 flex-1">
          <Input
            aria-label="E-mail do usuário"
            type="email"
            maxLength={255}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Cargo" className="min-w-48">
          <Escolha
            rotulo="Cargo do usuário"
            value={cargo}
            onChange={setCargo}
            opcoes={CARGOS_DE_CLIENTE.map((p) => ({ v: p, l: nome(p) }))}
          />
        </Campo>
        <Button type="submit" disabled={!email.trim() || !cargo}>
          Liberar
        </Button>
      </form>
    </Secao>
  );
}

function CobrancasDoCliente({ crm, editar }: { crm: Crm; editar: boolean }) {
  const q = useCobrancas(dataSP(new Date()).slice(0, 7), crm.id, true);
  const gravar = useGravarCrm();
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [vence, setVence] = useState("");
  async function cobrar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      "cobrar_avulso",
      { p_empresa: crm.id, p_descricao: descricao, p_valor: lerReais(valor), p_vence: vence },
      "Cobrança criada.",
    );
    if (!ok) return;
    setDescricao("");
    setValor("");
    setVence("");
  }
  return (
    <Secao titulo="Cobranças">
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : (
        <ListaDeCobrancas cobrancas={q.data} editar={editar} />
      )}
      {editar && (
        <form onSubmit={cobrar} className="flex flex-wrap items-end gap-2">
          <Campo rotulo="Cobrança avulsa" className="min-w-40 flex-1">
            <Input
              aria-label="Cobrança avulsa"
              placeholder="Ex.: Treinamento extra"
              maxLength={120}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Valor (R$)" className="w-28">
            <Input
              aria-label="Valor (R$)"
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Vencimento">
            <Input
              aria-label="Vencimento"
              type="date"
              value={vence}
              onChange={(e) => setVence(e.target.value)}
            />
          </Campo>
          <Button
            type="submit"
            disabled={!descricao.trim() || !valorCerto(valor) || lerReais(valor) === 0 || !vence}
          >
            Cobrar
          </Button>
        </form>
      )}
    </Secao>
  );
}
