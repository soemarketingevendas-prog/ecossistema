import { toast } from "sonner";
import { msgErro } from "./formato";
import { registrarErro } from "./registrar-erro";

interface Resposta {
  data?: unknown;
  error: { message: string; code?: string } | null;
}

/** Troca só as mensagens técnicas do banco. As escritas por nós já vêm em português. */
export function traduzirErro(e: { message: string; code?: string }): string {
  if (e.code === "23505") {
    if (e.message.includes("telefone_chave")) return "Este telefone já está em outro cadastro.";
    if (e.message.includes("cargos_nome")) return "Já existe um cargo com este nome.";
    if (e.message.includes("acessos_email"))
      return "Este e-mail já tem esse cargo em uma das empresas escolhidas. Nada foi liberado.";
    return "Já existe um cadastro igual a este.";
  }
  if (e.code === "42501") return "Seu perfil não permite esta mudança.";
  if (e.code === "23514") return "Algum campo está com um valor que não é aceito.";
  if (e.code === "23503") return "Este cadastro está em uso e não pode ser apagado.";
  return e.message;
}

/**
 * Roda uma gravação e avisa o resultado. Em update e delete, termine com
 * .select("id"): se nenhuma linha mudou, o aviso é de erro, não de "salvo".
 */
export async function executar(acao: () => PromiseLike<Resposta>, ok?: string): Promise<boolean> {
  try {
    const { data, error } = await acao();
    if (error) {
      registrarErro("gravacao", error);
      toast.error(traduzirErro(error));
      return false;
    }
    if (Array.isArray(data) && data.length === 0) {
      toast.error("Nada foi alterado. Atualize a página e confira se você tem permissão.");
      return false;
    }
    if (ok) toast.success(ok);
    return true;
  } catch (e) {
    registrarErro("gravacao", e);
    toast.error(msgErro(e));
    return false;
  }
}
