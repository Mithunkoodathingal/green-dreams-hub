import {useState} from 'react';
import {newId} from '@/lib/uuid';
import {Plus,Pencil,Trash2,Power} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from './ui/button';
import {useOps} from './ops-context';
import {Title,Status,FieldError} from './ops-ui';
import {MapPanel} from './map-panel';
import {can} from '@/lib/access';
import {isDemo,ApiError} from '@/lib/api';
import {createPanchayathUser,updatePanchayathUser,setPanchayathUserStatus} from '@/lib/panchayath-users';
import {createRoute,updateRoute,deactivateRoute,type RouteInput} from '@/lib/routes';
import {saveStore,type MasterRecord,type PanchayathUser,type StoreData} from '@/lib/demo-store';
import {validateRoute,validateWard,wardLabel,panchayathName,agentName,collectionState,stateLabel} from '@/lib/hierarchy';

async function commit(raw:StoreData,mutate:(d:StoreData)=>void,action:string,actor:string){const next=structuredClone(raw);mutate(next);next.audit.unshift({id:newId(),date:new Date().toISOString(),action,actor});await saveStore(next);}

/* ---------- Routes ---------- */
type RouteDraft={id:string;name:string;detail:string;status:string;panchayathIds:string[];wardIds:string[];agentId:string;isNew:boolean};
export function RoutesModule(){
 const{data,raw,session,refresh}=useOps();const manage=can(session.role,'manage-routes');
 const[draft,setDraft]=useState<RouteDraft|null>(null);const[errors,setErrors]=useState<Record<string,string>>({});const[wardQ,setWardQ]=useState('');const[filter,setFilter]=useState('All');
 const[saving,setSaving]=useState(false);
 if(!data||!raw)return null;
 const routes=data.masters.routes;
 const visible=data.customers.filter(c=>c.status==='Active'&&(filter==='All'||c.routeId===filter));
 const withState=visible.map(c=>({c,s:collectionState(c,raw.collections)}));
 const points=withState.filter(x=>x.c.latitude!==undefined&&x.c.longitude!==undefined).map(({c,s})=>({id:c.id,name:c.name,lat:c.latitude!,lng:c.longitude!,state:s.state,stateText:stateLabel[s.state],route:c.route}));
 const missing=withState.filter(x=>x.c.latitude===undefined).map(({c,s})=>({id:c.id,name:c.name,stateText:stateLabel[s.state]}));
 const progress=(id:string)=>{const cs=data.customers.filter(c=>c.status==='Active'&&c.routeId===id);const done=cs.filter(c=>collectionState(c,raw.collections).state==='completed').length;const cycle=cs.filter(c=>collectionState(c,raw.collections).state!=='fixed').length;return `${done} of ${cycle} collected · ${cs.length} customers`;};
 function open(r?:MasterRecord){if(!manage)return;setErrors({});setWardQ('');setDraft(r?{id:r.id,name:r.name,detail:r.detail||'',status:r.status,panchayathIds:r.panchayathIds||[],wardIds:r.wardIds||[],agentId:r.agentId||'',isNew:false}:{id:`route-${newId().slice(0,8)}`,name:'',detail:'',status:'Active',panchayathIds:[],wardIds:[],agentId:'',isNew:true});}
 function togglePanchayath(pid:string){if(!draft||!raw)return;const on=draft.panchayathIds.includes(pid);const panchayathIds=on?draft.panchayathIds.filter(x=>x!==pid):[...draft.panchayathIds,pid];const wardIds=draft.wardIds.filter(w=>panchayathIds.includes(raw.masters.wards.find(x=>x.id===w)?.panchayathId||''));setDraft({...draft,panchayathIds,wardIds});}
 async function save(e:React.FormEvent){e.preventDefault();if(!draft||!raw)return;const errs=validateRoute(raw,draft);
  const removed=draft.isNew?[]:(raw.masters.routes.find(r=>r.id===draft.id)?.wardIds||[]).filter(w=>!draft.wardIds.includes(w));
  const stranded=raw.customers.filter(c=>c.routeId===draft.id&&c.status==='Active'&&removed.includes(c.wardId));
  if(stranded.length)errs['wardIds']=`${stranded.length} active customer(s) on this route live in the wards you removed. Reassign them first.`;
  setErrors(errs);if(Object.keys(errs).length)return;
  if(!draft.isNew&&draft.agentId!==(raw.masters.routes.find(r=>r.id===draft.id)?.agentId||'')&&!window.confirm(`Change the agent assigned to ${draft.name}?`))return;
  if(saving||!manage)return;setSaving(true);
  try{if(isDemo){await commit(raw,d=>{const rec:MasterRecord={id:draft.id,name:draft.name.trim(),detail:draft.detail,status:draft.status,panchayathIds:draft.panchayathIds,wardIds:draft.wardIds,agentId:draft.agentId||undefined};const i=d.masters.routes.findIndex(r=>r.id===rec.id);if(i<0)d.masters.routes.push(rec);else d.masters.routes[i]=rec;d.customers.forEach(c=>{if(c.routeId===rec.id)c.route=rec.name;});},`${draft.isNew?'Created':'Updated'} route ${draft.name}`,session.name);}else{const input:RouteInput={name:draft.name,detail:draft.detail,status:draft.status==='Inactive'?'Inactive':'Active',panchayathIds:draft.panchayathIds,wardIds:draft.wardIds,agentId:draft.agentId};if(draft.isNew)await createRoute(input);else await updateRoute(draft.id,input);}setDraft(null);toast.success(isDemo?'Route saved in demo workspace':'Route saved');await refresh();}catch(err){if(err instanceof ApiError)setErrors(err.fieldErrors);toast.error(err instanceof Error?err.message:'Unable to save route.');}finally{setSaving(false);}}
 async function deactivate(r:MasterRecord){if(!raw||!manage||saving)return;const n=raw.customers.filter(c=>c.routeId===r.id&&c.status==='Active').length;if(n){toast.error(`${n} active customer(s) use ${r.name}. Reassign them before deactivating.`);return;}if(!window.confirm(`Deactivate ${r.name}? History is preserved.`))return;setSaving(true);try{if(isDemo)await commit(raw,d=>{const t=d.masters.routes.find(x=>x.id===r.id);if(t)t.status='Inactive';},`Deactivated route ${r.name}`,session.name);else await deactivateRoute(r.id);toast.success(isDemo?'Route deactivated in demo workspace':'Route deactivated');await refresh();}catch(err){toast.error(err instanceof Error?err.message:'Unable to deactivate route.');}finally{setSaving(false);}}
 const wardOptions=draft?raw.masters.wards.filter(w=>w.status==='Active'&&draft.panchayathIds.includes(w.panchayathId||'')&&wardLabel(raw,w).toLowerCase().includes(wardQ.toLowerCase())):[];
 return <>
  <Title title={manage?'Routes':'My routes'} subtitle={manage?'Create routes, set covered wards and assign collection agents.':'Your assigned routes and customer collection status. View only.'}>{manage&&<Button onClick={()=>open()}><Plus/>Add route</Button>}</Title>
  {!manage&&<p className="notice mb-5">Routes are assigned by your manager. You cannot create, edit or reassign routes.</p>}
  {draft&&<form onSubmit={save} className="form-grid mb-8 border-b border-border pb-8" noValidate>
   <label>Route name *<input value={draft.name} maxLength={100} onChange={e=>setDraft({...draft,name:e.target.value})}/><FieldError msg={errors['name']}/></label>
   <label>Assigned agent<select value={draft.agentId} onChange={e=>setDraft({...draft,agentId:e.target.value})}><option value="">Unassigned</option>{raw.masters.agents.filter(a=>a.status==='Active').map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><FieldError msg={errors['agentId']}/></label>
   <fieldset className="field-wide"><legend className="text-sm font-semibold mb-2">Panchayaths covered *</legend>{!raw.masters.panchayaths.some(p=>p.status==='Active')?<p className="notice">Please create a Panchayath first.</p>:<div className="check-list">{raw.masters.panchayaths.filter(p=>p.status==='Active').map(p=><label key={p.id} className="check"><input type="checkbox" checked={draft.panchayathIds.includes(p.id)} onChange={()=>togglePanchayath(p.id)}/>{p.name}</label>)}</div>}<FieldError msg={errors['panchayathIds']}/></fieldset>
   <fieldset className="field-wide"><legend className="text-sm font-semibold mb-2">Wards covered *</legend>{!draft.panchayathIds.length?<p className="text-xs text-muted-foreground">Select a Panchayath first to list its wards.</p>:!raw.masters.wards.some(w=>w.status==='Active'&&draft.panchayathIds.includes(w.panchayathId||''))?<p className="notice">Please create a ward first.</p>:<><input type="search" className="mb-3" placeholder="Search wards…" aria-label="Search wards" value={wardQ} onChange={e=>setWardQ(e.target.value)}/><div className="check-list">{wardOptions.map(w=><label key={w.id} className="check"><input type="checkbox" checked={draft.wardIds.includes(w.id)} onChange={()=>setDraft({...draft,wardIds:draft.wardIds.includes(w.id)?draft.wardIds.filter(x=>x!==w.id):[...draft.wardIds,w.id]})}/>{wardLabel(raw,w)}</label>)}{!wardOptions.length&&<span className="text-xs text-muted-foreground">No matching wards.</span>}</div></>}<FieldError msg={errors['wardIds']}/></fieldset>
   <label className="field-wide">Description<input value={draft.detail} maxLength={200} onChange={e=>setDraft({...draft,detail:e.target.value})}/><FieldError msg={errors['detail']}/></label>
   <div className="tool-row field-wide"><Button type="submit" disabled={saving}>{saving?'Saving…':'Save route'}</Button><Button type="button" variant="outline" disabled={saving} onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  <div className="table-panel mb-8"><div className="table-scroll"><table className="data-table"><thead><tr><th>ROUTE</th><th>WARDS</th><th>AGENT</th><th>PROGRESS</th><th>STATUS</th>{manage&&<th>ACTIONS</th>}</tr></thead><tbody>
   {routes.map(r=><tr key={r.id}><td className="font-semibold">{r.name}<div className="sub">{(r.panchayathIds||[]).map(p=>panchayathName(raw,p)).join(' + ')}</div></td><td>{(r.wardIds||[]).map(w=><div key={w} className="sub">{wardLabel(raw,raw.masters.wards.find(x=>x.id===w),false)}</div>)}</td><td>{agentName(raw,r.agentId)}</td><td>{progress(r.id)}</td><td><Status>{r.status}</Status></td>{manage&&<td><div className="tool-row"><Button variant="ghost" size="icon" title="Edit route" onClick={()=>open(r)}><Pencil/></Button><Button variant="ghost" size="icon" title="Deactivate route" disabled={r.status==='Inactive'} onClick={()=>deactivate(r)}><Trash2/></Button></div></td>}</tr>)}
  </tbody></table>{!routes.length&&<div className="empty-state">{manage?'No routes yet.':'No routes are assigned to you.'}</div>}</div></div>
  <div className="flex flex-wrap items-end justify-between gap-4 mb-4"><h2 className="font-semibold">Customer map</h2><label className="max-w-xs">Show route<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="All">All {manage?'':'my '}routes</option>{routes.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label></div>
  <MapPanel points={points} missing={missing} demo={isDemo}/>
 </>;
}

/* ---------- Wards ---------- */
export function WardsModule(){
 const{data,raw,session,refresh}=useOps();const manage=can(session.role,'manage-hierarchy');const edit=can(session.role,'edit-geography');
 const[draft,setDraft]=useState<{id:string;panchayathId:string;wardNo:string;location:string;status:string;isNew:boolean}|null>(null);const[errors,setErrors]=useState<Record<string,string>>({});const[q,setQ]=useState('');
 if(!data||!raw)return null;
 const active=raw.masters.panchayaths.filter(p=>p.status==='Active');
 const rows=data.masters.wards.filter(w=>wardLabel(raw,w).toLowerCase().includes(q.toLowerCase()));
 async function save(e:React.FormEvent){e.preventDefault();if(!draft||!raw||!manage||(!draft.isNew&&!edit))return;const errs=validateWard(raw,draft);const prev=raw.masters.wards.find(w=>w.id===draft.id);
  if(prev&&prev.panchayathId!==draft.panchayathId){const n=raw.customers.filter(c=>c.wardId===draft.id).length;const r=raw.masters.routes.filter(x=>(x.wardIds||[]).includes(draft.id)).length;if(n||r)errs['panchayathId']=`This ward is used by ${n} customer(s) and ${r} route(s). Reassign them before moving the ward to another Panchayath.`;}
  setErrors(errs);if(Object.keys(errs).length)return;
  await commit(raw,d=>{const rec:MasterRecord={id:draft.id,name:`Ward ${draft.wardNo.trim()}`,wardNo:draft.wardNo.trim(),location:draft.location.trim(),panchayathId:draft.panchayathId,status:draft.status};const i=d.masters.wards.findIndex(w=>w.id===rec.id);if(i<0)d.masters.wards.push(rec);else d.masters.wards[i]=rec;const label=`Ward ${rec.wardNo} · ${rec.location}`;d.customers.forEach(c=>{if(c.wardId===rec.id)c.ward=label;});},`${draft.isNew?'Created':'Updated'} ward ${draft.wardNo}`,session.name);await refresh();setDraft(null);toast.success('Ward saved in demo workspace');}
 async function deactivate(w:MasterRecord){if(!raw)return;const n=raw.customers.filter(c=>c.wardId===w.id&&c.status==='Active').length;if(n){toast.error(`${n} active customer(s) are in this ward. Reassign them first.`);return;}if(!window.confirm(`Deactivate ${wardLabel(raw,w)}? Routes will no longer offer it.`))return;await commit(raw,d=>{const t=d.masters.wards.find(x=>x.id===w.id);if(t)t.status='Inactive';d.masters.routes.forEach(r=>{r.wardIds=(r.wardIds||[]).filter(x=>x!==w.id);});},`Deactivated ward ${w.wardNo}`,session.name);await refresh();}
 return <>
  <Title title="Wards" subtitle="Each ward belongs to one Panchayath. Ward numbers are unique within a Panchayath.">{manage&&<Button disabled={!active.length} onClick={()=>{setErrors({});setDraft({id:`ward-${newId().slice(0,8)}`,panchayathId:'',wardNo:'',location:'',status:'Active',isNew:true});}}><Plus/>Add ward</Button>}</Title>
  {manage&&!active.length&&<p className="notice mb-5">Please create a Panchayath first.</p>}
  {draft&&<form onSubmit={save} noValidate className="form-grid mb-8 border-b border-border pb-8">
   <label>Parent Panchayath *<select value={draft.panchayathId} onChange={e=>setDraft({...draft,panchayathId:e.target.value})}><option value="">Select Panchayath</option>{active.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><FieldError msg={errors['panchayathId']}/></label>
   <label>Ward number / code *<input value={draft.wardNo} maxLength={10} onChange={e=>setDraft({...draft,wardNo:e.target.value})}/><FieldError msg={errors['wardNo']}/></label>
   <label>Ward location *<input value={draft.location} maxLength={100} onChange={e=>setDraft({...draft,location:e.target.value})}/><FieldError msg={errors['location']}/></label>
   <label>Status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}><option>Active</option><option>Inactive</option></select></label>
   <div className="tool-row field-wide"><Button type="submit">Save ward</Button><Button type="button" variant="outline" onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  <div className="table-panel"><div className="table-toolbar"><input aria-label="Search wards" placeholder="Search wards…" value={q} onChange={e=>setQ(e.target.value)}/></div><div className="table-scroll"><table className="data-table"><thead><tr><th>WARD</th><th>LOCATION</th><th>PANCHAYATH</th><th>ROUTES</th><th>CUSTOMERS</th><th>STATUS</th>{manage&&<th>ACTIONS</th>}</tr></thead><tbody>
   {rows.map(w=><tr key={w.id}><td className="font-semibold">Ward {w.wardNo}</td><td>{w.location}</td><td>{panchayathName(raw,w.panchayathId)}</td><td>{raw.masters.routes.filter(r=>(r.wardIds||[]).includes(w.id)).map(r=>r.name).join(', ')||'—'}</td><td>{raw.customers.filter(c=>c.wardId===w.id).length}</td><td><Status>{w.status}</Status></td>{manage&&<td><div className="tool-row">{edit&&<Button variant="ghost" size="icon" title="Edit ward" onClick={()=>{if(!edit)return;setErrors({});setDraft({id:w.id,panchayathId:w.panchayathId||'',wardNo:w.wardNo||'',location:w.location||'',status:w.status,isNew:false});}}><Pencil/></Button>}<Button variant="ghost" size="icon" title="Deactivate ward" disabled={w.status==='Inactive'} onClick={()=>deactivate(w)}><Trash2/></Button></div></td>}</tr>)}
  </tbody></table>{!rows.length&&<div className="empty-state">No wards yet.</div>}</div></div>
 </>;
}

/* ---------- Panchayath users ---------- */
const userRe={mobile:/^[6-9]\d{9}$/,username:/^[a-z0-9._-]{3,40}$/,email:/^[^\s@]+@[^\s@]+\.[^\s@]+$/};
export function PanchayathUsers(){
 const{raw,session,refresh}=useOps();const manage=can(session.role,'manage-panchayath-users');
 const[draft,setDraft]=useState<PanchayathUser&{isNew:boolean}|null>(null);const[errors,setErrors]=useState<Record<string,string>>({});const[password,setPassword]=useState('');const[busy,setBusy]=useState(false);
 if(!raw||!can(session.role,'view-panchayath-users'))return null;
 const active=raw.masters.panchayaths.filter(p=>p.status==='Active');
 async function save(e:React.FormEvent){e.preventDefault();if(!draft||!raw)return;const errs:Record<string,string>={};const u={...draft,name:draft.name.trim(),username:draft.username.trim().toLowerCase(),email:(draft.email||'').trim().toLowerCase()};
  if(u.name.length<2)errs['name']='Enter the full name.';
  if(!userRe.mobile.test(u.mobile))errs['mobile']='Enter a valid 10-digit mobile number.';
  else if(raw.panchayathUsers.some(x=>x.id!==u.id&&x.mobile===u.mobile))errs['mobile']='Another account uses this mobile number.';
  if(!isDemo&&!u.email)errs['email']='Email is required — staff sign in with their email.';
  else if(u.email&&!userRe.email.test(u.email))errs['email']='Enter a valid email or leave blank.';
  else if(u.email&&raw.panchayathUsers.some(x=>x.id!==u.id&&x.email?.toLowerCase()===u.email.toLowerCase()))errs['email']='Another account uses this email.';
  if(!userRe.username.test(u.username))errs['username']='3–40 lowercase letters, digits, dot, dash or underscore.';
  else if(raw.panchayathUsers.some(x=>x.id!==u.id&&x.username===u.username))errs['username']='This login ID is taken.';
  if(!active.some(p=>p.id===u.panchayathId))errs['panchayathId']='Assign an active Panchayath.';
  if(!isDemo&&u.isNew&&!password.trim())errs['password']='Set an initial password.';
  setErrors(errs);if(Object.keys(errs).length)return;
  const prev=raw.panchayathUsers.find(x=>x.id===u.id);if(prev&&prev.panchayathId!==u.panchayathId&&!window.confirm(`Move ${u.name} to ${panchayathName(raw,u.panchayathId)}? They will lose access to ${panchayathName(raw,prev.panchayathId)}.`))return;
  if(!isDemo){if(busy)return;setBusy(true);try{const input={name:u.name,mobile:u.mobile,email:u.email,username:u.username,panchayathId:u.panchayathId,status:u.status as 'Active'|'Inactive',password};if(u.isNew)await createPanchayathUser(input);else await updatePanchayathUser(u.id,input);await refresh();setDraft(null);setPassword('');toast.success(u.isNew?`Account created. ${u.name} can sign in with ${u.email}.`:password?'Account updated and password reset.':'Account updated');}catch(err){if(err instanceof ApiError){setErrors(err.fieldErrors);toast.error(err.message);}else toast.error(err instanceof Error?err.message:'Unable to save account.');}finally{setBusy(false);}return;}
  const {isNew,...rec}=u;
  await commit(raw,d=>{const i=d.panchayathUsers.findIndex(x=>x.id===rec.id);if(i<0)d.panchayathUsers.push(rec);else d.panchayathUsers[i]=rec;},`${isNew?'Created':'Updated'} Panchayath User ${rec.username}`,session.name);await refresh();setDraft(null);toast.success(isNew?'Account profile saved. Credentials will be issued by the company sign-in service once connected.':'Account updated');}
 async function toggle(u:PanchayathUser){if(!raw)return;const to=u.status==='Active'?'Inactive':'Active';if(!window.confirm(`${to==='Active'?'Activate':'Deactivate'} ${u.name}?`))return;if(!isDemo){try{await setPanchayathUserStatus(u.id,to);await refresh();}catch(err){toast.error(err instanceof Error?err.message:'Unable to update account.');}return;}await commit(raw,d=>{const t=d.panchayathUsers.find(x=>x.id===u.id);if(t)t.status=to;},`${to==='Active'?'Activated':'Deactivated'} Panchayath User ${u.username}`,session.name);await refresh();}
 return <section className="mt-10">
  <div className="flex flex-wrap justify-between items-center gap-4 mb-4"><div><h2 className="font-semibold text-lg">Manage Panchayath Users</h2><p className="text-xs text-muted-foreground mt-1">Each account sees only its assigned Panchayath. {manage?'':'Only Super Admins can create or change accounts.'}</p></div>{manage&&<Button disabled={!active.length} onClick={()=>{setErrors({});setPassword('');setDraft({id:`pu-${newId().slice(0,8)}`,name:'',mobile:'',email:'',username:'',status:'Active',panchayathId:'',created:new Date().toISOString().slice(0,10),isNew:true});}}><Plus/>Add Panchayath User</Button>}</div>
  {manage&&!active.length&&<p className="notice mb-4">Please create a Panchayath first.</p>}
  {draft&&<form onSubmit={save} noValidate className="form-grid mb-8 border-b border-border pb-8">
   <label>Full name *<input value={draft.name} maxLength={100} onChange={e=>setDraft({...draft,name:e.target.value})}/><FieldError msg={errors['name']}/></label>
   <label>Mobile *<input value={draft.mobile} maxLength={10} inputMode="numeric" onChange={e=>setDraft({...draft,mobile:e.target.value})}/><FieldError msg={errors['mobile']}/></label>
   <label>{isDemo?'Email':'Email (used to sign in) *'}<input type="email" value={draft.email||''} maxLength={255} onChange={e=>setDraft({...draft,email:e.target.value})}/><FieldError msg={errors['email']}/></label>
   <label>{isDemo?'Login ID *':'Username *'}<input value={draft.username} maxLength={40} onChange={e=>setDraft({...draft,username:e.target.value})}/><FieldError msg={errors['username']}/></label>
   <label>Assigned Panchayath *<select value={draft.panchayathId} onChange={e=>setDraft({...draft,panchayathId:e.target.value})}><option value="">Select Panchayath</option>{active.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><FieldError msg={errors['panchayathId']}/></label>
   <label>Status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}><option>Active</option><option>Inactive</option></select></label>
   {isDemo?<p className="notice field-wide">Demo mode: no password is set or stored. Credentials are issued by the company server when connected.</p>:<label>{draft.isNew?'Initial password *':'New password'}<input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={draft.isNew?'':'Leave blank to keep the current password'}/><FieldError msg={errors['password']}/></label>}
   <div className="tool-row field-wide"><Button type="submit" disabled={busy}>{busy?'Saving…':'Save account'}</Button><Button type="button" variant="outline" onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  <div className="table-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>NAME</th><th>LOGIN ID</th><th>MOBILE / EMAIL</th><th>PANCHAYATH</th><th>STATUS</th>{manage&&<th>ACTIONS</th>}</tr></thead><tbody>
   {raw.panchayathUsers.map(u=><tr key={u.id}><td className="font-semibold">{u.name}{u.id==='pu-1'&&<div className="sub">Demo account</div>}</td><td>{u.username}</td><td>{u.mobile}<div className="sub">{u.email||'—'}</div></td><td>{panchayathName(raw,u.panchayathId)}</td><td><Status>{u.status}</Status></td>{manage&&<td><div className="tool-row"><Button variant="ghost" size="icon" title="Edit account" onClick={()=>{setErrors({});setPassword('');setDraft({...u,isNew:false});}}><Pencil/></Button><Button variant="ghost" size="icon" title={u.status==='Active'?'Deactivate':'Activate'} onClick={()=>toggle(u)}><Power/></Button></div></td>}</tr>)}
  </tbody></table>{!raw.panchayathUsers.length&&<div className="empty-state">No Panchayath Users yet.</div>}</div></div>
 </section>;
}
