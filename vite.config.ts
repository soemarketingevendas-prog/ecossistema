// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { fileURLToPath } from "node:url";

import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Demonstração: troca o banco por dados inventados, para testar as telas sem login.
const demonstracao = {
  name: "banco-de-demonstracao",
  enforce: "pre" as const,
  resolveId: (id: string) =>
    /(^@|\/src)\/integrations\/supabase\/client(\.ts)?$/.test(id)
      ? fileURLToPath(new URL("./src/demonstracao/banco.ts", import.meta.url))
      : null,
};

export default defineConfig({
  vite: { plugins: process.env["VITE_DEMONSTRACAO"] === "1" ? [demonstracao] : [] },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
