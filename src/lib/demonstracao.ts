/** Ligado na Vercel, menos onde VITE_DEMONSTRACAO=0: hoje só a branch teste, que usa o banco de teste. */
export const DEMONSTRACAO = import.meta.env["VITE_DEMONSTRACAO"] === "1";
