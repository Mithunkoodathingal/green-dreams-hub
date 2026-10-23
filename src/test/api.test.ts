import {describe,it,expect,beforeEach,afterEach,vi} from 'vitest';

// Live mode: point the API client at a test host before the modules load.
import.meta.env['VITE_DJANGO_API_URL'] = 'https://api.test';

const {djangoRequest,login,logout,currentSession,ApiError,roleFromCode} = await import('@/lib/api');
type ApiErrorT = InstanceType<typeof ApiError>;
const {listPanchayaths,listWards,createPanchayath,createWard,updatePanchayath,updateWard,mapWard,mapPanchayath} = await import('@/lib/geography');
type ServerPanchayath = import('@/lib/geography').ServerPanchayath;
type ServerWard = import('@/lib/geography').ServerWard;

const samplePanchayath:ServerPanchayath={id:'6b7f08bd-5e4a-49e7-a917-69e0cf27b3f2',name:'Perambra',code:'PER',district:'Kozhikode',state:'Kerala',is_active:true,wards:[{id:'f4cd2d6d-cd8f-48ce-9af4-a142a8f42237',panchayath:'6b7f08bd-5e4a-49e7-a917-69e0cf27b3f2',number:1,location_name:'Town Centre',is_active:true}]};
const sampleWard:ServerWard=samplePanchayath.wards![0]!;

function jsonResponse(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});}

describe('Django API client (verified /api contract)',()=>{
 beforeEach(()=>{
  Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=test-csrf-token'});
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
   const url=String(input);
   if(url.endsWith('/api/auth/csrf/'))return new Response(null,{status:200});
   return jsonResponse({});
  }));
 });
 afterEach(()=>vi.unstubAllGlobals());

 it('maps backend role codes to display labels',()=>{
  expect(roleFromCode['SA']).toBe('Super Admin');
  expect(roleFromCode['M']).toBe('Manager');
  expect(roleFromCode['A']).toBe('Collection Agent');
  expect(roleFromCode['P']).toBe('Panchayath User');
 });

 it('login POSTs to /api/auth/login/ with credentials and maps role code',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
   const url=String(input);
   if(url.endsWith('/api/auth/csrf/'))return new Response(null,{status:200});
   expect(url).toBe('https://api.test/api/auth/login/');
   return jsonResponse({id:'u1',name:'Anu',role:'M',expiresAt:1893456000000});
  }));
  const session=await login('anu@example.com','password123');
  expect(session.role).toBe('Manager');
  const call=vi.mocked(fetch).mock.calls.find(c=>String(c[0]).endsWith('/api/auth/login/'))!;
  const init=call[1] as RequestInit;
  expect(init.credentials).toBe('include');
  expect(JSON.parse(String(init.body))).toEqual({email:'anu@example.com',password:'password123'});
  const headers=new Headers(init.headers);
  expect(headers.get('X-CSRFToken')).toBe('test-csrf-token');
  expect(headers.get('Content-Type')).toBe('application/json');
 });

 it('currentSession returns null only on 401 and throws on server errors',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>jsonResponse({detail:'Authentication credentials were not provided.'},401)));
  await expect(currentSession()).resolves.toBeNull();
  vi.stubGlobal('fetch',vi.fn(async()=>jsonResponse({detail:'Server error'},500)));
  await expect(currentSession()).rejects.toMatchObject({status:500});
 });

 it('rejects an unmapped role code instead of guessing',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>jsonResponse({id:'u1',name:'X',role:'SUPERUSER',expiresAt:1893456000000})));
  await expect(currentSession()).rejects.toThrow();
 });

 it('logout POSTs to /api/auth/logout/ and accepts 204',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
   const url=String(input);
   if(url.endsWith('/api/auth/csrf/'))return new Response(null,{status:200});
   expect(url).toBe('https://api.test/api/auth/logout/');
   return new Response(null,{status:204});
  }));
  await expect(logout()).resolves.toBeUndefined();
 });

 it('surfaces DRF field errors from 400 responses',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
   if(String(input).endsWith('/api/auth/csrf/'))return new Response(null,{status:200});
   return jsonResponse({number:['ward with this panchayath and number already exists.']},400);
  }));
  const err=await djangoRequest('/api/wards/',{method:'POST',body:'{}'}).catch(e=>e);
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiErrorT).status).toBe(400);
  expect((err as ApiErrorT).fieldErrors['number']).toContain('already exists');
 });

 it('throws a network error (status 0) when the server is unreachable',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>{throw new TypeError('fetch failed');}));
  const err=await djangoRequest('/api/panchayaths/').catch(e=>e);
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiErrorT).status).toBe(0);
 });
});

