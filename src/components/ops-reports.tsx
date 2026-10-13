import {useMemo,useState} from 'react';
import {Download,RotateCcw} from 'lucide-react';
import {Button} from './ui/button';
import {useOps} from './ops-context';
import {Title,Kpis,exportCSV} from './ops-ui';
import {money} from '@/lib/finance';
import {localDay,APP_TZ} from '@/lib/access';
import {panchayathName,wardLabel,agentName} from '@/lib/hierarchy';
import type {StoreData,Collection,CollectionLine} from '@/lib/demo-store';

export interface ReportFilters {from:string;to:string;panchayath:string;ward:string;route:string;agent:string;brand:string;category:string}
export const emptyFilters:ReportFilters={from:'',to:'',panchayath:'All',ward:'All',route:'All',agent:'All',brand:'All',category:'All'};
const r2=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
export interface ReportRow {c:Collection;lines:CollectionLine[];weight:number;gross:number;net:number;panchayathId:string;wardId:string;routeId:string;agentId:string}

/** Single filtering function shared by KPIs, breakdowns, trend and export. Brand/category filters keep only matching line items; net is apportioned by the collection's own tax ratio. */
export function filterReport(d:StoreData,f:ReportFilters):ReportRow[]{
 const out:ReportRow[]=[];
 for(const c of d.collections){
  const cust=d.customers.find(x=>x.id===c.customerId);
  const pid=c.panchayathId??cust?.panchayathId??'',wid=c.wardId??cust?.wardId??'',rid=c.routeId??cust?.routeId??'',aid=c.agentId??'';
  const day=localDay(c.date);
  if(f.from&&day<f.from)continue;if(f.to&&day>f.to)continue;
  if(f.panchayath!=='All'&&pid!==f.panchayath)continue;if(f.ward!=='All'&&wid!==f.ward)continue;if(f.route!=='All'&&rid!==f.route)continue;if(f.agent!=='All'&&aid!==f.agent)continue;
  const lines=c.lines.filter(l=>(f.brand==='All'||l.brand===f.brand)&&(f.category==='All'||l.category===f.category));
  if(!lines.length)continue;
  const gross=r2(lines.reduce((s,l)=>s+r2(l.weight*l.rate),0));
  out.push({c,lines,weight:lines.reduce((s,l)=>s+l.weight,0),gross,net:c.gross>0?r2(gross*c.net/c.gross):0,panchayathId:pid,wardId:wid,routeId:rid,agentId:aid});
 }
 return out;
}
function group(rows:ReportRow[],key:(r:ReportRow)=>string[]){const m=new Map<string,{weight:number;gross:number;cols:Set<string>}>();for(const r of rows){for(const k of key(r)){const g=m.get(k)||{weight:0,gross:0,cols:new Set<string>()};m.set(k,g);}}
 for(const r of rows){const keys=key(r);for(const k of keys){const g=m.get(k)!;g.cols.add(r.c.id);}}
 return m;}
function lineGroup(rows:ReportRow[],pick:(l:CollectionLine)=>string){const m=new Map<string,{weight:number;gross:number;cols:Set<string>}>();for(const r of rows)for(const l of r.lines){const k=pick(l);const g=m.get(k)||{weight:0,gross:0,cols:new Set<string>()};g.weight+=l.weight;g.gross=r2(g.gross+r2(l.weight*l.rate));g.cols.add(r.c.id);m.set(k,g);}return m;}
function rowGroup(rows:ReportRow[],pick:(r:ReportRow)=>string){const m=group(rows,r=>[pick(r)]);for(const r of rows){const g=m.get(pick(r))!;g.weight+=r.weight;g.gross=r2(g.gross+r.gross);}return m;}

function Breakdown({title,map,label}:{title:string;map:Map<string,{weight:number;gross:number;cols:Set<string>}>;label:(k:string)=>string}){const rows=[...map.entries()].sort((a,b)=>b[1].weight-a[1].weight);return <div className="table-panel"><div className="px-5 pt-4 pb-2 font-semibold text-sm">{title}</div><div className="table-scroll"><table className="data-table"><thead><tr><th>NAME</th><th>WASTE</th><th>TAXABLE</th><th>COLLECTIONS</th></tr></thead><tbody>{rows.map(([k,v])=><tr key={k}><td>{label(k)}</td><td>{v.weight.toFixed(2)} kg</td><td>{money(v.gross)}</td><td>{v.cols.size}</td></tr>)}</tbody></table>{!rows.length&&<div className="empty-state py-8">No data</div>}</div></div>}

