import {afterEach,describe,expect,it,vi} from 'vitest';

import.meta.env['VITE_DJANGO_API_URL']='https://api.test';
vi.mock('idb',()=>({openDB:vi.fn(()=>{throw new Error('Live requests must not access demo storage');})}));
const {openDB}=await import('idb');
const {loadStore}=await import('@/lib/demo-store');

afterEach(()=>{vi.unstubAllGlobals();vi.clearAllMocks();});

describe('Live workspace integration',()=>{
 it('requests the workspace with session cookies and returns only the server response',async()=>{
  const response={schemaVersion:1,capabilities:{geography:false,operations:false},scope:{status:'unassigned',reason:'Assignments unavailable'},geography:{panchayaths:[],wards:[]}};
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify(response),{status:200})));
  await expect(loadStore()).resolves.toEqual(response);
  expect(fetch).toHaveBeenCalledExactlyOnceWith('https://api.test/api/workspace/',expect.objectContaining({method:'GET',credentials:'include'}));
  expect(openDB).not.toHaveBeenCalled();
 });
 it('rejects unsupported operational data instead of inventing a store',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({schemaVersion:1,capabilities:{geography:true,operations:true},geography:{panchayaths:[],wards:[]}}),{status:200})));
  await expect(loadStore()).rejects.toThrow();
  expect(openDB).not.toHaveBeenCalled();
 });
 it('rejects geography exposure for an unassigned role',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({schemaVersion:1,capabilities:{geography:true,operations:false},scope:{status:'unassigned',reason:null},geography:{panchayaths:[],wards:[]}}),{status:200})));
  await expect(loadStore()).rejects.toThrow();
 });
 it('keeps a missing workspace unavailable rather than substituting demo data',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('Not Found',{status:404})));
  await expect(loadStore()).rejects.toMatchObject({status:404});
  expect(openDB).not.toHaveBeenCalled();
 });
 it.each([401,403,500])('preserves HTTP %s and never accesses demo storage',async(status)=>{
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({detail:'Rejected'}),{status})));
  await expect(loadStore()).rejects.toMatchObject({status});
  expect(openDB).not.toHaveBeenCalled();
 });
 it('does not hide a network failure with illustrative records',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>{throw new TypeError('fetch failed');}));
  await expect(loadStore()).rejects.toMatchObject({status:0});
  expect(openDB).not.toHaveBeenCalled();
 });
});