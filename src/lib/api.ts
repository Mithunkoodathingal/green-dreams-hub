import { z } from 'zod';

/**
 * Django API client. Verified backend contract (source audit, Oct 2026):
 * all endpoints live under /api — auth via accounts.urls, geography via
 * geography.urls. See DJANGO_INTEGRATION.md for status per endpoint.
 */
export const apiBase = import.meta.env['VITE_DJANGO_API_URL']?.replace(/\/+$/,'') || '';
export const isDemo = !apiBase;
const API = '/api';

/** Error thrown by djangoRequest. status 0 = network/configuration failure. fieldErrors carries DRF per-field validation messages. */
export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;
  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function getCookie(name: string): string | null {
  const prefix = `${name}=`;
  const cookie = document.cookie
    .split('; ')
    .find((item) => item.startsWith(prefix));

  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

async function ensureCsrfToken(): Promise<string> {
  await fetch(`${apiBase}${API}/auth/csrf/`, {
    method: 'GET',
    credentials: 'include',
  });

  const token = getCookie('csrftoken');

  if (!token) {
    throw new ApiError(
      0,
      'CSRF token unavailable. Check Django cookie and CORS settings.',
    );
  }

  return token;
}

function defaultMessage(status: number): string {
  switch (status) {
    case 400:
      return 'The request was rejected. Check the highlighted fields.';
    case 401:
      return 'Your session expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record was not found.';
    case 409:
      return 'This conflicts with an existing record.';
    case 429:
      return 'Too many requests. Please wait a moment and retry.';
    default:
      return status >= 500
        ? 'The server encountered an error. Please retry.'
        : `Request failed (${status}). Please retry.`;
  }
}

/** Extracts a human message and per-field errors from a DRF error body. */
function parseErrorBody(
  status: number,
  body: unknown,
): { message: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  let message = '';
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (typeof record['detail'] === 'string') message = record['detail'];
    for (const [key, value] of Object.entries(record)) {
      if (key === 'detail') continue;
      if (Array.isArray(value) && value.length) fields[key] = String(value[0]);
      else if (typeof value === 'string') fields[key] = value;
    }
  }
  if (!message) message = Object.values(fields)[0] || defaultMessage(status);
  return { message, fields };
}

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS', 'TRACE'];

// Dedupe session-expiry notifications so parallel 401s do not stack alerts.
let lastExpiryNotice = 0;
function notifySessionExpired() {
  const now = Date.now();
  if (now - lastExpiryNotice < 5000) return;
  lastExpiryNotice = now;
  window.dispatchEvent(new Event('green-dreams-session-expired'));
}

export async function djangoRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (!apiBase) {
    throw new ApiError(
      0,
      'Django is not connected. This action is unavailable in the preview.',
    );
  }

  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);

  // Never force a JSON content type on multipart/form-data uploads.
  const isFormData =
    typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (init.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!SAFE_METHODS.includes(method)) {
    headers.set('X-CSRFToken', await ensureCsrfToken());
  }

  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      method,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      'Cannot reach the company server. Check that Django is running and your connection is available.',
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const { message, fields } = parseErrorBody(response.status, body);
    if (response.status === 401 && !path.includes('/auth/login/')) {
      notifySessionExpired();
    }
    throw new ApiError(response.status, message, fields);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  mobile: z
    .string()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  email: z.union([z.string().email(), z.literal('')]),
  address: z.string().trim().min(5, 'Enter your address').max(500),
  panchayath: z.string().trim().min(2, 'Enter your local body').max(100),
  ward: z.string().max(100),
  category: z.string().min(1),
  remarks: z.string().max(1000),
  consent: z.literal(true, {
    errorMap: () => ({
      message: 'Please agree to be contacted about this request',
    }),
  }),
});
export type Enquiry = z.infer<typeof enquirySchema>;
/** Proposed endpoints — not yet implemented in the backend. See DJANGO_INTEGRATION.md. */
export function submitEnquiry(data: Enquiry, collection: boolean) {
  return djangoRequest<{ id: string; status: string }>(
    collection ? `${API}/public/collection-requests/` : `${API}/public/enquiries/`,
    { method: 'POST', body: JSON.stringify(enquirySchema.parse(data)) },
  );
}

export interface StaffSession {
  id: string;
  name: string;
  role: string;
  expiresAt: number;
  demo?: boolean;
  agentId?: string | undefined;
  panchayathId?: string | undefined;
}

/** Backend stores role codes; the frontend uses display labels. Unknown roles are rejected. */
export const roleFromCode: Record<string, string> = {
  SA: 'Super Admin',
  M: 'Manager',
  A: 'Collection Agent',
  P: 'Panchayath User',
};
const ROLE_LABELS = Object.values(roleFromCode);
const roleSchema = z.string().transform((role, ctx) => {
  const mapped = roleFromCode[role] ?? role;
  if (!ROLE_LABELS.includes(mapped)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Unsupported role: ${role}`,
    });
    return z.NEVER;
  }
  return mapped;
});
const sessionSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: roleSchema,
  expiresAt: z.number(),
  agentId: z.string().optional(),
  panchayathId: z.string().optional(),
});

let demoSession: StaffSession | null = null;

/**
 * Returns the live session, or null when Django says the caller is
 * unauthenticated (401). Network, server and response-shape failures throw —
 * a backend error must never silently look like "signed out".
 */
export async function currentSession(): Promise<StaffSession | null> {
  if (isDemo) return demoSession;
  try {
    return sessionSchema.parse(await djangoRequest(`${API}/auth/me/`));
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

export async function login(email: string, password: string) {
  z.string().email().max(255).parse(email);
  z.string().min(8).max(128).parse(password);
  return sessionSchema.parse(
    await djangoRequest(`${API}/auth/login/`, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  );
}

/** Demo identities: agents map to sample agent a1, Panchayath Users to sample account pu-1 (Demo Local Body A). */
export function enterDemo(role: string) {
  const base = { expiresAt: Date.now() + 3600000, demo: true, role };
  demoSession =
    role === 'Collection Agent'
      ? { ...base, id: 'a1', name: 'Demo Agent A', agentId: 'a1' }
      : role === 'Panchayath User'
        ? { ...base, id: 'pu-1', name: 'Demo Panchayath User', panchayathId: 'p1' }
        : { ...base, id: 'demo-staff', name: role === 'Manager' ? 'Demo Manager' : 'Demo Super Admin' };
  return demoSession;
}

export async function logout() {
  if (!isDemo) await djangoRequest(`${API}/auth/logout/`, { method: 'POST' });
  demoSession = null;
}