export function Reports(){
 const{data,session}=useOps();const[f,setF]=useState<ReportFilters>(emptyFilters);
 const rows=useMemo(()=>data?filterReport(data,f):[],[data,f]);
 if(!data)return null;
 const dateError=f.from&&f.to&&f.to<f.from?'End date cannot be earlier than start date.':'';
 const shown=dateError?[]:rows;
 const lineFilter=f.brand!=='All'||f.category!=='All';
 const set=(k:keyof ReportFilters,v:string)=>setF(cur=>{const n={...cur,[k]:v};if(k==='panchayath'){n.ward='All';n.route='All';}if(k==='ward')n.route='All';return n;});
 const wards=data.masters.wards.filter(w=>f.panchayath==='All'||w.panchayathId===f.panchayath);
 const routes=data.masters.routes.filter(r=>(f.ward==='All'||(r.wardIds||[]).includes(f.ward))&&(f.panchayath==='All'||(r.wardIds||[]).some(w=>data.masters.wards.find(x=>x.id===w)?.panchayathId===f.panchayath)));
 const agents=data.masters.agents.filter(a=>f.route==='All'||data.masters.routes.find(r=>r.id===f.route)?.agentId===a.id||shown.some(x=>x.agentId===a.id));
 const totals={weight:shown.reduce((s,r)=>s+r.weight,0),gross:r2(shown.reduce((s,r)=>s+r.gross,0)),net:r2(shown.reduce((s,r)=>s+r.net,0)),paid:r2(shown.reduce((s,r)=>s+r.c.paid,0)),out:r2(shown.reduce((s,r)=>s+r.c.net-r.c.paid,0)),cols:shown.length,customers:new Set(shown.map(r=>r.c.customerId)).size};
 const trend=[...rowGroup(shown,r=>localDay(r.c.date)).entries()].sort((a,b)=>a[0].localeCompare(b[0]));
 const maxW=Math.max(1,...trend.map(([,v])=>v.weight));
 const wName=(id:string)=>wardLabel(data,data.masters.wards.find(w=>w.id===id));
 const rName=(id:string)=>data.masters.routes.find(r=>r.id===id)?.name||'Unassigned';
 const d=data;const criteria=():(string|number)[][]=>[['Green Dreams collection report (demo data)'],['Generated',new Date().toLocaleString('en-IN',{timeZone:APP_TZ})],['Date range',`${f.from||'Any'} to ${f.to||'Any'}`],['Panchayath',f.panchayath==='All'?'All permitted':panchayathName(d,f.panchayath)],['Ward',f.ward==='All'?'All':wName(f.ward)],['Route',f.route==='All'?'All':rName(f.route)],['Agent',f.agent==='All'?'All':agentName(d,f.agent)],['Brand',f.brand],['Category',f.category],['Role scope',session.role]];
 function download(){if(dateError)return;exportCSV('collection-report',['Collection','Invoice','Customer ID','Customer','Date','Panchayath','Ward','Route','Agent','Matching waste (kg)','Matching taxable','Matching net','Collection paid','Collection outstanding'],[...shown.map(r=>[r.c.id,r.c.invoice,r.c.customerId,r.c.customerName,localDay(r.c.date),panchayathName(d,r.panchayathId),wName(r.wardId),rName(r.routeId),agentName(d,r.agentId),r.weight.toFixed(2),r.gross,r.net,r.c.paid,r2(r.c.net-r.c.paid)]),['TOTAL','','','','','','','','',totals.weight.toFixed(2),totals.gross,totals.net,totals.paid,totals.out]],criteria());}
 const sel=(label:string,k:keyof ReportFilters,opts:{id:string;name:string}[])=><label>{label}<select value={f[k]} onChange={e=>set(k,e.target.value)}><option value="All">All</option>{opts.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
 return <>
  <Title title="Reports" subtitle="Collection quantities, billing and balances with combined filters."><Button variant="outline" onClick={download} disabled={!!dateError||!shown.length}><Download/>Download CSV</Button></Title>
  <div className="report-filters">
   <label>Start date<input type="date" value={f.from} onChange={e=>set('from',e.target.value)}/></label>
   <label>End date<input type="date" value={f.to} onChange={e=>set('to',e.target.value)}/></label>
   {sel('Panchayath / local body','panchayath',data.masters.panchayaths)}
   {sel('Ward','ward',wards.map(w=>({id:w.id,name:wardLabel(data,w,f.panchayath==='All')})))}
   {sel('Route','route',routes)}
   {sel('Collection agent','agent',agents)}
   {sel('Brand','brand',data.masters.brands.map(b=>({id:b.name,name:b.name})))}
   {sel('Waste category','category',data.masters.categories.map(b=>({id:b.name,name:b.name})))}
   <div className="flex items-end"><Button variant="ghost" onClick={()=>setF(emptyFilters)}><RotateCcw/>Clear filters</Button></div>
  </div>
  {dateError&&<p role="alert" className="error-text mt-3">{dateError}</p>}
  <p className="text-[11px] text-muted-foreground mt-3">Dates are inclusive, in India Standard Time.{lineFilter?' Brand/category filters count only matching waste items. Payments and outstanding are per whole collection and are not split between items.':''}</p>
  <Kpis items={[{label:'Waste collected',value:`${totals.weight.toFixed(2)} kg`},{label:'Taxable / net billing',value:money(totals.gross),note:`Net incl. GST ${money(totals.net)}`},{label:lineFilter?'Payments on matching collections':'Payments collected',value:money(totals.paid)},{label:lineFilter?'Outstanding on matching collections':'Outstanding',value:money(totals.out)}]}/>
  <Kpis items={[{label:'Collections',value:String(totals.cols)},{label:'Customers served',value:String(totals.customers)}]}/>
  <div className="chart-section mb-6"><h2>Collection trend</h2><div className="chart-bars">{trend.map(([d,v])=><div className="chart-column" key={d} title={`${d}: ${v.weight.toFixed(2)} kg · ${money(v.gross)}`}><div className="bar" style={{height:`${Math.max(6,v.weight/maxW*150)}px`}}/><span>{d.slice(5)}</span></div>)}{!trend.length&&<span className="text-xs text-muted-foreground m-auto">No collections for these filters</span>}</div></div>
  <div className="report-grid">
   <Breakdown title="Waste category" map={lineGroup(shown,l=>l.category)} label={k=>k}/>
   <Breakdown title="Brand" map={lineGroup(shown,l=>l.brand)} label={k=>k}/>
   <Breakdown title="Panchayath" map={rowGroup(shown,r=>r.panchayathId)} label={k=>panchayathName(data,k)}/>
   <Breakdown title="Ward" map={rowGroup(shown,r=>r.wardId)} label={wName}/>
   <Breakdown title="Route" map={rowGroup(shown,r=>r.routeId)} label={rName}/>
   <Breakdown title="Collection agent" map={rowGroup(shown,r=>r.agentId)} label={k=>agentName(data,k)}/>
  </div>
 </>;
}
