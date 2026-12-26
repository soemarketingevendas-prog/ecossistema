import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { Cabecalho, Campo, Carregando, Cartao, Falha, Vazio } from "@/components/base";
import { Confirmar, Janela } from "@/components/janela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAcesso } from "@/lib/acesso";
import { DEMONSTRACAO } from "@/lib/demonstracao";
import { executar } from "@/lib/executar";
import {
  banco,
  useCanaisDa,
  useGravar,
  whatsapp,
  type Canal,
  type EstadoWhatsapp,
} from "@/modulos/crm/dados/empresa";

const SITUACAO: Record<Canal["situacao"], { nome: string; cor: string }> = {
  ligado: { nome: "Conectado", cor: "bg-green-700" },
  conectando: { nome: "Esperando a leitura do QR Code", cor: "bg-amber-500" },
  desligado: { nome: "Desconectado", cor: "bg-slate-400" },
  erro: { nome: "Com erro", cor: "bg-destructive" },
};

export function Conexoes({ empresa }: { empresa: string }) {
  const { pode } = useAcesso();
  const q = useCanaisDa(empresa);
  const gravar = useGravar(empresa);
  const admin = pode(empresa, "admin", "gestor_crm");
  const [nova, setNova] = useState(false);
  const [qr, setQr] = useState<{ id: string; vez: string; estado: EstadoWhatsapp } | null>(null);
  const [desligar, setDesligar] = useState<Canal | null>(null);
  const lendo = q.data?.find((c) => c.id === qr?.id);

  async function conectar(c: Canal) {
    let estado: EstadoWhatsapp = {};
    const ok = await executar(async () => {
      const r = await whatsapp({ acao: "conectar", canal: c.id });
      estado = r.data ?? {};
      return r;
    });
    if (ok) setQr({ id: c.id, vez: crypto.randomUUID(), estado });
  }

  return (
    <div>
      <Cabecalho
        titulo="Conexões"
        descricao="Números de WhatsApp da empresa. O mesmo QR Code serve para mensagens e ligações."
      >
        {admin && <Button onClick={() => setNova(true)}>Nova conexão</Button>}
      </Cabecalho>
      {q.isPending ? (
        <Carregando />
      ) : q.isError ? (
        <Falha erro={q.error} />
      ) : q.data.length === 0 ? (
        <Vazio>Nenhum número cadastrado.</Vazio>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {q.data.map((c) => {
            const s = SITUACAO[c.situacao];
            const uso = (coluna: "usa_mensagens" | "usa_ligacoes", nome: string) => (
              <label className="flex min-h-10 items-center justify-between gap-3 text-sm">
                {nome}
                <Switch
                  checked={c[coluna]}
                  disabled={!admin}
                  onCheckedChange={(v) =>
                    void gravar(() =>
                      banco
                        .from("canais")
                        .update({ [coluna]: v })
                        .eq("id", c.id)
                        .select("id"),
                    )
                  }
                />
              </label>
            );
            return (
              <Cartao key={c.id}>
                <h2 className="font-semibold">{c.nome}</h2>
                <p className="text-sm text-muted-foreground">{c.numero ?? "Sem número ainda"}</p>
                <p className="mt-2 flex items-center gap-2 text-sm">
                  <span aria-hidden className={`size-2.5 rounded-full ${s.cor}`} />
                  {s.nome}
                </p>
                <div className="my-3 border-y py-1">
                  {uso("usa_mensagens", "Receber e enviar mensagens")}
                  {uso("usa_ligacoes", "Fazer e receber ligações")}
                </div>
                {admin &&
                  (c.situacao === "ligado" ? (
                    <Button variant="outline" onClick={() => setDesligar(c)}>
                      Desconectar
                    </Button>
                  ) : (
                    <Button onClick={() => void conectar(c)}>Conectar por QR Code</Button>
                  ))}
              </Cartao>
            );
          })}
        </div>
      )}
      {nova && <NovaConexao empresa={empresa} fechar={() => setNova(false)} />}
      {qr && lendo && (
        <Janela
          titulo={lendo.situacao === "ligado" ? "Número conectado" : `Conectar ${lendo.nome}`}
          descricao={
            lendo.situacao === "ligado"
              ? "Já pode fechar esta janela."
              : "No celular: WhatsApp, Aparelhos conectados, Conectar aparelho."
          }
          fechar={() => setQr(null)}
        >
          {lendo.situacao === "ligado" ? (
            <Button className="justify-self-end" onClick={() => setQr(null)}>
              Fechar
            </Button>
          ) : (
            <div className="grid justify-items-center gap-4">
              {DEMONSTRACAO ? (
                <>
                  <QrDeExemplo />
                  <p className="text-center text-sm text-muted-foreground">
                    Este QR Code é um exemplo e não funciona no celular.
                  </p>
                  <Button
                    onClick={() =>
                      void gravar(() => whatsapp({ acao: "simular_leitura", canal: lendo.id }))
                    }
                  >
                    Simular leitura
                  </Button>
                </>
              ) : (
                <QrCode
                  empresa={empresa}
                  canal={lendo.id}
                  vez={qr.vez}
                  inicial={qr.estado}
                  gerarOutro={() => void conectar(lendo)}
                />
              )}
            </div>
          )}
        </Janela>
      )}
      {desligar && (
        <Confirmar
          titulo={`Desconectar ${desligar.nome}`}
          descricao="As mensagens e ligações deste número param de chegar aqui. Para voltar, leia o QR Code de novo."
          botao="Desconectar"
          fechar={() => setDesligar(null)}
          aoConfirmar={() =>
            gravar(
              () => whatsapp({ acao: "desconectar", canal: desligar.id }),
              "Número desconectado.",
            )
          }
        />
      )}
    </div>
  );
}

