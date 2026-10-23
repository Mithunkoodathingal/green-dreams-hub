import {useCallback,useEffect,useRef,useState} from 'react';

/** Bring a just-opened form into view; it renders above long tables. */
function useRevealForm(open:unknown){const ref=useRef<HTMLFormElement>(null);useEffect(()=>{if(!open)return;const id=requestAnimationFrame(()=>{const el=ref.current;if(!el)return;el.querySelector<HTMLElement>('input,select')?.focus({preventScroll:true});const header=document.querySelector<HTMLElement>('.ops-header,header');const offset=(header?.getBoundingClientRect().height??0)+16;window.scrollTo({top:Math.max(0,el.getBoundingClientRect().top+window.scrollY-offset),behavior:'auto'});el.scrollIntoView({block:'nearest'});});return()=>cancelAnimationFrame(id);},[open]);return ref;}
import {Plus,RefreshCw,Pencil} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from './ui/button';
import {Title,Status,FieldError} from './ops-ui';
import {useOps} from './ops-context';
import {can} from '@/lib/access';
import {ApiError} from '@/lib/api';
import {listPanchayaths,listWards,createPanchayath,createWard,updatePanchayath,updateWard,type ServerPanchayath,type ServerWard} from '@/lib/geography';

/**
 * Live Panchayath/Ward modules, wired to the verified Django geography API.
 * Used only when Django is connected; demo mode keeps the IndexedDB modules.
 * Writes require a Django staff account (IsAdminUser) — a 403 is surfaced
 * honestly rather than implying the role may create records.
 */

function LoadState({loading,error,onRetry,children}:{loading:boolean;error:string;onRetry:()=>void;children:React.ReactNode}){
 if(loading)return <div className="empty-state">Loading from the company server…</div>;
 if(error)return <div className="empty-state"><p role="alert" className="error-text mb-4">{error}</p><Button variant="outline" onClick={onRetry}><RefreshCw/>Retry</Button></div>;
 return <>{children}</>;
}

