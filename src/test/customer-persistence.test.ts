import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';
import.meta.env['VITE_DJANGO_API_URL']='https://api.test';
const {saveCustomer,updateCustomer,reissueQR}=await import('@/lib/demo-store');
const customer={id:'GD-1001',name:'Anjali Menon',mobile:'9000000001',house:'House 1',address:'Addr',district:'Kozhikode',panchayathId:'p1',wardId:'w1',routeId:'r1',panchayath:'P',ward:'Ward 01',route:'R',type:'Residential',frequency:'Weekly',status:'Active',registered:'2026-09-01',qr:'GD-QR-1001'};
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});}
describe('Live customer persistence',()=>{
 beforeEach(()=>{Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=test-token'});vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/api/auth/csrf/')?new Response(null,{status:200}):response(customer)));});
 afterEach(()=>vi.unstubAllGlobals());
 it('registers a new customer with POST /api/customers/',async()=>{
  await expect(saveCustomer(customer)).resolves.toEqual(customer);
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe('https://api.test/api/customers/');
  expect(call?.[1]?.method).toBe('POST');
 });
 it('edits the existing customer with PATCH /api/customers/<id>/ instead of creating a duplicate',async()=>{
  await expect(updateCustomer({...customer,name:'Anjali M.'})).resolves.toMatchObject({id:'GD-1001'});
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe('https://api.test/api/customers/GD-1001/');
  expect(call?.[1]?.method).toBe('PATCH');
  expect(call?.[1]?.credentials).toBe('include');
  expect(new Headers(call?.[1]?.headers).get('X-CSRFToken')).toBe('test-token');
  expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({id:'GD-1001',name:'Anjali M.'});
 });
 it('reissues the QR token through the dedicated endpoint without a browser-generated token',async()=>{
  await expect(reissueQR(customer)).resolves.toMatchObject({id:'GD-1001'});
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe('https://api.test/api/customers/GD-1001/reissue-qr/');
  expect(call?.[1]?.method).toBe('POST');
  expect(call?.[1]?.body).toBeUndefined();
 });
 it('does not report success when Django refuses the edit',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/csrf/')?new Response(null,{status:200}):response({mobile:'A customer with this mobile number already exists.'},400)));
  await expect(updateCustomer(customer)).rejects.toMatchObject({status:400,fieldErrors:{mobile:'A customer with this mobile number already exists.'}});
 });
});
