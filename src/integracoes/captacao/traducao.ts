// Passa o lead de cada plataforma para o formato que o banco recebe em receber_lead().

export interface LeadDeFora {
  teste: boolean;
  /** O número do lead na plataforma: é por ele que um aviso repetido não entra duas vezes. */
  externo: string | null;
  nome: string;
  telefone: string;
  email: string;
  cidade: string;
  respostas: { pergunta: string; resposta: string }[];
  origem: Record<string, string>;
}

interface Par {
  /** O nome técnico do campo na plataforma. */
  id: string;
  /** A pergunta como a pessoa leu, quando a plataforma informa. */
  rotulo?: string | undefined;
  valor: string;
}

const chave = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

const NOME = ["full_name", "nome", "name", "nome_completo"];
const PRIMEIRO = ["first_name", "primeiro_nome"];
const ULTIMO = ["last_name", "sobrenome"];
const TELEFONE = ["phone_number", "phone", "telefone", "whatsapp", "celular", "work_phone_number"];
const EMAIL = ["email", "e_mail", "work_email"];
const CIDADE = ["city", "cidade"];

function montar(
  pares: Par[],
): Pick<LeadDeFora, "nome" | "telefone" | "email" | "cidade" | "respostas"> {
  const r = {
    nome: "",
    telefone: "",
    email: "",
    cidade: "",
    respostas: [] as LeadDeFora["respostas"],
  };
  let primeiro = "";
  let ultimo = "";
  for (const p of pares) {
    const valor = p.valor.trim();
    if (!valor) continue;
    const k = chave(p.id);
    if (NOME.includes(k)) r.nome ||= valor;
    else if (PRIMEIRO.includes(k)) primeiro ||= valor;
    else if (ULTIMO.includes(k)) ultimo ||= valor;
    else if (TELEFONE.includes(k)) r.telefone ||= valor;
    else if (EMAIL.includes(k)) r.email ||= valor;
    else if (CIDADE.includes(k)) r.cidade ||= valor;
    else r.respostas.push({ pergunta: (p.rotulo ?? p.id).trim(), resposta: valor });
  }
  r.nome ||= `${primeiro} ${ultimo}`.trim();
  return r;
}

const texto = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
const semVazios = (o: Record<string, string>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v));
type Objeto = Record<string, unknown>;
const objeto = (v: unknown): Objeto | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Objeto) : null;

/** Formulário de lead do Google Ads. */
export function deGoogle(corpo: Objeto): LeadDeFora {
  const colunas = Array.isArray(corpo["user_column_data"]) ? corpo["user_column_data"] : [];
  return {
    teste: corpo["is_test"] === true,
    externo: texto(corpo["lead_id"]) || null,
    ...montar(
      colunas.flatMap((c) => {
        const o = objeto(c);
        const id = texto(o?.["column_id"]) || texto(o?.["column_name"]);
        return o && id
          ? [{ id, rotulo: texto(o["column_name"]) || undefined, valor: texto(o["string_value"]) }]
          : [];
      }),
    ),
    origem: semVazios({
      gclid: texto(corpo["gcl_id"]),
      utm_campaign: texto(corpo["campaign_id"]),
      formulario: texto(corpo["form_id"]),
    }),
  };
}

/** O lead que a Meta entrega em /{leadgen_id}. O lead da ferramenta de teste vem com "<test lead: ...>". */
export function deMeta(lead: Objeto): LeadDeFora {
  const campos = Array.isArray(lead["field_data"]) ? lead["field_data"] : [];
  const pares = campos.flatMap((c) => {
    const o = objeto(c);
    const valores = Array.isArray(o?.["values"]) ? o["values"].map(texto).filter(Boolean) : [];
    return o && texto(o["name"]) ? [{ id: texto(o["name"]), valor: valores.join(", ") }] : [];
  });
  return {
    teste: pares.some((p) => p.valor.startsWith("<test lead:")),
    externo: texto(lead["id"]) || null,
    ...montar(pares),
    origem: semVazios({
      utm_source: texto(lead["platform"]),
      utm_campaign: texto(lead["campaign_name"]),
      conjunto: texto(lead["adset_name"]),
      utm_content: texto(lead["ad_name"]),
      formulario: texto(lead["form_id"]),
    }),
  };
}

const TESTE = ["teste", "is_test", "test"];
const EXTERNO = ["id", "lead_id", "externo"];
const DA_ORIGEM: Record<string, string> = {
  campanha: "utm_campaign",
  campaign: "utm_campaign",
  campaign_name: "utm_campaign",
  anuncio: "utm_content",
  ad: "utm_content",
  ad_name: "utm_content",
  conjunto: "conjunto",
  adset: "conjunto",
  adset_name: "conjunto",
  adgroup_name: "conjunto",
  formulario: "formulario",
  form: "formulario",
  form_name: "formulario",
  form_id: "formulario",
};

/** Qualquer ferramenta que envie o lead como uma lista simples de campos. */
export function deOutra(corpo: Objeto): LeadDeFora {
  const origem: Record<string, string> = {};
  const pares: Par[] = [];
  let teste = false;
  let externo = "";
  for (const [id, v] of Object.entries(corpo)) {
    const k = chave(id);
    if (TESTE.includes(k)) teste = v === true || v === "true";
    else if (EXTERNO.includes(k)) externo ||= texto(v);
    else if (DA_ORIGEM[k]) origem[DA_ORIGEM[k]] ||= texto(v);
    else pares.push({ id, valor: texto(v) });
  }
  return { teste, externo: externo || null, ...montar(pares), origem: semVazios(origem) };
}
