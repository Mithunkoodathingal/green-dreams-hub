# Live workspace 404 investigation — 21 October 2026

## Confirmed facts and limits

- The user reports successful local Django login as a Collection Agent and a 404 from `GET http://192.168.29.137:8000/api/workspace/`.
- `loadStore` in `src/lib/demo-store.ts` calls exactly `/api/workspace/` in live mode. No other endpoint is used to assemble the workspace.
- The follow-up upload `green-dreams-backend-main.zip` provides current Django source, safely inspected under `/tmp`. It contains accounts, core and geography only. `config/urls.py` mounts auth/core/geography; `core/urls.py` originally exposed health only. No workspace-equivalent endpoint, operational records or assignment models exist.
- A connection attempt to the LAN server's `/api/health/` timed out from this environment. An HTTP API cannot reveal its underlying models or permission implementation even if reachable.
- Current source confirms auth and geography routes, and confirms the workspace gap. Logout currently returns JSON with HTTP 200, not the previously documented 204. Auth implementation is left unchanged.

## Current frontend response contract (not a confirmed backend response)

The loader expects an unpaginated object of type `StoreData`, not `{results: ...}`. The TypeScript generic does not validate runtime JSON. Every top-level key below is required by the existing UI. Empty arrays mean genuinely no records, not an unimplemented capability.

| Key | Fields per record |
|---|---|
| `customers[]` | `id,name,mobile,house,address,district,panchayathId,wardId,routeId,panchayath,ward,route,type,frequency,status,registered,qr`; optional `alternate,latitude,longitude,remarks,sampleLocation` |
| `collections[]` | `id,clientId,customerId,customerName,agent,date,lines,gross,cgst,sgst,net,paid,method,verification,sync,invoice`; optional `agentId,panchayathId,wardId,routeId,panchayath,ward,route,reference,deviceLat,deviceLng,error`; local-only `photo: Blob` has no JSON transport contract |
| `collections[].lines[]` | `category,brand,weight,rate` |
| `payments[]` | `id,customerId,collectionId,amount,method,reference,date` |
| `panchayathUsers[]` | `id,name,mobile,username,status,panchayathId,created`; optional `email` |
| `audit[]` | `id,date,action,actor` |
| `masters` | Required arrays `categories,brands,panchayaths,wards,routes,agents,rates` |
| Each master record | `id,name,status`; optional `detail,value,panchayathId,wardNo,location,wardIds,panchayathIds,agentId` |
| `settings` | Required numeric `cgst,sgst,rate,distance` — must be real server configuration, never demo defaults |

IDs are strings. Money, weight, rates and coordinates are numbers. Dates are date/ISO timestamp strings. The UI uses `Active`/`Inactive` and `Weekly`/`Monthly`/`Other`. Invoices currently live inside collection records rather than a separate invoice array. `paid` includes receipts at pickup and subsequent receipts, while `payments` holds subsequent transactions; do not double-count them.

### Relationships and consumers

- Customer → one Panchayath, one ward belonging to that Panchayath, and one route covering that ward. Route → multiple wards, possibly across Panchayaths, and one assigned agent.
- Collections link to customers and retain agent/route/ward/Panchayath placement snapshots. Payments link to both customer and collection. Panchayath User accounts link to one Panchayath.
- Dashboard uses customers for pending frequency status; collections and lines for recent records/activity; net/paid for balances; and sync for offline counts. Super Admin/Manager additionally see financial/volume KPIs.
- `OpsProvider` loads the workspace, then `scopeData` mirrors visibility. `raw` is still received by the browser: frontend filtering cannot secure an unscoped response.
- Panchayath and Ward pages use their separate live adapters even when workspace loading fails. Customer, invoice and collection detail screens currently depend on this same workspace; they cannot be made functional without the corresponding supported records.

### Required backend permissions

- Authenticate using the existing Django session and server-derived role, never a client role parameter. Preserve existing CSRF/session login/logout and CORS settings.
- Collection Agent: assigned routes, customers on those routes, own collections, linked payments only, relevant wards/Panchayaths and own agent profile; no Panchayath User account list or audit records. Missing assignment must fail closed, not return organization-wide data.
- Panchayath User: assigned Panchayath and related customers/collections/payments/wards/routes/agents only; no account list or audit. Missing assignment must fail closed.
- Super Admin/Manager: only server-authorized organizational records; Panchayath User writes remain Super Admin-only. Unknown roles are denied. Browser access rules are a UX mirror, not authorization.

## Smallest appropriate resolution