export function LivePanchayaths(){
  const{session,refresh}=useOps();const manage=can(session.role,'manage-hierarchy');const edit=can(session.role,'edit-geography');
 const[rows,setRows]=useState<ServerPanchayath[]|null>(null);const[loading,setLoading]=useState(true);const[error,setError]=useState('');
  const[draft,setDraft]=useState<{id?:string;name:string;code:string;district:string;state:string}|null>(null);
 const[errors,setErrors]=useState<Record<string,string>>({});const[busy,setBusy]=useState(false);const formRef=useRevealForm(draft?(draft.id||'new'):null);
 const reload=useCallback(async()=>{setLoading(true);setError('');try{setRows(await listPanchayaths());}catch(e){setRows(null);setError(e instanceof Error?e.message:'Could not load Panchayaths.');}finally{setLoading(false);}},[]);
 useEffect(()=>{reload();},[reload]);
  async function save(e:React.FormEvent){e.preventDefault();if(!draft||busy||(draft.id?!edit:!manage))return;const errs:Record<string,string>={};
  if(draft.name.trim().length<2)errs['name']='Enter the Panchayath name.';
  if(!draft.code.trim())errs['code']='Enter a unique code.';
  if(draft.district.trim().length<2)errs['district']='Enter the district.';
  if(draft.state.trim().length<2)errs['state']='Enter the state.';
  setErrors(errs);if(Object.keys(errs).length)return;
  setBusy(true);
   try{const input={name:draft.name.trim(),code:draft.code.trim(),district:draft.district.trim(),state:draft.state.trim()};if(draft.id)await updatePanchayath(draft.id,input);else await createPanchayath(input);toast.success('Panchayath saved to the company server');setDraft(null);await Promise.all([reload(),refresh()]);}
   catch(err){if(err instanceof ApiError){setErrors(err.fieldErrors);toast.error(draft.id&&[404,405].includes(err.status)?'Panchayath editing requires the Django geography update.':err.message);}else{toast.error('Unable to save Panchayath.');}}
  finally{setBusy(false);}}
 return <>
  <Title title="Panchayaths" subtitle="Live records from the company server. Creating records requires an authorised staff account.">{manage&&<Button onClick={()=>{setErrors({});setDraft({name:'',code:'',district:'Kozhikode',state:'Kerala'});}}><Plus/>Add Panchayath</Button>}</Title>
   {draft&&<form ref={formRef} onSubmit={save} noValidate className="form-grid mb-8 border-b border-border pb-8">
    <h2 className="field-wide font-semibold">{draft.id?'Edit Panchayath':'Add Panchayath'}</h2>
   <label>Name *<input value={draft.name} maxLength={100} onChange={e=>setDraft({...draft,name:e.target.value})}/><FieldError msg={errors['name']}/></label>
   <label>Code *<input value={draft.code} maxLength={20} onChange={e=>setDraft({...draft,code:e.target.value})}/><FieldError msg={errors['code']}/></label>
   <label>District *<input value={draft.district} maxLength={100} onChange={e=>setDraft({...draft,district:e.target.value})}/><FieldError msg={errors['district']}/></label>
   <label>State *<input value={draft.state} maxLength={100} onChange={e=>setDraft({...draft,state:e.target.value})}/><FieldError msg={errors['state']}/></label>
    <div className="tool-row field-wide"><Button type="submit" disabled={busy}>{busy?'Saving…':'Save Panchayath'}</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  <LoadState loading={loading} error={error} onRetry={reload}>
    <div className="table-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>NAME</th><th>CODE</th><th>DISTRICT / STATE</th><th>WARDS</th><th>STATUS</th>{edit&&<th>ACTIONS</th>}</tr></thead><tbody>
     {(rows||[]).map(p=><tr key={p.id}><td className="font-semibold">{p.name}<div className="sub">{p.id}</div></td><td>{p.code}</td><td>{p.district}, {p.state}</td><td>{p.wards?.length??'—'}</td><td><Status>{p.is_active?'Active':'Inactive'}</Status></td>{edit&&<td><Button variant="ghost" size="icon" title="Edit Panchayath" aria-label={`Edit Panchayath ${p.name}`} disabled={busy} onClick={()=>{if(!edit)return;setErrors({});setDraft({id:p.id,name:p.name,code:p.code,district:p.district,state:p.state});}}><Pencil/></Button></td>}</tr>)}
   </tbody></table>{rows&&!rows.length&&<div className="empty-state">No Panchayaths on the server yet.</div>}</div></div>
  </LoadState>
 </>;
}

export function LiveWards(){
  const{session,refresh}=useOps();const manage=can(session.role,'manage-hierarchy');const edit=can(session.role,'edit-geography');
 const[panchayaths,setPanchayaths]=useState<ServerPanchayath[]>([]);
 const[wards,setWards]=useState<ServerWard[]|null>(null);const[loading,setLoading]=useState(true);const[error,setError]=useState('');
 const[filter,setFilter]=useState('');
  const[draft,setDraft]=useState<{id?:string;panchayath:string;number:string;location_name:string}|null>(null);
 const[errors,setErrors]=useState<Record<string,string>>({});const[busy,setBusy]=useState(false);const formRef=useRevealForm(draft?(draft.id||'new'):null);
 const reload=useCallback(async(panchayathId:string)=>{setLoading(true);setError('');try{setWards(await listWards(panchayathId||undefined));}catch(e){setWards(null);setError(e instanceof Error?e.message:'Could not load wards.');}finally{setLoading(false);}},[]);
 useEffect(()=>{listPanchayaths().then(setPanchayaths).catch(()=>{});},[]);
 useEffect(()=>{reload(filter);},[filter,reload]);
  async function save(e:React.FormEvent){e.preventDefault();if(!draft||busy||(draft.id?!edit:!manage))return;const errs:Record<string,string>={};
  if(!draft.panchayath)errs['panchayath']='Select the parent Panchayath.';
  const number=Number(draft.number);
  if(!Number.isInteger(number)||number<1)errs['number']='Enter a ward number of 1 or more.';
  if(draft.location_name.trim().length<2)errs['location_name']='Enter the ward location.';
  setErrors(errs);if(Object.keys(errs).length)return;
  setBusy(true);
   try{const input={panchayath:draft.panchayath,number,location_name:draft.location_name.trim()};if(draft.id)await updateWard(draft.id,input);else await createWard(input);toast.success('Ward saved to the company server');setDraft(null);await Promise.all([reload(filter),refresh()]);}
   catch(err){if(err instanceof ApiError){setErrors(err.fieldErrors);toast.error(draft.id&&[404,405].includes(err.status)?'Ward editing requires the Django geography update.':err.message);}else{toast.error('Unable to save ward.');}}
  finally{setBusy(false);}}
 const pName=(id:string)=>panchayaths.find(p=>p.id===id)?.name||id;
 return <>
  <Title title="Wards" subtitle="Live records from the company server. Ward numbers are unique within a Panchayath.">{manage&&<Button disabled={!panchayaths.length} onClick={()=>{setErrors({});setDraft({panchayath:'',number:'',location_name:''});}}><Plus/>Add ward</Button>}</Title>
  {manage&&!panchayaths.length&&!loading&&<p className="notice mb-5">No Panchayaths on the server yet. Create one first.</p>}
  {draft&&<form ref={formRef} onSubmit={save} noValidate className="form-grid mb-8 border-b border-border pb-8">
    <h2 className="field-wide font-semibold">{draft.id?'Edit ward':'Add ward'}</h2>
    <label>Parent Panchayath *<select value={draft.panchayath} onChange={e=>setDraft({...draft,panchayath:e.target.value})}><option value="">Select Panchayath</option>{panchayaths.filter(p=>p.is_active||p.id===draft.panchayath).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><FieldError msg={errors['panchayath']}/></label>
   <label>Ward number *<input value={draft.number} inputMode="numeric" maxLength={5} onChange={e=>setDraft({...draft,number:e.target.value})}/><FieldError msg={errors['number']}/></label>
   <label>Ward location *<input value={draft.location_name} maxLength={100} onChange={e=>setDraft({...draft,location_name:e.target.value})}/><FieldError msg={errors['location_name']}/></label>
    <div className="tool-row field-wide"><Button type="submit" disabled={busy}>{busy?'Saving…':'Save ward'}</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  <div className="table-panel"><div className="table-toolbar"><select aria-label="Filter by Panchayath" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All Panchayaths</option>{panchayaths.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
  <LoadState loading={loading} error={error} onRetry={()=>reload(filter)}>
    <div className="table-scroll"><table className="data-table"><thead><tr><th>WARD</th><th>LOCATION</th><th>PANCHAYATH</th><th>STATUS</th>{edit&&<th>ACTIONS</th>}</tr></thead><tbody>
     {(wards||[]).map(w=><tr key={w.id}><td className="font-semibold">Ward {w.number}</td><td>{w.location_name}</td><td>{pName(w.panchayath)}</td><td><Status>{w.is_active?'Active':'Inactive'}</Status></td>{edit&&<td><Button variant="ghost" size="icon" title="Edit ward" aria-label={`Edit ward ${w.number} ${w.location_name}`} disabled={busy} onClick={()=>{if(!edit)return;setErrors({});setDraft({id:w.id,panchayath:w.panchayath,number:String(w.number),location_name:w.location_name});}}><Pencil/></Button></td>}</tr>)}
   </tbody></table>{wards&&!wards.length&&<div className="empty-state">No wards found.</div>}</div>
  </LoadState></div>
 </>;
}
