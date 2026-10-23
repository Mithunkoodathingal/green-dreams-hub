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
- Route mutations use the dedicated Django adapter in src/lib/routes.ts in live mode; whole-workspace writes remain demo-only to preserve server authorization and authoritative persistence.
- Rate master create/update/deactivate uses src/lib/rates.ts in live mode and refreshes the workspace after Django acknowledgement; keep these writes separate from tax settings and historical invoice snapshots.
- Category, brand and agent create/update/deactivate use src/lib/masters.ts in live mode (agents are Django staff accounts: create requires an email login and initial password; edits omit passwords); credentials are sent only to Django, never stored in workspace records; whole-workspace writes remain demo-only.
- Customer edits use updateCustomer (PATCH /api/customers/<id>/) and QR reissue uses reissueQR (POST /api/customers/<id>/reissue-qr/) in live mode; never POST an edit to /api/customers/, which would create a duplicate, and never invent production QR tokens in the browser.
- Geography edits use src/lib/geography.ts detail PATCH requests and refresh both the live list and workspace after acknowledgement; frontend edit visibility uses can and Django must enforce edit authorization independently while protecting linked ward placements.
- Panchayath User create/update/status use src/lib/panchayath-users.ts in live mode; Django signs staff in by email, so live accounts require an email and passwords are sent only to Django (blank on edit keeps the current one).
