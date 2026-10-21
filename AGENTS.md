<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Keep the supported TanStack Start file-based router; public pages and an operations layout use separate route trees so the two experiences remain distinct.
- Django owns production authentication, profiles, authorization, transactions, and financial verification; keep frontend services behind an API adapter and never introduce a competing production database.
- Isolate illustrative demo records in an IndexedDB adapter, clearly separate from live responses, so UI workflows can be reviewed before Django is connected.
- Never approve evidence or gateway payments in the browser; only Django responses can establish authoritative verification.
- Queue offline collections with immutable client transaction identifiers and retained evidence so reconnect retries can be idempotent.
- Register generated offline service workers only through one guarded production wrapper to avoid stale editor previews.
- Mark invoice and QR card print targets with print-document and isolate those targets in print media so surrounding controls and injected page chrome cannot enter printouts.
- Apply role visibility through scopeData/can in src/lib/access.ts and keep the full workspace (raw) only for permitted admin writes, so every module shares one scoping rule that Django can mirror server-side.
- Keep hierarchy validation and collection-cycle status in src/lib/hierarchy.ts as pure functions so forms, tests and future backend data use identical rules.
- Report KPIs, breakdowns and exports must all come from filterReport so filtered figures always agree.
- Gate deferred photo/GPS verification behind FEATURES in src/lib/features.ts rather than deleting it.
- Fail closed on live workspace read/refresh errors without demo fallback or stale records; backend capabilities and scoped response contracts must be established from current Django source before changing integration paths.
- Keep the versioned live workspace capability response separate from the demo StoreData shape; render unsupported operational modules as unavailable rather than filling absent records or settings with defaults.
