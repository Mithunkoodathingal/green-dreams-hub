import type {StoreData,Customer} from './demo-store';
import type {StaffSession} from './api';

/** Frontend mirror of role rules. Django must enforce the same rules server-side; this is not a security boundary. */
export type Action='view-financial-kpis'|'export-customers'|'export-collections-all'|'export-collections-today'|'manage-routes'|'manage-hierarchy'|'edit-geography'|'manage-panchayath-users'|'view-panchayath-users'|'view-customer-finance';
const rules:Record<Action,string[]>={
 'view-financial-kpis':['Super Admin','Manager'],
 'export-customers':['Super Admin','Manager'],
 'export-collections-all':['Super Admin','Manager'],
 'export-collections-today':['Collection Agent'],
 'manage-routes':['Super Admin','Manager'],
 'manage-hierarchy':['Super Admin','Manager'],
 'edit-geography':['Super Admin','Manager'],
 'manage-panchayath-users':['Super Admin'],
 'view-panchayath-users':['Super Admin','Manager'],
 'view-customer-finance':['Super Admin','Manager','Panchayath User'],
};
export const can=(role:string,action:Action)=>rules[action].includes(role);

/** Configured application timezone for day boundaries (exports, reports, collection cycles). */
export const APP_TZ='Asia/Kolkata';
const dayFmt=new Intl.DateTimeFormat('en-CA',{timeZone:APP_TZ,year:'numeric',month:'2-digit',day:'2-digit'});
export const localDay=(d:string|Date|number)=>dayFmt.format(new Date(d));

/** Returns only the records the session may see. Agents: assigned routes and their own collections. Panchayath Users: their assigned Panchayath only. */
export function scopeData(data:StoreData,session:StaffSession):{data:StoreData;blocked?:string}{
 if(session.role==='Collection Agent'){
  const routes=data.masters.routes.filter(r=>r.agentId&&r.agentId===session.agentId);
  const routeIds=new Set(routes.map(r=>r.id));
  const wardIds=new Set(routes.flatMap(r=>r.wardIds||[]));
  const customers=data.customers.filter(c=>routeIds.has(c.routeId));
  const collections=data.collections.filter(c=>c.agentId===session.agentId);
  const colIds=new Set(collections.map(c=>c.id));
  const wards=data.masters.wards.filter(w=>wardIds.has(w.id));
  const pIds=new Set(wards.map(w=>w.panchayathId));
  return {data:{...data,customers,collections,payments:data.payments.filter(p=>colIds.has(p.collectionId)),panchayathUsers:[],audit:[],masters:{...data.masters,routes,wards,panchayaths:data.masters.panchayaths.filter(p=>pIds.has(p.id)),agents:data.masters.agents.filter(a=>a.id===session.agentId)}},...(routes.length?{}:{blocked:'No routes are assigned to you yet. Ask a manager to assign a route.'})};
 }
 if(session.role==='Panchayath User'){
  const pid=session.panchayathId;
  const empty:StoreData={...data,customers:[],collections:[],payments:[],panchayathUsers:[],audit:[],masters:{...data.masters,panchayaths:[],wards:[],routes:[],agents:[]}};
  if(!pid||!data.masters.panchayaths.some(p=>p.id===pid))return {data:empty,blocked:'No Panchayath is assigned to your account. An administrator must assign one before you can view records.'};
  const customers=data.customers.filter(c=>c.panchayathId===pid);
  const custIds=new Set(customers.map(c=>c.id));
  const collections=data.collections.filter(c=>(c.panchayathId??data.customers.find(x=>x.id===c.customerId)?.panchayathId)===pid);
  const colIds=new Set(collections.map(c=>c.id));
  const wards=data.masters.wards.filter(w=>w.panchayathId===pid);
  const wardIds=new Set(wards.map(w=>w.id));
  const routes=data.masters.routes.filter(r=>(r.wardIds||[]).some(id=>wardIds.has(id))).map(r=>({...r,wardIds:(r.wardIds||[]).filter(id=>wardIds.has(id)),panchayathIds:[pid]}));
  const agentIds=new Set(routes.map(r=>r.agentId));
  return {data:{...data,customers,collections,payments:data.payments.filter(p=>colIds.has(p.collectionId)&&custIds.has(p.customerId)),panchayathUsers:[],audit:[],masters:{...data.masters,panchayaths:data.masters.panchayaths.filter(p=>p.id===pid),wards,routes,agents:data.masters.agents.filter(a=>agentIds.has(a.id))}}};
 }
 return {data};
}

/** Fields a collection agent may see about a household (data minimisation). */
export function agentCustomerView(c:Customer){return {id:c.id,name:c.name,mobile:c.mobile,house:c.house,address:c.address,panchayath:c.panchayath,ward:c.ward,route:c.route,frequency:c.frequency,latitude:c.latitude,longitude:c.longitude};}

/** Resolves a scanned QR payload against the authorised customer list. The QR holds only an opaque token. Production should replace this with a Django lookup. */
export function lookupCustomerByQR(raw:string,customers:Customer[]):{customer:Customer}|{error:string}{
 const m=/^gd:household:(GD-QR-[A-Za-z0-9-]{3,80})$/.exec(raw.trim());
 if(!m)return {error:'This is not a Green Dreams household QR card.'};
 const c=customers.find(x=>x.qr===m[1]);
 if(!c)return {error:'No customer found for this QR card on your assigned routes. It may have been reissued.'};
 if(c.status!=='Active')return {error:`${c.id} is inactive. Collections cannot be recorded.`};
 return {customer:c};
}
