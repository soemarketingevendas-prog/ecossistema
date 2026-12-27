/** Liga a entrada por empresa. Desligada, tudo segue pela tela /auth, como antes. */
export const ENTRADA_POR_EMPRESA = import.meta.env["VITE_ENTRADA_POR_EMPRESA"] === "1";

/** Para onde vai quem ainda não entrou. */
export const PORTA = ENTRADA_POR_EMPRESA ? "/entrada" : "/auth";

/** Só no site de teste: o Diretor do grupo navega como cada nível. Precisa do banco/25, que nunca vai a banco real. */
export const VER_COMO = import.meta.env["VITE_VER_COMO"] === "1";
