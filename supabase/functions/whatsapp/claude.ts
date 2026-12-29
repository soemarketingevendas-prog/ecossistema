// O provedor de IA do agente: Claude, no modelo mais rápido e barato. Só roda no Supabase.
// A chave vem do segredo ANTHROPIC_API_KEY e nunca sai daqui. As regras ficam em src/integracoes/ia.
import Anthropic from "@anthropic-ai/sdk";
import type { Provedor } from "../../../src/integracoes/ia/agente.ts";

export function provedorClaude(apiKey: string): Provedor {
  // O cliente espera a resposta no WhatsApp: melhor passar para uma pessoa do que demorar.
  const cliente = new Anthropic({ apiKey, timeout: 20_000, maxRetries: 1 });
  return async ({ sistema, conversa, esquema }) => {
    const resposta = await cliente.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 2000,
      system: sistema,
      output_config: { effort: "low", format: { type: "json_schema", schema: esquema } },
      messages: [{ role: "user", content: conversa }],
    });
    if (resposta.stop_reason !== "end_turn")
      throw new Error(`Sem resposta: ${resposta.stop_reason}`);
    const tokens = resposta.usage.input_tokens + resposta.usage.output_tokens;
    for (const bloco of resposta.content)
      if (bloco.type === "text") return { ...JSON.parse(bloco.text), tokens };
    throw new Error("Resposta sem texto");
  };
}
