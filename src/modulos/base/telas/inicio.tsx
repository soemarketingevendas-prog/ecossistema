import { Link, Navigate } from "@tanstack/react-router";
import { useState, type CSSProperties, type ReactNode } from "react";

import { Campo, Escolha, Vazio } from "@/components/base";
import { Logo } from "@/components/logo";
import { useAcesso } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";
import { MARCAS } from "@/marcas";
import {
  NOME_DEPTO,
  atalhosDe,
  empresasDo,
  usaInicio,
  type Depto,
} from "@/modulos/base/regras/inicio";
import { QuadroDepto } from "@/modulos/base/telas/quadro";

const DEPTOS = Object.keys(NOME_DEPTO) as Depto[];
const PERIODOS = [
  { v: "7", l: "Últimos 7 dias" },
  { v: "30", l: "Últimos 30 dias" },
  { v: "90", l: "Últimos 90 dias" },
];

interface PropsEntrar {
  id: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  "data-marca"?: string;
  "aria-label"?: string;
}

export function Entrar({ id, ...resto }: PropsEntrar) {
  return id === VIA ? (
    <Link to="/painel" {...resto} />
  ) : (
    <Link to="/marca/$marcaId" params={{ marcaId: id }} {...resto} />
  );
}

/** Página inicial da equipe do grupo. Quem só tem aulas ou empresa cliente segue para a dele. */
export function Inicio() {
  const acesso = useAcesso();
  const [empresa, setEmpresa] = useState("todas");
  const [dias, setDias] = useState("30");

  if (!usaInicio(acesso)) return <Navigate to="/painel" replace />;

  const atalhos = atalhosDe(acesso);
  const empresaValida =
    empresa !== "todas" && atalhos.some((e) => e.id === empresa) ? empresa : "todas";
  const escolhida = empresaValida === "todas" ? null : empresaValida;
  const temImplantacao =
    acesso.souSuper || acesso.empresas.some((e) => acesso.perfis(e.id).includes("gestor_crm"));
  const temAlgumDepto =
    temImplantacao ||
    DEPTOS.some((d) => d !== "implantacao" && empresasDo(d, acesso, null).length > 0);
  const visiveis = DEPTOS.filter((d) =>
    d === "implantacao" ? temImplantacao : empresasDo(d, acesso, escolhida).length > 0,
  );
  const opcoesEmpresa = [
    { v: "todas", l: acesso.souSuper ? "Todas" : "Todas as minhas" },
    ...atalhos.map((e) => ({ v: e.id, l: e.nome })),
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <header className="rounded-2xl bg-sidebar px-6 py-5 text-center text-sidebar-accent-foreground md:py-6">
        <h1 className="text-2xl font-bold tracking-[0.18em] uppercase md:text-3xl">Ecossistema</h1>
      </header>

      {atalhos.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {atalhos.map((e) => {
            const t = MARCAS[e.id];
            return (
              <li key={e.id} className="last:sm:max-xl:odd:col-span-2">
                <Entrar
                  id={e.id}
                  aria-label={`Entrar em ${e.nome}`}
                  data-marca={e.id}
                  className="flex h-full flex-col items-start gap-2 rounded-xl border border-t-4 border-t-primary bg-card p-3 text-sm text-foreground transition-shadow hover:shadow-md"
                >
                  <Logo id={e.id} nome={e.nome} tamanho="grande" />
                  {t && (
                    <>
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                        {t.selo}
                      </span>
                      <span className="leading-snug break-words">{t.texto}</span>
                    </>
                  )}
                </Entrar>
              </li>
            );
          })}
        </ul>
      )}

      {!temAlgumDepto ? (
        <div className="mt-6">
          <Vazio>
            Seu acesso está liberado. Os números aparecem aqui quando o diretor escolher o que você
            pode ver.
          </Vazio>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
            {atalhos.length > 1 && (
              <Campo rotulo="Empresa" className="w-full sm:w-56">
                <Escolha
                  rotulo="Empresa"
                  value={empresaValida}
                  onChange={setEmpresa}
                  opcoes={opcoesEmpresa}
                />
              </Campo>
            )}
            <Campo rotulo="Período" className="w-full sm:w-52">
              <Escolha rotulo="Período" value={dias} onChange={setDias} opcoes={PERIODOS} />
            </Campo>
          </div>

          <div className="mt-6 grid gap-8">
            {visiveis.length > 0 ? (
              visiveis.map((depto) => (
                <QuadroDepto
                  key={depto}
                  depto={depto}
                  escolhida={depto === "implantacao" ? null : escolhida}
                  dias={Number(dias)}
                />
              ))
            ) : (
              <Vazio>Você não tem números configurados para esta empresa.</Vazio>
            )}
          </div>
        </>
      )}
    </div>
  );
}
