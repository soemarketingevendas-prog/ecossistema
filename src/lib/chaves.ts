/** Liga a entrada por empresa. Desligada, tudo segue pela tela /auth, como antes. */
export const ENTRADA_POR_EMPRESA = import.meta.env["VITE_ENTRADA_POR_EMPRESA"] === "1";

/** Para onde vai quem ainda não entrou. */
export const PORTA = ENTRADA_POR_EMPRESA ? "/entrada" : "/auth";

const LEMBRADA = "porta-da-empresa";
/** Quem chegou pelo link de uma empresa sai de volta para ele, e não para a entrada da ROTA. */
export function lembrarPorta(empresa: string | null) {
  try {
    if (empresa) localStorage.setItem(LEMBRADA, empresa);
    else localStorage.removeItem(LEMBRADA);
  } catch {
    // Navegador sem armazenamento: sair leva à entrada comum.
  }
}
export function portaDeSaida(): typeof PORTA {
  try {
    const empresa = ENTRADA_POR_EMPRESA && localStorage.getItem(LEMBRADA);
    // O tipo do roteador só conhece o molde "/entrar/$empresa"; o endereço pronto também serve.
    if (empresa) return `/entrar/${empresa}` as typeof PORTA;
  } catch {
    // Igual a não ter lembrança.
  }
  return PORTA;
}

/** Só no site de teste: o Diretor do grupo navega como cada nível. Precisa do banco/25, que nunca vai a banco real. */
export const VER_COMO = import.meta.env["VITE_VER_COMO"] === "1";