/** O WhatsApp troca o QR Code a cada 20 segundos: a tela busca o atual a cada 5. */
function QrCode({
  empresa,
  canal,
  vez,
  inicial,
  gerarOutro,
}: {
  empresa: string;
  canal: string;
  /** Muda a cada pedido, para não reaproveitar um QR Code vencido. */
  vez: string;
  inicial: EstadoWhatsapp;
  gerarOutro: () => void;
}) {
  const qc = useQueryClient();
  // Fora da chave "crm": cada consulta muda o canal, e a tela consultaria sem parar.
  const q = useQuery({
    queryKey: ["whatsapp-qr", canal, vez],
    queryFn: async () => {
      const r = await whatsapp({ acao: "consultar", canal });
      if (r.error) throw new Error(r.error.message);
      return r.data ?? {};
    },
    refetchInterval: (consulta) =>
      (consulta.state.data ?? inicial).situacao === "conectando" ? 5000 : false,
    gcTime: 0,
  });
  const { situacao, qr, motivo } = q.data ?? inicial;
  useEffect(() => {
    if (situacao !== "conectando") void qc.invalidateQueries({ queryKey: ["crm", empresa] });
  }, [situacao, empresa, qc]);

  if (q.isError) return <Falha erro={q.error} />;
  if (situacao === "desligado" || situacao === "erro")
    return (
      <>
        <p role="status" className="text-center text-sm">
          {motivo ?? "O QR Code parou de valer."}
        </p>
        <Button onClick={gerarOutro}>Gerar outro QR Code</Button>
      </>
    );
  if (!qr) return <Carregando />;
  return <img src={qr} alt="QR Code para conectar o WhatsApp" className="size-56 bg-white" />;
}

function NovaConexao({ empresa, fechar }: { empresa: string; fechar: () => void }) {
  const gravar = useGravar(empresa);
  const [nome, setNome] = useState("");
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const ok = await gravar(
      () =>
        banco
          .from("canais")
          .insert({
            empresa_id: empresa,
            tipo: "whatsapp_qr",
            nome: nome.trim(),
            numero: null,
            usa_mensagens: true,
            usa_ligacoes: true,
          })
          .select("id"),
      "Conexão criada. Agora leia o QR Code.",
    );
    if (ok) fechar();
  }
  return (
    <Janela titulo="Nova conexão" descricao="Dê um nome para reconhecer o número." fechar={fechar}>
      <form onSubmit={salvar} className="grid gap-4">
        <Campo rotulo="Nome">
          <Input
            aria-label="Nome"
            placeholder="Ex.: Comercial"
            maxLength={60}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        <Button type="submit" className="justify-self-end" disabled={!nome.trim()}>
          Criar conexão
        </Button>
      </form>
    </Janela>
  );
}

/** Só parece um QR Code: não leva a lugar nenhum. */
function QrDeExemplo() {
  const n = 25;
  const canto = (x: number, y: number) => x < 8 && y < 8;
  const pontos = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const livre = canto(x, y) || canto(n - 1 - x, y) || canto(x, n - 1 - y);
      if (!livre && (x * 7 + y * 13 + x * y * 3) % 5 < 2)
        pontos.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  return (
    <svg
      viewBox={`-2 -2 ${n + 4} ${n + 4}`}
      className="size-56 rounded-md border bg-white text-black"
      role="img"
      aria-label="QR Code de exemplo"
      fill="currentColor"
    >
      {pontos}
      {[
        [0, 0],
        [n - 7, 0],
        [0, n - 7],
      ].map(([x = 0, y = 0]) => (
        <g key={`${x}-${y}`}>
          <rect
            x={x + 0.5}
            y={y + 0.5}
            width={6}
            height={6}
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
          />
          <rect x={x + 2} y={y + 2} width={3} height={3} />
        </g>
      ))}
    </svg>
  );
}
