import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';
import.meta.env['VITE_DJANGO_API_URL']='https://api.test';
const {createRoute,updateRoute,deactivateRoute}=await import('@/lib/routes');
const {saveStore,loadStore}=await import('@/lib/demo-store');
const id='11111111-1111-4111-8111-111111111111';
const ward='22222222-2222-4222-8222-222222222222';
const panchayath='33333333-3333-4333-8333-333333333333';
const agent='44444444-4444-4444-8444-444444444444';
const input={name:'Test Route - 1',detail:'Whole Kottoli panchayath',status:'Active' as const,wardIds:[ward],panchayathIds:[panchayath],agentId:agent};
const saved={id,...input};
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});}
describe('Live route persistence',()=>{
 beforeEach(()=>{Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=test-token'});vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/api/auth/csrf/')?new Response(null,{status:200}):response(saved)));});
 afterEach(()=>vi.unstubAllGlobals());
 it('creates a route using POST and all coverage and assignment fields, without a client ID',async()=>{
  await expect(createRoute(input)).resolves.toEqual(saved);
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe('https://api.test/api/routes/');
  expect(call?.[1]?.method).toBe('POST');
  expect(JSON.parse(String(call?.[1]?.body))).toEqual(input);
  expect(call?.[1]?.credentials).toBe('include');
  expect(new Headers(call?.[1]?.headers).get('X-CSRFToken')).toBe('test-token');
 });
 it('updates the existing UUID with PATCH and reads the confirmed assignment from Django',async()=>{
  await expect(updateRoute(id,input)).resolves.toMatchObject({id,agentId:agent});
  expect(vi.mocked(fetch).mock.calls.at(-1)?.[0]).toBe(`https://api.test/api/routes/${id}/`);
  expect(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.method).toBe('PATCH');
 });
 it('clears an assignment using an empty agentId',async()=>{
  await updateRoute(id,{...input,agentId:''});
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body)).agentId).toBe('');
 });
 it('deactivates through PATCH instead of saving a workspace',async()=>{
  await deactivateRoute(id);
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body))).toEqual({status:'Inactive'});
 });
 it('surfaces Django validation fields without reporting success',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/csrf/')?new Response(null,{status:200}):response({wardIds:['Every ward must belong to a selected Panchayath.']},400)));
  await expect(updateRoute(id,input)).rejects.toMatchObject({status:400,fieldErrors:{wardIds:'Every ward must belong to a selected Panchayath.'}});
 });
 it.each([401,403])('propagates unauthorized response %i',async(status)=>{
  vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/csrf/')?new Response(null,{status:200}):response({detail:'Access denied.'},status)));
  await expect(createRoute(input)).rejects.toMatchObject({status});
 });
 it('rejects invalid coverage and IDs before writing',async()=>{
  await expect(createRoute({...input,wardIds:[]})).rejects.toThrow();
  await expect(updateRoute('route-demo',input)).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
 });
 it('keeps the whole-workspace production safeguard in place',async()=>{
  await expect(saveStore({} as Parameters<typeof saveStore>[0])).rejects.toThrow('Production writes must use a dedicated Django endpoint.');
  expect(fetch).not.toHaveBeenCalled();
 });
 it('reloads the workspace from Django rather than IndexedDB',async()=>{
  await loadStore();
  expect(vi.mocked(fetch).mock.calls.at(-1)?.[0]).toBe('https://api.test/api/workspace/');
 });
});