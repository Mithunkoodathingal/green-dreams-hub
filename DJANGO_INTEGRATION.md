# Green Dreams ↔ Django integration

Status legend: **[verified]** = confirmed in backend source (audit, Oct 2026); **[proposed]** = frontend contract, not yet implemented in the backend; **[demo]** = IndexedDB preview only.

## Verified endpoints (Phases 1 & 2)

### Route integration update (22 October 2026)

Inspected backend `main` commit `1188a7133333e7fe4e6dae7839ffd8b4ef6e46e5` in Mithunkoodathingal/green-dreams-backend-lovable. This revision now contains operations endpoints; older "proposed/missing" notes below describe the previous audit, not the current repository.

- `POST /api/routes/` creates a route; `PATCH /api/routes/<uuid>/` updates or deactivates it. `GET /api/workspace/` returns persisted scoped routes, agents and geography. Django generates route IDs; updates reuse the existing UUID.
- Request fields: `name`, `detail` (maximum 200), `status`, `agentId` (empty string clears assignment), `wardIds`, `panchayathIds`. The existing backend derives Panchayaths from wards; the supplied validation patch also checks submitted Panchayaths against those wards, with no schema change.
- Only Super Admin/Manager can write, through `AdminOrReadOnly`; session cookies and CSRF remain handled by the existing client. `src/lib/routes.ts` is the live mutation adapter. `RoutesModule` retains confirmation, client hierarchy checks and demo behavior but never calls `saveStore` in live mode. Server field errors remain visible; success follows a valid Django acknowledgement, then a fresh workspace read.
- Backend patch (separate repository): `operations/views.py` validates active agent eligibility, UUID/list input, active parents, exact ward/Panchayath coverage, status, and existing active-customer coverage/deactivation constraints; `operations/test_routes.py` supplies nine route regression tests.
- Verification: full frontend suite 44/44; full isolated Django operations suite 39/39; preview build OK. Browser sign-in, route PATCH reassignment, POST creation and reload passed against an isolated real Django instance using temporary staff/route fixtures and test-only request forwarding. No page errors. No production data or environment configuration changed.
- Deployment remains unverified: `192.168.29.137:8000` timed out from this workspace. The Django repository is read-only here; apply the provided patch there and restart Django. No backend commit/push was performed.

All verified endpoints live under `/api`:

### Rate master save correction (23 October 2026)

- The Rates page now creates with `POST /api/rates/`, edits with `PATCH /api/rates/<uuid>/`, and deactivates with a status-only PATCH. Django's existing `RateView`/`SimpleMasterView` already supports these actions; no backend change is required for this fix.
- `src/lib/rates.ts` validates requests and acknowledgements; fields are `name`, `detail`, `status` and positive `value`. Django generates new IDs and allows writes only for Super Admin/Manager. Session cookies, CSRF retrieval and `X-CSRFToken` are unchanged.
- Live saves never call `saveStore`; demo edits remain local. After Django acknowledges a save, the workspace is refreshed. Rate masters are separate from tax settings and historical invoice snapshots.
- Verification: 60 frontend tests passed and preview build OK. Signed in as an isolated real Django Manager through the app, PATCHed ₹50/kg to ₹60/kg, reloaded and read back ₹60/kg; tax remained 10%/10%. A real duplicate-name 400 response remained visible in the form, with no page errors. Test-only forwarding connected the preview to the isolated backend; the user's LAN deployment was not tested or modified.

| Endpoint | Methods | Auth | Status |
|---|---|---|---|
| `/api/health/` | GET | Public | [verified] `{status:'ok'}` |
| `/api/auth/csrf/` | GET/POST | Public | [verified] sets readable `csrftoken` cookie |
| `/api/auth/login/` | POST | Public | [verified] email+password, sets session cookie |
| `/api/auth/me/` | GET | Session | [verified] 401 when unauthenticated |
| `/api/auth/logout/` | POST | Session | [verified] 204 on success |
| `/api/panchayaths/` | GET/POST | GET: `IsAuthenticated`; POST: `IsAdminUser` | [verified] |
| `/api/wards/` | GET/POST | GET: `IsAuthenticated`; POST: `IsAdminUser` | [verified] filter `?panchayath=<uuid>` |
| `/api/settings/` | GET/PATCH | GET: any known role; PATCH: Super Admin only | [verified] `{cgst, sgst, rate, distance}`; rate must be > 0 |
| `/api/workspace/` | GET | Session, scoped per role | [verified] includes `masters.rates` (Rate masters with `value`) and `settings` |
| `/api/rates/`, `/api/rates/<uuid>/` | GET/POST, GET/PATCH | Read: known role; write: Super Admin/Manager | [verified] `{id, name, detail, status, value}`; `value` must be > 0 |
| `/api/categories/`, `/api/categories/<uuid>/` | GET/POST, GET/PATCH | Read: known role; write: Super Admin/Manager | [verified] `{id, name, detail, status}`; duplicate names rejected |
| `/api/brands/`, `/api/brands/<uuid>/` | GET/POST, GET/PATCH | Read: known role; write: Super Admin/Manager | [verified] `{id, name, detail, status}`; duplicate names rejected |
| `/api/agents/`, `/api/agents/<uuid>/` | GET/POST, GET/PATCH | Read: scoped; write: Super Admin only | [verified] create needs `email` (becomes the login username) and `password`; `mobile` optional; edits may omit email/mobile and never send a password |

