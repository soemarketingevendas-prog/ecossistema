import type { Tables } from "@/integrations/supabase/types";

// Nomes comuns do CRM para adaptadores e integrações. O formato vem do banco: coluna nova aparece aqui sozinha.
export type Contact = Tables<"contatos">;
export type Deal = Tables<"negocios">;
export type PipelineStage = Tables<"funil_etapas">;
export type Conversation = Tables<"conversas">;
export type Message = Tables<"mensagens">;
export type ChannelConnection = Tables<"canais">;

export type Recurso = "mensagens" | "disparos" | "tokens_ia";
/** Uma linha de public.cotas_da(), do banco/54. Limite vazio é sem limite. */
export interface QuotaUsage {
  recurso: Recurso;
  limite: number | null;
  usado: number;
}
/** Uma linha de public.negocio_origens, do banco/54. */
export interface DealOrigin {
  negocio_id: string;
  empresa_id: string;
  canal: string;
  campanha_id: string | null;
  campanha: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  chegou_em: string | null;
  ultimo_canal: string | null;
  ultima_campanha: string | null;
  ultimo_envio_em: string | null;
}
/** Uma linha de public.descadastros, do banco/54. */
export interface OptOut {
  id: string;
  empresa_id: string;
  canal: "whatsapp" | "email" | "sms" | "ligacao";
  destino: string;
  contato_id: string | null;
  motivo: string;
  registrado_por: string | null;
  criado_em: string;
}
