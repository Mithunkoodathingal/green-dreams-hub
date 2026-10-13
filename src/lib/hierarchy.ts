import type {StoreData,MasterRecord,Customer,Collection} from './demo-store';
import {localDay} from './access';

export const activeWards=(d:StoreData,pid:string)=>d.masters.wards.filter(w=>w.status==='Active'&&w.panchayathId===pid);
export const routesForWard=(d:StoreData,wid:string)=>d.masters.routes.filter(r=>r.status==='Active'&&(r.wardIds||[]).includes(wid));
export const panchayathName=(d:StoreData,id?:string)=>d.masters.panchayaths.find(p=>p.id===id)?.name||'—';
export const wardLabel=(d:StoreData,w?:MasterRecord,withP=true)=>w?`Ward ${w.wardNo||w.name} · ${w.location||''}${withP?` — ${panchayathName(d,w.panchayathId)}`:''}`:'—';
export const agentName=(d:StoreData,id?:string)=>d.masters.agents.find(a=>a.id===id)?.name||'Unassigned';

type Errors=Record<string,string>;
export function validateWard(d:StoreData,w:{id:string;panchayathId:string;wardNo:string;location:string}):Errors{
 const e:Errors={};
 if(!d.masters.panchayaths.some(p=>p.id===w.panchayathId&&p.status==='Active'))e['panchayathId']='Select a valid parent Panchayath.';
 if(!/^[A-Za-z0-9-]{1,10}$/.test(w.wardNo.trim()))e['wardNo']='Enter a ward number or code (1–10 letters/digits).';
 else if(d.masters.wards.some(x=>x.id!==w.id&&x.panchayathId===w.panchayathId&&(x.wardNo||'').toLowerCase()===w.wardNo.trim().toLowerCase()))e['wardNo']='This ward number already exists in this Panchayath.';
 if(w.location.trim().length<2)e['location']='Enter the ward location.';
 return e;
}
export function validateRoute(d:StoreData,r:{id:string;name:string;panchayathIds:string[];wardIds:string[];agentId:string}):Errors{
 const e:Errors={};
 if(r.name.trim().length<2)e['name']='Enter a route name.';
 else if(d.masters.routes.some(x=>x.id!==r.id&&x.name.trim().toLowerCase()===r.name.trim().toLowerCase()))e['name']='A route with this name already exists.';
 if(!r.panchayathIds.length)e['panchayathIds']='Select at least one Panchayath.';
 if(!r.wardIds.length)e['wardIds']='Select at least one ward.';
 const bad=r.wardIds.filter(id=>{const w=d.masters.wards.find(x=>x.id===id);return !w||w.status!=='Active'||!r.panchayathIds.includes(w.panchayathId||'');});
 if(bad.length)e['wardIds']='Every selected ward must be active and belong to one of the selected Panchayaths.';
 const covered=new Set(r.wardIds.map(id=>d.masters.wards.find(x=>x.id===id)?.panchayathId));
 if(!e['wardIds']&&r.panchayathIds.some(p=>!covered.has(p)))e['wardIds']='Select at least one ward from each selected Panchayath.';
 if(r.agentId&&!d.masters.agents.some(a=>a.id===r.agentId&&a.status==='Active'))e['agentId']='Choose an active agent.';
 return e;
}
export function validatePlacement(d:StoreData,p:{panchayathId:string;wardId:string;routeId:string},lockedPanchayath?:string):Errors{
 const e:Errors={};
 if(lockedPanchayath&&p.panchayathId!==lockedPanchayath)e['panchayathId']='You can only register customers in your assigned Panchayath.';
 if(!d.masters.panchayaths.some(x=>x.id===p.panchayathId&&x.status==='Active'))e['panchayathId']='Select a Panchayath.';
 const w=d.masters.wards.find(x=>x.id===p.wardId);
 if(!w)e['wardId']=p.panchayathId?'Select a ward.':'Select a Panchayath first.';
 else if(w.panchayathId!==p.panchayathId)e['wardId']='This ward does not belong to the selected Panchayath.';
 const r=d.masters.routes.find(x=>x.id===p.routeId);
 if(!r)e['routeId']=p.wardId?'Select a route.':'Select a ward first.';
 else if(!(r.wardIds||[]).includes(p.wardId))e['routeId']='This route does not cover the selected ward.';
 return e;
}

/** Collection cycle state for map markers. 'fixed' = frequency Other (never changes). Replaceable by a Django-provided status. */
export type CycleState='pending'|'completed'|'fixed';
export function collectionState(c:Customer,cols:Collection[],now=new Date()):{state:CycleState;last?:string;nextDue?:string}{
 const last=cols.filter(x=>x.customerId===c.id).map(x=>x.date).sort().at(-1);
 if(c.frequency!=='Weekly'&&c.frequency!=='Monthly')return last?{state:'fixed',last}:{state:'fixed'};
 if(!last)return {state:'pending'};
 const due=new Date(last);
 if(c.frequency==='Weekly')due.setDate(due.getDate()+7);else due.setMonth(due.getMonth()+1);
 const nextDue=localDay(due);
 return {state:localDay(now)<nextDue?'completed':'pending',last,nextDue};
}
export const stateLabel:Record<CycleState,string>={pending:'Collection pending',completed:'Collected this cycle',fixed:'Other frequency'};
