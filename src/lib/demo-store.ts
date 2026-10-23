import {openDB} from 'idb';
import {newId} from './uuid';
import {isDemo,djangoRequest} from './api';
import {calculateTotals, type CollectionLine} from './finance';
export type {CollectionLine} from './finance';

/** Customer belongs to exactly one Panchayath and one ward under it; its route must cover that ward. Display names are kept alongside IDs for readability. */
export interface Customer {id:string;name:string;mobile:string;alternate?:string|undefined;house:string;address:string;district:string;panchayathId:string;wardId:string;routeId:string;panchayath:string;ward:string;route:string;type:string;frequency:string;status:string;registered:string;qr:string;latitude?:number|undefined;longitude?:number|undefined;remarks?:string|undefined;sampleLocation?:boolean|undefined;}
/** Shared master record. Wards use panchayathId/wardNo/location; routes use wardIds/panchayathIds/agentId. */
export interface MasterRecord {id:string;name:string;status:string;detail?:string|undefined;value?:number|undefined;panchayathId?:string|undefined;wardNo?:string|undefined;location?:string|undefined;wardIds?:string[]|undefined;panchayathIds?:string[]|undefined;agentId?:string|undefined;}
/** Collections snapshot the administrative placement at the time of collection so history survives later reassignment. */
export interface Collection {id:string;clientId:string;customerId:string;customerName:string;agent:string;agentId?:string|undefined;panchayathId?:string|undefined;wardId?:string|undefined;routeId?:string|undefined;panchayath?:string|undefined;ward?:string|undefined;route?:string|undefined;date:string;lines:CollectionLine[];gross:number;cgst:number;sgst:number;net:number;paid:number;method:string;reference?:string|undefined;photo?:Blob|undefined;deviceLat?:number|undefined;deviceLng?:number|undefined;verification:string;sync:string;invoice:string;error?:string|undefined;}
export interface Payment {id:string;customerId:string;collectionId:string;amount:number;method:string;reference:string;date:string;}
export interface Audit {id:string;date:string;action:string;actor:string;}
/** Panchayath User account profile. Credentials are never stored in the browser; Django issues them. */
export interface PanchayathUser {id:string;name:string;mobile:string;email?:string|undefined;username:string;status:string;panchayathId:string;created:string;}
export interface StoreData {customers:Customer[];collections:Collection[];payments:Payment[];panchayathUsers:PanchayathUser[];masters:{categories:MasterRecord[];brands:MasterRecord[];panchayaths:MasterRecord[];wards:MasterRecord[];routes:MasterRecord[];agents:MasterRecord[];rates:MasterRecord[]};audit:Audit[];settings:{cgst:number;sgst:number;rate:number;distance:number;};}

const categories=['Baby Diapers','Adult Diapers','Sanitary Pads','Urine Bags','Dialysis Bags','Dialysis Tubes'];

