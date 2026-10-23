import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';
import.meta.env['VITE_DJANGO_API_URL']='https://api.test';
const {createPanchayathUser,updatePanchayathUser}=await import('@/lib/panchayath-users');
const id='11111111-1111-4111-8111-111111111111';
const pid='22222222-2222-4222-8222-222222222222';
const base={name:'Shantha',mobile:'9895678123',email:'Shantha@Gmail.com',username:'shantha123',panchayathId:pid,status:'Active' as const};
const saved={id,name:'Shantha',username:'shantha123',status:'Active'};
function mockFetch(body:unknown=saved,status=200){vi.stubGlobal('fetch',vi.fn(async(url:RequestInfo|URL)=>String(url).endsWith('/api/auth/csrf/')?new Response(null,{status:200}):new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}})));}
const lastBody=()=>JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body));
describe('Live Panchayath User accounts',()=>{
 beforeEach(()=>{Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=t'});mockFetch();});
 afterEach(()=>vi.unstubAllGlobals());
 it('creates via POST with the sign-in email and initial password',async()=>{
  await createPanchayathUser({...base,password:'Initial pass 42!'});
  expect(vi.mocked(fetch).mock.calls.at(-1)?.[0]).toBe('https://api.test/api/panchayath-users/');
  expect(lastBody()).toMatchObject({email:'shantha@gmail.com',password:'Initial pass 42!'});
 });
 it('refuses to create without a password',async()=>{
  await expect(createPanchayathUser(base)).rejects.toThrow('Set an initial password.');
  expect(fetch).not.toHaveBeenCalled();
 });
 it('edit without a password keeps the current one',async()=>{
  await updatePanchayathUser(id,{...base,password:''});
  expect(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.method).toBe('PATCH');
  expect(lastBody()).not.toHaveProperty('password');
 });
 it('edit with a new password resets it',async()=>{
  await updatePanchayathUser(id,{...base,password:'New pass 42!'});
  expect(lastBody().password).toBe('New pass 42!');
 });
});
