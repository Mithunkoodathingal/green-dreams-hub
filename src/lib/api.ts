import { z } from 'zod';
export const apiBase = import.meta.env['VITE_DJANGO_API_URL']?.replace(/\/$/,'') || '';
export const isDemo = !apiBase;
function getCookie(name: string): string | null {
  const prefix = `${name}=`;
  const cookie = document.cookie
    .split('; ')
    .find((item) => item.startsWith(prefix));

  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}

async function ensureCsrfToken(): Promise<string> {
  await fetch(`${apiBase}/auth/csrf/`, {
    method: 'GET',
    credentials: 'include',
  });

  const token = getCookie('csrftoken');

  if (!token) {
    throw new Error(
      'CSRF token unavailable. Check Django cookie and CORS settings.',
    );
  }

  return token;
}

export async function djangoRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (!apiBase) {
    throw new Error(
      'Django is not connected. This action is unavailable in the preview.',
    );
  }

  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) {
    headers.set('X-CSRFToken', await ensureCsrfToken());
  }

  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    method,
    credentials: 'include',
    headers,
  });

  if (response.status === 401) {
    window.dispatchEvent(new Event('green-dreams-session-expired'));
    throw new Error('Your session expired. Please sign in again.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(
      body?.detail || `Request failed (${response.status}). Please retry.`,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
export const enquirySchema=z.object({name:z.string().trim().min(2,'Enter your name').max(100),mobile:z.string().regex(/^[6-9]\d{9}$/,'Enter a valid 10-digit Indian mobile number'),email:z.union([z.string().email(),z.literal('')]),address:z.string().trim().min(5,'Enter your address').max(500),panchayath:z.string().trim().min(2,'Enter your local body').max(100),ward:z.string().max(100),category:z.string().min(1),remarks:z.string().max(1000),consent:z.literal(true,{errorMap:()=>({message:'Please agree to be contacted about this request'})})});
export type Enquiry=z.infer<typeof enquirySchema>;
export function submitEnquiry(data:Enquiry, collection:boolean){return djangoRequest<{id:string,status:string}>(collection?'/public/collection-requests/':'/public/enquiries/',{method:'POST',body:JSON.stringify(enquirySchema.parse(data))});}
export interface StaffSession {id:string;name:string;role:string;expiresAt:number;demo?:boolean;agentId?:string|undefined;panchayathId?:string|undefined}
const sessionSchema=z.object({id:z.string(),name:z.string(),role:z.enum(['Super Admin','Manager','Collection Agent','Panchayath User']),expiresAt:z.number(),agentId:z.string().optional(),panchayathId:z.string().optional()});
let demoSession:StaffSession|null=null;
export async function currentSession():Promise<StaffSession|null>{if(isDemo)return demoSession;try{return sessionSchema.parse(await djangoRequest('/auth/me/'));}catch{return null;}}
export async function login(email:string,password:string){z.string().email().max(255).parse(email);z.string().min(8).max(128).parse(password);return sessionSchema.parse(await djangoRequest('/auth/login/',{method:'POST',body:JSON.stringify({email,password})}));}
/** Demo identities: agents map to sample agent a1, Panchayath Users to sample account pu-1 (Demo Local Body A). */
export function enterDemo(role:string){const base={expiresAt:Date.now()+3600000,demo:true,role};demoSession=role==='Collection Agent'?{...base,id:'a1',name:'Demo Agent A',agentId:'a1'}:role==='Panchayath User'?{...base,id:'pu-1',name:'Demo Panchayath User',panchayathId:'p1'}:{...base,id:'demo-staff',name:role==='Manager'?'Demo Manager':'Demo Super Admin'};return demoSession;}
export async function logout(){if(!isDemo)await djangoRequest('/auth/logout/',{method:'POST'});demoSession=null;}