Agent creation password correction (23 October 2026): The live new-agent form collects a masked initial password and sends it as `password` through `createAgent`. Django validates password strength and hashes it with `set_password`; validation failures stay visible in the form. No password enters workspace records or demo storage. Existing-agent edits do not show or send passwords. No backend change is required.

Verification: 80 frontend tests pass and preview build OK. Against isolated real Django, a Super Admin submitted a weak password (400 shown in the form), created an agent with a valid password (201), reloaded to read it back, edited without a password (200), and reloaded again. The stored password was hashed and still matched the initial credential after editing; no browser page errors. Test-only forwarding was used; the user's LAN installation was not modified or verified.

Rate resolution (23 October 2026): New Collection matches active Rate master names to the waste category, then falls back to `settings.rate`, then the first active Rate master, then zero. Staff can select a plan or override a line's rate. Editing a Rate master does not change tax settings or historical invoices. The Settings module saves separately through `saveSettings` (PATCH `/api/settings/`, Super Admin only); demo mode stays local.

Field shapes (from `geography/serializers.py`):
- Panchayath: `{id: uuid, name, code (unique), district, state, is_active, wards: [...read-only nested], created_at, updated_at}`
- Ward: `{id: uuid, panchayath: uuid, number (int ≥ 1, unique per Panchayath), location_name, is_active, created_at, updated_at}`
- Frontend mapping: `is_active→status`, `number→wardNo`, `location_name→location`, `panchayath→panchayathId`. Nested ward arrays are read-only; the frontend never posts them.
- Current repository revision `84fd1c3a916498fc92f5c4f7e15c57ec8069a2b4` uses ModelViewSet/DefaultRouter in geography/views.py and geography/urls.py: detail PATCH already exists at `/api/panchayaths/<uuid>/` and `/api/wards/<uuid>/`. The older list/create-only audit above is superseded.
- Geography editing update (23 October 2026): `updatePanchayath` and `updateWard` PATCH existing UUIDs; only `can(role,'edit-geography')` exposes edit controls (Super Admin only), including demo views. Live forms prefill existing fields, retain CSRF/cookies, surface validation/permission failures, and refresh the list plus workspace after acknowledgment. Create permissions are unchanged.
- **Required Django change:** the existing `AdminOrReadOnly` permits Managers to update. Delivered `geography/views.py` applies the existing `SuperAdminOnly` permission to both PUT and PATCH, retains scoped reads/create permissions, and prevents moving a ward linked to customers/routes. No URL or schema migration is needed. `geography/test_editing.py` covers in-place edits, non-SA/anonymous denial, PUT bypass, duplicate ward numbers, safe moves and existing Manager create access. Apply the supplied source files in the separate backend; the user's LAN server is not changed here.
- Verification: all 88 frontend tests and 11 isolated Django geography tests pass; preview build OK. Browser sign-in as a real isolated Django Super Admin, Panchayath/ward PATCH and reload readback passed; signed-in Manager has no edit buttons on either page. No browser page errors. Test-only forwarding was used; the user's LAN deployment is unverified.

Authentication details:
- Session cookie auth with CSRF. The frontend fetches `/api/auth/csrf/` before every unsafe request and sends `X-CSRFToken`. Backend must keep the `csrftoken` cookie readable (not HttpOnly) and allow credentialed CORS from the frontend origin.
- Login returns the authenticated user; `is_staff` controls admin write permissions. Do **not** mark all users `is_staff` — keep `IsAdminUser` meaningful.
- Backend role codes map to frontend labels: `SA→Super Admin`, `M→Manager`, `A→Collection Agent`, `P→Panchayath User`. Unknown codes are rejected, never guessed.
- Session response contract expected by the frontend: `{id, name, role, expiresAt}` (Unix milliseconds), optionally `agentId` / `panchayathId` for scoped roles. If the backend session serializer does not yet return this exact shape, align it — the frontend validates strictly and rejects malformed sessions rather than rendering false data.
- 401 handling: `/auth/me/` 401 = signed out (redirect to login). Any other failure (network, 5xx, bad shape) is shown as a server error with retry — never silently treated as signed out.

Frontend wiring (Phase 1 & 2):
- `src/lib/api.ts` — `djangoRequest` (CSRF, credentials, 204, DRF field-error parsing, network errors as status 0), `login/logout/currentSession`, role-code mapping.
- `src/lib/geography.ts` — validated list/create/update functions and field mappers for Panchayaths and Wards.
- `src/components/ops-geography.tsx` — live Panchayaths/Wards modules with loading/error/retry, create forms and Super Admin edit forms. Used only when Django is connected; demo mode retains IndexedDB with the same edit restriction.

