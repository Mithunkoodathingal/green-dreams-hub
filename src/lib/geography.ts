import { z } from 'zod';
import { djangoRequest } from './api';
import type { MasterRecord } from './demo-store';

/**
 * Verified Django geography contract (geography/serializers.py, Oct 2026).
 * Panchayath: UUID id, name, unique code, district, state, is_active, nested read-only wards.
 * Ward: UUID id, panchayath FK, number (>=1, unique per Panchayath), location_name, is_active.
 * Reads require an authenticated session; writes require a Django staff account (IsAdminUser).
 */

export const serverWardSchema = z.object({
  id: z.string(),
  panchayath: z.string(),
  number: z.number().int(),
  location_name: z.string(),
  is_active: z.boolean(),
});
export type ServerWard = z.infer<typeof serverWardSchema>;

export const serverPanchayathSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  district: z.string(),
  state: z.string(),
  is_active: z.boolean(),
  wards: z.array(serverWardSchema).optional(),
});
export type ServerPanchayath = z.infer<typeof serverPanchayathSchema>;

/** Server field mapping: is_active→status, number→wardNo, location_name→location, panchayath→panchayathId. */
export function mapWard(w: ServerWard): MasterRecord {
  return {
    id: w.id,
    name: `Ward ${w.number}`,
    wardNo: String(w.number),
    location: w.location_name,
    panchayathId: w.panchayath,
    status: w.is_active ? 'Active' : 'Inactive',
  };
}

export function mapPanchayath(p: ServerPanchayath): MasterRecord {
  return {
    id: p.id,
    name: p.name,
    status: p.is_active ? 'Active' : 'Inactive',
    detail: `${p.district}, ${p.state} · Code ${p.code}`,
  };
}

/** DRF list views may return a plain array or a paginated {results:[...]} envelope. */
function asArray(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const results = (data as Record<string, unknown>)['results'];
    if (Array.isArray(results)) return results;
  }
  throw new Error('Unexpected response shape from the server.');
}

export async function listPanchayaths(): Promise<ServerPanchayath[]> {
  const data = await djangoRequest<unknown>('/api/panchayaths/');
  return z.array(serverPanchayathSchema).parse(asArray(data));
}

export async function listWards(panchayathId?: string): Promise<ServerWard[]> {
  const query = panchayathId
    ? `?panchayath=${encodeURIComponent(panchayathId)}`
    : '';
  const data = await djangoRequest<unknown>(`/api/wards/${query}`);
  return z.array(serverWardSchema).parse(asArray(data));
}

export async function createPanchayath(input: {
  name: string;
  code: string;
  district: string;
  state: string;
}): Promise<ServerPanchayath> {
  const data = await djangoRequest<unknown>('/api/panchayaths/', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return serverPanchayathSchema.parse(data);
}

export async function createWard(input: {
  panchayath: string;
  number: number;
  location_name: string;
}): Promise<ServerWard> {
  const data = await djangoRequest<unknown>('/api/wards/', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return serverWardSchema.parse(data);
}

/** Existing detail PATCH endpoints; Django AdminOrReadOnly authorises Super Admin/Manager. */
export async function updatePanchayath(id: string, input: {
  name: string; code: string; district: string; state: string;
}): Promise<ServerPanchayath> {
  const data = await djangoRequest<unknown>(`/api/panchayaths/${encodeURIComponent(id)}/`, {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return serverPanchayathSchema.parse(data);
}

export async function updateWard(id: string, input: {
  panchayath: string; number: number; location_name: string;
}): Promise<ServerWard> {
  const data = await djangoRequest<unknown>(`/api/wards/${encodeURIComponent(id)}/`, {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return serverWardSchema.parse(data);
}