describe('Geography integration (verified endpoints)',()=>{
 beforeEach(()=>Object.defineProperty(document,'cookie',{writable:true,value:'csrftoken=test-csrf-token'}));
 afterEach(()=>vi.unstubAllGlobals());

 it('lists Panchayaths from /api/panchayaths/ and validates the shape',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
   expect(String(input)).toBe('https://api.test/api/panchayaths/');
   return jsonResponse([samplePanchayath]);
  }));
  const rows=await listPanchayaths();
  expect(rows).toHaveLength(1);
  expect(rows[0]!.code).toBe('PER');
 });

 it('accepts a paginated {results} envelope',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>jsonResponse({count:1,results:[samplePanchayath]})));
  await expect(listPanchayaths()).resolves.toHaveLength(1);
 });

 it('lists wards with the ?panchayath= filter',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
   expect(String(input)).toBe('https://api.test/api/wards/?panchayath=6b7f08bd-5e4a-49e7-a917-69e0cf27b3f2');
   return jsonResponse([sampleWard]);
  }));
  const rows=await listWards('6b7f08bd-5e4a-49e7-a917-69e0cf27b3f2');
  expect(rows[0]!.location_name).toBe('Town Centre');
 });

 it('maps server fields to the frontend master record shape',()=>{
  expect(mapWard(sampleWard)).toEqual({id:sampleWard.id,name:'Ward 1',wardNo:'1',location:'Town Centre',panchayathId:sampleWard.panchayath,status:'Active'});
  expect(mapPanchayath(samplePanchayath)).toEqual({id:samplePanchayath.id,name:'Perambra',status:'Active',detail:'Kozhikode, Kerala · Code PER'});
  expect(mapWard({...sampleWard,is_active:false}).status).toBe('Inactive');
 });

 it('creates a Panchayath with the serializer field names',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
   const url=String(input);
   if(url.endsWith('/api/auth/csrf/'))return new Response(null,{status:200});
   expect(url).toBe('https://api.test/api/panchayaths/');
   return jsonResponse({...samplePanchayath,wards:[]},201);
  }));
  const created=await createPanchayath({name:'Perambra',code:'PER',district:'Kozhikode',state:'Kerala'});
  const call=vi.mocked(fetch).mock.calls.find(c=>String(c[0]).endsWith('/api/panchayaths/'))!;
  expect(JSON.parse(String((call[1] as RequestInit).body))).toEqual({name:'Perambra',code:'PER',district:'Kozhikode',state:'Kerala'});
  expect(created.id).toBe(samplePanchayath.id);
 });

 it('creates a ward with panchayath UUID, number and location_name',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
   const url=String(input);
   if(url.endsWith('/api/auth/csrf/'))return new Response(null,{status:200});
   return jsonResponse(sampleWard,201);
  }));
  await createWard({panchayath:samplePanchayath.id,number:1,location_name:'Town Centre'});
  const call=vi.mocked(fetch).mock.calls.find(c=>String(c[0]).endsWith('/api/wards/'))!;
  expect(JSON.parse(String((call[1] as RequestInit).body))).toEqual({panchayath:samplePanchayath.id,number:1,location_name:'Town Centre'});
 });

 it('rejects malformed server payloads instead of rendering false data',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>jsonResponse([{id:1,name:42}])));
  await expect(listPanchayaths()).rejects.toThrow();
 });

 it('edits a Panchayath by PATCHing its existing ID with CSRF and credentials',async()=>{
  const input={name:'Updated Perambra',code:'PER',district:'Kozhikode',state:'Kerala'};
  vi.stubGlobal('fetch',vi.fn(async(url,init)=>{
   if(String(url).endsWith('/api/auth/csrf/'))return new Response(null,{status:200});
   expect(String(url)).toBe(`https://api.test/api/panchayaths/${samplePanchayath.id}/`);
   expect(init?.method).toBe('PATCH');expect(init?.credentials).toBe('include');
   expect(new Headers(init?.headers).get('X-CSRFToken')).toBe('test-csrf-token');
   expect(JSON.parse(String(init?.body))).toEqual(input);
   return jsonResponse({...samplePanchayath,...input});
  }));
  expect((await updatePanchayath(samplePanchayath.id,input)).id).toBe(samplePanchayath.id);
 });

 it('edits a ward by PATCHing its existing ID without creating another record',async()=>{
  const input={panchayath:samplePanchayath.id,number:2,location_name:'Updated Town Centre'};
  vi.stubGlobal('fetch',vi.fn(async(url,init)=>{
   if(String(url).endsWith('/api/auth/csrf/'))return new Response(null,{status:200});
   expect(String(url)).toBe(`https://api.test/api/wards/${sampleWard.id}/`);
   expect(init?.method).toBe('PATCH');expect(init?.credentials).toBe('include');
   expect(new Headers(init?.headers).get('X-CSRFToken')).toBe('test-csrf-token');
   expect(JSON.parse(String(init?.body))).toEqual(input);
   return jsonResponse({...sampleWard,...input});
  }));
  expect((await updateWard(sampleWard.id,input)).number).toBe(2);
 });

 it('keeps a Django permission denial instead of falling back to demo writes',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(url)=>String(url).endsWith('/api/auth/csrf/')?new Response(null,{status:200}):jsonResponse({detail:'Only Super Admin may edit geography.'},403)));
  await expect(updateWard(sampleWard.id,{panchayath:samplePanchayath.id,number:2,location_name:'Centre'})).rejects.toMatchObject({status:403});
 });
});
