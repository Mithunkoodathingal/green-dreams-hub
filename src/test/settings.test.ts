import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';
import.meta.env['VITE_DJANGO_API_URL']='https://api.test';
const {saveSettings}=await import('@/lib/demo-store');
const values={cgst:9,sgst:9,rate:55,distance:100};
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});}
describe('Live settings persistence',()=>{
 beforeEach(()=>{Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=test-token'});vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/api/auth/csrf/')?new Response(null,{status:200}):response(values)));});
 afterEach(()=>vi.unstubAllGlobals());
 it('saves tax and rate settings with PATCH to the company service',async()=>{
  await expect(saveSettings(values)).resolves.toEqual(values);
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe('https://api.test/api/settings/');
  expect(call?.[1]?.method).toBe('PATCH');
  expect(JSON.parse(String(call?.[1]?.body))).toEqual(values);
  expect(call?.[1]?.credentials).toBe('include');
  expect(new Headers(call?.[1]?.headers).get('X-CSRFToken')).toBe('test-token');
 });
 it('surfaces a Super Admin permission denial instead of reporting success',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/csrf/')?new Response(null,{status:200}):response({detail:'Only a Super Admin can change settings.'},403)));
  await expect(saveSettings(values)).rejects.toMatchObject({status:403,message:'Only a Super Admin can change settings.'});
 });
});
