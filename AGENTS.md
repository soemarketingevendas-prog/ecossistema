<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Data access goes straight from the browser client (`@/integrations/supabase/client`) under RLS; no server functions and no admin client. Why: the tested SQL enforces every rule, the UI only mirrors it.
- Schema comes from the user's SQL file applied verbatim; never author policies or triggers around it without being asked. Why: the policies were tested as a set.
- Permission checks in the UI go through `useAcesso().pode(marca, ...perfis)` (`src/lib/acesso.tsx`), a mirror of `public.pode()`. Why: one place to keep the menu logic aligned with the database.
- All signed-in pages live under `src/routes/_authenticated/` (folder-style routes); Via Direta pages at top-level paths, other brands at `/marca/$marcaId`.
- Dates are formatted only through `src/lib/formato.ts` (America/Sao_Paulo, dd/mm/aaaa). User-facing labels live in `src/lib/rotulos.ts`.
- Database writes use `executar()` (`src/lib/executar.ts`) so database error messages reach the user unchanged.

## Who does what

- **Antigravity owns the front end:** `src/modulos/*/telas/`, `src/components/`, `src/marcas/`, `src/routes/`, `src/assets/`, `src/styles.css`, and the tests of those screens.
- **Claude Code owns the rest:** `src/modulos/*/dados/` and `regras/`, `src/integracoes/`, `src/integrations/`, `src/lib/`, `supabase/`, project config and docs. Claude also reviews front-end work before it is merged.
- A screen that needs new data or a new rule: Antigravity describes what it needs and stops; it does not write the query or rule itself.
- Each agent works on its own branch in its own git worktree, never in a folder where the other has uncommitted changes. Why: two agents editing one folder overwrite each other.
- No commit to `main`, push or publish unless the user asks. Never read or print `.env`.
- Folder-by-folder ownership and the specialist agents are in `docs/ROTA.md`. A new folder gets an owner there first.
