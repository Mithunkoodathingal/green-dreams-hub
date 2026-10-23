import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';
import.meta.env['VITE_DJANGO_API_URL']='https://api.test';
const {createMaster,updateMaster,deactivateMaster,createAgent,updateAgent,deactivateAgent}=await import('@/lib/masters');
const id='11111111-1111-4111-8111-111111111111';
const input={name:'Adult Diapers',detail:'Diaper waste',status:'Active' as const};
const saved={id,...input};
const agentInput={name:'Field Agent',detail:'',status:'Active' as const,email:'agent@greendreams.eco',mobile:'9876543210',password:'Test-only initial passphrase 42!'};
function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});}
function mockFetch(body:unknown=saved,status=200){vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/api/auth/csrf/')?new Response(null,{status:200}):response(body,status)));}
describe('Live category and brand master persistence',()=>{
 beforeEach(()=>{Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=test-token'});mockFetch();});
 afterEach(()=>vi.unstubAllGlobals());
 it.each(['categories','brands'] as const)('creates a %s record through its Django endpoint without a browser-generated ID',async kind=>{
  await expect(createMaster(kind,input)).resolves.toEqual(saved);
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe(`https://api.test/api/${kind}/`);
  expect(call?.[1]?.method).toBe('POST');
  expect(JSON.parse(String(call?.[1]?.body))).toEqual(input);
 });
 it.each(['categories','brands'] as const)('updates a %s record with PATCH, session cookies and CSRF',async kind=>{
  await expect(updateMaster(kind,id,input)).resolves.toMatchObject({id});
  expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe('https://api.test/api/auth/csrf/');
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe(`https://api.test/api/${kind}/${id}/`);
  expect(call?.[1]?.method).toBe('PATCH');
  expect(call?.[1]?.credentials).toBe('include');
  expect(new Headers(call?.[1]?.headers).get('X-CSRFToken')).toBe('test-token');
 });
 it.each(['categories','brands'] as const)('deactivates a %s record via status-only PATCH',async kind=>{
  mockFetch({...saved,status:'Inactive'});
  await expect(deactivateMaster(kind,id)).resolves.toMatchObject({status:'Inactive'});
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body))).toEqual({status:'Inactive'});
 });
 it('preserves Django field errors such as duplicate names',async()=>{
  mockFetch({name:'This name already exists.'},400);
  await expect(updateMaster('brands',id,input)).rejects.toMatchObject({status:400,fieldErrors:{name:'This name already exists.'}});
 });
 it.each([401,403])('does not report success when Django refuses access (%i)',async status=>{
  mockFetch({detail:'Access denied.'},status);
  await expect(createMaster('categories',input)).rejects.toMatchObject({status});
 });
 it('rejects demo IDs and blank names before requesting a write',async()=>{
  await expect(updateMaster('brands','brands-demo',input)).rejects.toThrow();
  await expect(createMaster('categories',{...input,name:' x '})).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
 });
});
describe('Live agent account persistence',()=>{
 beforeEach(()=>{Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=test-token'});mockFetch({id,name:agentInput.name,status:'Active'});});
 afterEach(()=>vi.unstubAllGlobals());
 it('creates an agent with email as the login ID',async()=>{
  await expect(createAgent(agentInput)).resolves.toMatchObject({id});
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe('https://api.test/api/agents/');
  expect(call?.[1]?.method).toBe('POST');
  expect(JSON.parse(String(call?.[1]?.body))).toEqual(agentInput);
 });
 it('updates an agent with a partial PATCH (email optional on edit)',async()=>{
  await expect(updateAgent(id,{name:'Renamed Agent',status:'Active',detail:''})).resolves.toMatchObject({id});
  const call=vi.mocked(fetch).mock.calls.at(-1);
  expect(call?.[0]).toBe(`https://api.test/api/agents/${id}/`);
  expect(call?.[1]?.method).toBe('PATCH');
  expect(JSON.parse(String(call?.[1]?.body))).toEqual({name:'Renamed Agent',status:'Active',detail:''});
 });
 it('deactivates an agent via status-only PATCH',async()=>{
  mockFetch({id,name:agentInput.name,status:'Inactive'});
  await expect(deactivateAgent(id)).resolves.toMatchObject({status:'Inactive'});
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body))).toEqual({status:'Inactive'});
 });
 it('requires a valid email before creating an agent',async()=>{
  await expect(createAgent({...agentInput,email:'not-an-email'})).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
 });
  it.each(['','   '])('requires an initial password before creating an agent',async password=>{
   await expect(createAgent({...agentInput,password})).rejects.toThrow('Set an initial password.');
   expect(fetch).not.toHaveBeenCalled();
  });
  it('preserves the exact password submitted to Django',async()=>{
   const password='  Test-only passphrase 42!  ';
   await createAgent({...agentInput,password});
   expect(JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body)).password).toBe(password);
  });
  it('surfaces Django password validation errors',async()=>{
   mockFetch({password:['This password is too common.']},400);
   await expect(createAgent(agentInput)).rejects.toMatchObject({status:400,fieldErrors:{password:'This password is too common.'}});
  });
 it.each([401,403])('does not report success when Django refuses access (%i)',async status=>{
  mockFetch({detail:'Only a Super Admin can create agent accounts.'},status);
  await expect(createAgent(agentInput)).rejects.toMatchObject({status});
 });
});
