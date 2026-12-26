/** Ligado na Vercel, menos onde VITE_DEMONSTRACAO=0: a teste usa o banco de teste e a producao usa o banco real. */
export const DEMONSTRACAO = import.meta.env["VITE_DEMONSTRACAO"] === "1";
