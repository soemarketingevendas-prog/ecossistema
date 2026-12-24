import { toast } from "sonner";
import { msgErro } from "./formato";

/** Roda uma gravação e mostra a mensagem do banco como ela veio. */
export async function executar(
  acao: () => PromiseLike<{ error: { message: string } | null }>,
  ok?: string,
): Promise<boolean> {
  try {
    const { error } = await acao();
    if (error) {
      toast.error(error.message);
      return false;
    }
    if (ok) toast.success(ok);
    return true;
  } catch (e) {
    toast.error(msgErro(e));
    return false;
  }
}
