import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';
import.meta.env['VITE_DJANGO_API_URL']='https://api.test';
const {createRate,updateRate,deactivateRate}=await import('@/lib/rates');
const id='11111111-1111-4111-8111-111111111111';
const input={name:'Diaper Waste Rate Per KG',detail:'Charge for Diaper',status:'Active' as const,value:60};
const saved={id,...input};
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});}
describe('Live Rate master persistence',()=>{
 beforeEach(()=>{Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=test-token'});vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/api/auth/csrf/')?new Response(null,{status:200}):response(saved)));});
 afterEach(()=>vi.unstubAllGlobals());
 it('creates through the rate endpoint without sending a browser-generated ID',async()=>{
  await expect(createRate(input)).resolves.toEqual(saved);
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe('https://api.test/api/rates/');
  expect(call?.[1]?.method).toBe('POST');
  expect(JSON.parse(String(call?.[1]?.body))).toEqual(input);
 });
 it('updates the existing rate to ₹60/kg with PATCH, session cookies and CSRF',async()=>{
  await expect(updateRate(id,input)).resolves.toMatchObject({id,value:60});
  expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe('https://api.test/api/auth/csrf/');
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe(`https://api.test/api/rates/${id}/`);
  expect(call?.[1]?.method).toBe('PATCH');
  expect(call?.[1]?.credentials).toBe('include');
  expect(new Headers(call?.[1]?.headers).get('X-CSRFToken')).toBe('test-token');
  expect(JSON.parse(String(call?.[1]?.body))).toEqual(input);
 });
 it('deactivates via status-only PATCH without deleting history or changing tax settings',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/csrf/')?new Response(null,{status:200}):response({...saved,status:'Inactive'})));
  await expect(deactivateRate(id)).resolves.toMatchObject({status:'Inactive',value:60});
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body))).toEqual({status:'Inactive'});
 });
 it('preserves Django field errors',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/csrf/')?new Response(null,{status:200}):response({name:'This name already exists.'},400)));
  await expect(updateRate(id,input)).rejects.toMatchObject({status:400,fieldErrors:{name:'This name already exists.'}});
 });
 it.each([401,403])('does not report success when Django refuses access (%i)',async status=>{
  vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/csrf/')?new Response(null,{status:200}):response({detail:'Access denied.'},status)));
  await expect(updateRate(id,input)).rejects.toMatchObject({status});
 });
 it('rejects missing, zero and negative rate values before requesting a write',async()=>{
  for(const value of [0,-1,NaN])await expect(createRate({...input,value})).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
 });
 it('rejects demo IDs and malformed server acknowledgements',async()=>{
  await expect(updateRate('rates-demo',input)).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
  vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/csrf/')?new Response(null,{status:200}):response({id})));
  await expect(updateRate(id,input)).rejects.toThrow();
 });
});