1. Obtain the current Django source: project URL configuration, accounts/auth views and serializers, user model, geography models/views/serializers, any operations/assignment models, and relevant tests. Exclude secrets, databases, customer exports and credentials.
2. If an existing authenticated, server-scoped endpoint fulfils the contract, change only the workspace adapter's path/mapping and its tests.
3. Otherwise implement a read-only DRF workspace endpoint against actual models and assignments, with the existing session authentication. Do not introduce customer/collection/billing/payment/sync models just to satisfy the frontend.
4. If only accounts/geography exist, the full current contract cannot truthfully be served. Agree a reduced, capability-explicit response and unavailable-module UI; do not fill unsupported financial settings with zero or demo defaults, or treat unsupported datasets as real empty datasets.
5. Backend tests must cover unauthenticated denial (401 or 403 according to existing DRF session setup), supported/unknown roles, cross-agent and cross-Panchayath exclusion, missing assignment, record links, concrete response field types and real-empty states. Run them in the Django project before declaring the endpoint ready.

## Changes made in this frontend

- `src/lib/demo-store.ts`: a workspace 404 explicitly identifies the missing service; other HTTP/network failures retain their statuses; no live failure enters IndexedDB/demo mode.
- `src/components/ops-context.tsx`: failed refresh removes previously loaded workspace records instead of continuing to expose stale data.
- `src/test/workspace.test.ts`: credentialed live read, server response preservation, and no demo storage access on 404/401/403/500/network failures.
- `src/test/ops-context.test.tsx`: stale workspace is removed after a failed refresh.
- `AGENTS.md`, `DJANGO_INTEGRATION.md`, `roadmap.md`: recorded integration boundary and blockers.
- `src/lib/api.ts`, login, CSRF retrieval/header, session mapping and logout are unchanged.

## Implemented reduced live contract and backend patch

- `src/lib/workspace.ts` strictly validates `{schemaVersion:1, capabilities:{geography:boolean,operations:false}, scope:{status:'organization'|'unassigned',reason:string|null}, geography:{panchayaths:ServerPanchayath[],wards:ServerWard[]}}`. The full StoreData contract above remains demo-only and is not filled with fabricated live defaults.
- `src/components/live-workspace.tsx` renders real SA/M service areas and an unassigned A/P state; operational pages and direct customer/collection/invoice URLs stay visibly unavailable. No live financial KPI or activity chart is calculated from missing models.
- Backend patch: new `core/workspace.py`, updated `core/urls.py`, updated `geography/views.py`, new `core/test_workspace.py` and isolated test settings/URLs. Delivered separately for the user's existing Django checkout; no backend is hosted or migrated in Lovable.
- DRF session auth, read-only GET, no-store; persisted SA/M roles read active organization geography under the approved product role rules. A/P receive no geography because assignment models do not exist. Unknown roles fail closed even if staff. Existing geography GETs share this rule so they cannot bypass workspace scope. Active nested ward filtering is corrected.
- No customer/collection/invoice/payment/settings/analytics data keys are returned. Existing geography write permissions, auth views, CSRF, logout, CORS, requirements and production settings are unchanged.

## Verification and remaining blockers

- Frontend suite: **40/40 tests passed** across six files, including contract validation, no demo fallback and stale-data regression tests.
- Latest automatic preview compilation: **build OK**. No manual production build or separate typecheck was run; automatic preview compilation is not a claim of a separate typecheck pass.
- Playwright with explicitly mocked session/workspace responses: Collection Agent gets the unavailable screen after 404 and retry, no new-collection action or demo records appear, and no page exceptions occurred. This is simulated integration evidence only.
- Follow-up Playwright checks of the reduced success contract: A and SA dashboards render, direct new-collection URLs show unavailable instead of a form, and no page exceptions occur. Backend authorization is independently covered by Django session tests, not established by these mocked UI checks.
- Django: **11/11 tests passed** with actual session cookies, CSRF enforcement, unknown-role denial, A/P scoping including alternative geography paths, SA/M real data, exact contract and logout revocation. System checks and Python compilation pass under isolated SQLite settings; no production database is touched.
- Test environment: Django 5.2.18, DRF 3.16.1. Supplied production requirements pin DRF 3.18.3; exact production dependency and PostgreSQL execution remain unverified. Frontend separate typecheck was not run (automatic preview compilation succeeds).
- User must apply the separate patch to their Django checkout and restart the LAN server. Production live browser verification remains blocked by LAN reachability; no GitHub push or deployment has been performed. Operations and assignment models remain unimplemented by design.