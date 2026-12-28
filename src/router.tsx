import { QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter, parseSearchWith, stringifySearchWith } from "@tanstack/react-router";
import { registrarErro } from "@/lib/registrar-erro";
import { routeTree } from "./routeTree.gen";

/**
 * Número de campanha da Meta tem 18 dígitos, e o JavaScript arredonda. O que mudaria ao virar número
 * continua texto: senão o endereço do formulário trocaria a origem do lead.
 */
export function lerValor(v: string): unknown {
  const lido: unknown = JSON.parse(v);
  if (typeof lido === "number" && String(lido) !== v) throw new Error("número que não cabe");
  return lido;
}

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (e) => registrarErro("leitura", e) }),
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    parseSearch: parseSearchWith(lerValor),
    stringifySearch: stringifySearchWith(JSON.stringify, lerValor),
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