/** Illustrative demo workspace. Coordinates are sample points around Kozhikode city, not verified customer locations. Dates are relative to first load so collection-status states are demonstrable. */
export function buildSeed(now=Date.now()):StoreData{
 const panchayaths:MasterRecord[]=[{id:'p1',name:'Demo Local Body A',status:'Active',detail:'Illustrative coverage only'},{id:'p2',name:'Demo Local Body B',status:'Active',detail:'Illustrative coverage only'}];
 const wards:MasterRecord[]=[
  {id:'w1',name:'Ward 01',wardNo:'01',location:'Nadakkavu (sample)',panchayathId:'p1',status:'Active'},
  {id:'w2',name:'Ward 02',wardNo:'02',location:'West Hill (sample)',panchayathId:'p1',status:'Active'},
  {id:'w3',name:'Ward 01',wardNo:'01',location:'Chalappuram (sample)',panchayathId:'p2',status:'Active'},
  {id:'w4',name:'Ward 02',wardNo:'02',location:'Mavoor Road (sample)',panchayathId:'p2',status:'Active'}];
 const agents:MasterRecord[]=[{id:'a1',name:'Demo Agent A',status:'Active',detail:'Illustrative field agent'},{id:'a2',name:'Demo Agent B',status:'Active',detail:'Illustrative field agent'}];
 const routes:MasterRecord[]=[
  {id:'r1',name:'Route A · North',status:'Active',detail:'Sample route',panchayathIds:['p1'],wardIds:['w1','w2'],agentId:'a1'},
  {id:'r2',name:'Route B · South',status:'Active',detail:'Sample route',panchayathIds:['p2'],wardIds:['w3','w4'],agentId:'a2'},
  {id:'r3',name:'Route C · Cross-boundary',status:'Active',detail:'Sample route covering two local bodies',panchayathIds:['p1','p2'],wardIds:['w2','w3'],agentId:'a1'}];
 const pName=(id:string)=>panchayaths.find(p=>p.id===id)?.name||'';
 const w=(id:string)=>wards.find(x=>x.id===id)!;
 const r=(id:string)=>routes.find(x=>x.id===id)!;
 const cust=(n:number,name:string,wardId:string,routeId:string,frequency:string,lat:number,lng:number,type='Residential',status='Active'):Customer=>{const ward=w(wardId);return {id:`GD-${1000+n}`,name,mobile:`90000000${String(n).padStart(2,'0')}`,house:`Demo Household ${n}`,address:`Illustrative address, ${ward.location}, Kozhikode`,district:'Kozhikode',panchayathId:ward.panchayathId!,wardId,routeId,panchayath:pName(ward.panchayathId!),ward:`Ward ${ward.wardNo} · ${ward.location}`,route:r(routeId).name,type,frequency,status,registered:'2026-09-01',qr:`GD-QR-${1000+n}`,latitude:lat,longitude:lng,sampleLocation:true};};
 const customers=[
  cust(1,'Anjali Menon','w1','r1','Weekly',11.2690,75.7710),
  cust(2,'Rahul Nair','w2','r1','Monthly',11.2780,75.7690),
  cust(3,'Fathima P.','w1','r1','Weekly',11.2665,75.7745),
  cust(4,'Care Home (Demo)','w3','r2','Other',11.2420,75.7830,'Institutional'),
  cust(5,'Suresh Kumar','w4','r2','Monthly',11.2560,75.7960,'Residential','Inactive'),
  cust(6,'Meera Das','w2','r3','Weekly',11.2740,75.7720),
  cust(7,'Joseph Varghese','w3','r3','Other',11.2450,75.7790),
  cust(8,'Lakshmi Pillai','w4','r2','Weekly',11.2585,75.7920)];
 const collections:Collection[]=[];const payments:Payment[]=[];let seq=1;
 const col=(customerId:string,agentId:string,daysAgo:number,items:[string,string,number][],pickup:number|'full',method='Cash',later?:{amount:number;method:string;reference:string;daysAgo:number})=>{const c=customers.find(x=>x.id===customerId)!;const lines=items.map(([category,brand,weight])=>({category,brand,weight,rate:45}));const totals=calculateTotals(lines,9,9);const n=seq++;const id=`DEMO-COL-${n}`;const paidAtPickup=pickup==='full'?totals.net:pickup;let paid=paidAtPickup;if(later){paid=Math.round((paid+later.amount)*100)/100;payments.push({id:`DEMO-PAY-${n}`,customerId,collectionId:id,amount:later.amount,method:later.method,reference:later.reference,date:new Date(now-later.daysAgo*864e5).toISOString()});}
  collections.push({id,clientId:`seed-${n}`,customerId,customerName:c.name,agent:agents.find(a=>a.id===agentId)!.name,agentId,panchayathId:c.panchayathId,wardId:c.wardId,routeId:c.routeId,panchayath:c.panchayath,ward:c.ward,route:c.route,date:new Date(now-daysAgo*864e5).toISOString(),lines,...totals,paid,method:paidAtPickup>0?method:'Pending',verification:'Not required (deferred)',sync:'Demo record',invoice:`DEMO-INV-${1000+n}`});};
 col('GD-1002','a1',70,[['Adult Diapers','Others',4]],'full');
 col('GD-1002','a1',40,[['Adult Diapers','Others',3.2],['Urine Bags','Others',1.1]],150,'Cash',{amount:150,method:'Bank Transfer',reference:'DEMO-NEFT-0042',daysAgo:30});
 col('GD-1008','a2',20,[['Baby Diapers','Pampers',2.5]],'full','UPI');
 col('GD-1003','a1',9,[['Sanitary Pads','Others',1.8]],0);
 col('GD-1002','a1',12,[['Adult Diapers','Others',2.6]],0);
 col('GD-1004','a2',5,[['Adult Diapers','Others',8.5],['Dialysis Bags','Others',2]],500);
 col('GD-1001','a1',2,[['Baby Diapers','Huggies',3.5],['Baby Diapers','Pampers',1.2]],'full');
 col('GD-1007','a1',1,[['Dialysis Tubes','Others',1.4]],0);
 col('GD-1006','a1',0,[['Baby Diapers','MamyPoko',2.2],['Sanitary Pads','Others',0.6]],100);
 collections.sort((a,b)=>b.date.localeCompare(a.date));
 return {customers,collections,payments,panchayathUsers:[{id:'pu-1',name:'Demo Panchayath User',mobile:'9000000099',email:'',username:'demo.localbody.a',status:'Active',panchayathId:'p1',created:'2026-09-01'}],
  masters:{categories:categories.map((name,i)=>({id:`cat-${i}`,name,status:'Active'})),brands:['Pampers','Huggies','MamyPoko','LuvLap','Teddy','Others'].map((name,i)=>({id:`brand-${i}`,name,status:'Active'})),panchayaths,wards,routes,agents,rates:[{id:'rate1',name:'Demo residential rate',status:'Active',detail:'Illustrative taxable rate / kg',value:45}]},
  audit:[],settings:{cgst:9,sgst:9,rate:45,distance:100}};
}
const KEY='data-v2';
async function db(){return openDB('green-dreams-preview',1,{upgrade(db){db.createObjectStore('workspace');}});}
export async function loadStore():Promise<StoreData>{if(!isDemo)return djangoRequest('/api/workspace/');const d=await db();const saved=await d.get('workspace',KEY) as StoreData|undefined;if(saved)return saved;const seed=buildSeed();await d.put('workspace',seed,KEY);return structuredClone(seed);}
export async function saveStore(data:StoreData){if(!isDemo)throw new Error('Production writes must use a dedicated Django endpoint.');const d=await db();await d.put('workspace',data,KEY);}
export async function saveCustomer(customer:Customer){if(!isDemo)return djangoRequest<Customer>('/api/customers/',{method:'POST',body:JSON.stringify(customer)});const d=await loadStore();const idx=d.customers.findIndex(c=>c.id===customer.id);if(idx>=0)d.customers[idx]=customer;else d.customers.unshift(customer);d.audit.unshift({id:newId(),date:new Date().toISOString(),action:`Saved customer ${customer.id}`,actor:'Preview User'});await saveStore(d);return customer;}
/** Live mode: PATCH /api/customers/<id>/ so an edit updates the existing record instead of creating a duplicate. Demo mode reuses the local upsert. */
export async function updateCustomer(customer:Customer){if(!isDemo)return djangoRequest<Customer>(`/api/customers/${encodeURIComponent(customer.id)}/`,{method:'PATCH',body:JSON.stringify(customer)});return saveCustomer(customer);}
/** Live mode: Django issues the new opaque token via POST /api/customers/<id>/reissue-qr/; the browser never invents production tokens. Demo mode reuses the local upsert. */
export async function reissueQR(customer:Customer){if(!isDemo)return djangoRequest<Customer>(`/api/customers/${encodeURIComponent(customer.id)}/reissue-qr/`,{method:'POST'});return saveCustomer({...customer,qr:`GD-QR-${newId()}`});}
/** Idempotent on clientId: repeated taps or retries never create a second record. */
export async function saveCollection(record:Collection){if(!isDemo)return djangoRequest<Collection>('/api/collections/',{method:'POST',headers:{'Idempotency-Key':record.clientId},body:JSON.stringify(record)});const d=await loadStore();const existing=d.collections.find(c=>c.clientId===record.clientId);if(existing)return existing;d.collections.unshift(record);d.audit.unshift({id:newId(),date:new Date().toISOString(),action:`Saved local collection ${record.id}`,actor:record.agent});await saveStore(d);return record;}
export async function recordPayment(p:Payment):Promise<void>{if(!isDemo){await djangoRequest('/api/payments/',{method:'POST',headers:{'Idempotency-Key':p.id},body:JSON.stringify(p)});return;}const d=await loadStore();if(d.payments.some(x=>x.id===p.id))return;const c=d.collections.find(c=>c.id===p.collectionId);if(!c||p.amount<=0||p.amount>c.net-c.paid+0.001)throw new Error('Amount exceeds the outstanding balance.');c.paid=Math.round((c.paid+p.amount)*100)/100;d.payments.unshift(p);d.audit.unshift({id:newId(),date:p.date,action:`Recorded ${p.method} payment for ${c.invoice}`,actor:'Preview User'});await saveStore(d);}
/** Live mode: PATCH /api/settings/ (Super Admin only, enforced by Django). Demo mode: local workspace. */
export async function saveSettings(values:{cgst:number;sgst:number;rate:number;distance:number}):Promise<unknown>{if(!isDemo)return djangoRequest('/api/settings/',{method:'PATCH',body:JSON.stringify(values)});const d=await loadStore();d.settings=values;d.audit.unshift({id:newId(),date:new Date().toISOString(),action:'Updated demo financial settings',actor:'Preview User'});await saveStore(d);return undefined;}
export async function syncPending(){if(isDemo)throw new Error('Django is not connected. Your local records are retained and have not been uploaded.');return djangoRequest('/api/sync/',{method:'POST'});}
export const opaqueQR=(c:Customer)=>`gd:household:${c.qr}`;