## Proposed endpoints (Phases 3+ — not yet in the backend)

The frontend already calls these paths in live mode; the backend must implement them before the corresponding modules leave demo mode:

- `GET /api/workspace/` — typed `StoreData` scoped to the authenticated staff member. Never return the full organization dataset to restricted roles.
- `POST /api/customers/`, `POST /api/collections/` (header `Idempotency-Key: <clientId>`), `POST /api/payments/` (idempotency key), `POST /api/sync/` — offline queue flush.
- `POST /api/public/enquiries/`, `POST /api/public/collection-requests/` — public forms. Submission does not confirm pickup; owner notification is not configured.
- Invoices, payments, review and export endpoints need dedicated read/create/update actions. The whole-workspace demo save must not be used in production.

### Customers (implemented in the backend)

- `POST /api/customers/` — register a new customer; Django assigns the ID and QR token.
- `PATCH /api/customers/<id>/` — edit an existing customer in place. The frontend calls this via `updateCustomer`; never POST an edit, which would create a duplicate.
- `POST /api/customers/<id>/reissue-qr/` — replace the opaque QR token; Django generates the new token, the browser never invents production tokens.
- `GET /api/customers/?search=`, `GET /api/customers/<id>/`, `GET /api/customers/<id>/ledger/`, `GET /api/customers/qr-lookup/` — reads scoped to the caller's role.

## Standing rules

- Django is the only authoritative backend: authentication, profiles, authorization, transactions, financial verification, evidence proximity, invoice identifiers and totals. The browser never approves evidence or gateway payments.
- Demo records live only in the IndexedDB adapter and are clearly labelled illustrative. Demo sign-in is not production authentication.
- Rates need effective-date, area, customer-type and service-type resolution. The default ₹45/kg is illustrative, not a company price. Default tax percentages are 9% CGST and 9% SGST, configurable for demo estimates.
- Collection photo transport requires multipart uploads or a signed upload contract; JSON serialization is not suitable for Blob evidence. Backend must associate photos, device GPS, timestamps and immutable idempotency keys.
- Offline queue retains multiple records and photos. Per-record synchronization, conflict responses, photo upload dependencies and retry acknowledgements require the `/api/sync/` contract. The retry control fails explicitly without a service and retains records.
- Staff profiles are required; profile editing, avatar upload and role/area assignments need dedicated permission-protected endpoints. Roles must not be writable through ordinary profile edits.
- Razorpay initiation, signed callback/webhook verification, WhatsApp Business sharing, password recovery and production session lifecycle require backend contracts. Manual demo payments do not represent gateway success.
- WhatsApp: current build uses click-to-chat only. Automated delivery needs a provider (Twilio/Interakt/WATI), approved templates and backend credentials.
- Photo/GPS verification is deferred (`FEATURES.photoVerification=false`).
- Reports offer filtered collection CSV and customer ledger export. Formal monthly consolidated statements, cancellation workflows and authoritative running ledger entries require agreed accounting endpoints.

## Role, hierarchy and routing model (proposed)

- Models: Panchayath **[verified]**; Ward(FK panchayath, number unique per panchayath, location_name) **[verified]**; Route(M2M wards, M2M panchayaths, FK agent); Customer(FK panchayath, FK ward, FK route; validate ward∈panchayath and route covers ward); PanchayathUser(FK panchayath, unique username/mobile/email, no browser-set passwords) — all **[proposed]**.
- Collections snapshot panchayath/ward/route/agent IDs and names, and keep the client idempotency key.
- Enforce scoping server-side for every endpoint and export: agents = assigned routes + own collections; Panchayath Users = assigned Panchayath only; customer CSV only for Super Admin/Manager; agent collection export only for the current IST day.
- Collection status (pending/completed/fixed) may be computed server-side using the same weekly/monthly rule in `src/lib/hierarchy.ts`.

## Offline PWA

The service worker is generated by vite-plugin-pwa, with a single guarded registration wrapper. It never registers in dev, iframe or Lovable previews. Production navigation uses NetworkFirst. Offline app-shell behavior and installed-app caching must be tested after publication; no offline availability is promised in the editor.

## Verification performed (Phases 1 & 2)

- Unit tests (`src/test/api.test.ts`): CSRF fetch before unsafe requests, `credentials: 'include'`, `/api/auth/login/` body and role-code mapping, 401→null vs 5xx→throw on `/auth/me/`, 204 logout, DRF field-error extraction, network failure as status 0, geography list/filter/create payloads, paginated envelope, malformed-payload rejection.
- Full typecheck and test suite pass.
- **Blocked:** live browser verification against a running Django instance — no backend was reachable from this environment (`/api/health/` connection refused). Run the app with `VITE_DJANGO_API_URL` pointing at a local Django server and confirm: sign in/out, session persistence across reload, Panchayath list/create (staff) and 403 (non-staff), Ward list with `?panchayath=` filter and duplicate-number rejection.
