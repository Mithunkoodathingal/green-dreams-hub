import {Link} from '@tanstack/react-router';
import {Button} from './ui/button';
import {Title} from './ops-ui';
import type {LiveWorkspace} from '@/lib/workspace';

export function LiveWorkspacePage({workspace,module}:{workspace:LiveWorkspace;module:string}){
 if(module!=='dashboard')return <><Title title="Not available yet" subtitle="Green Dreams workspace"/><p className="notice">This service is not implemented in Django yet. No customer, collection, invoice or payment records are available.</p></>;
 return <><Title title="Operations overview" subtitle="Green Dreams workspace"/><p className="notice mb-6">Collections, customer records, invoices, payments and activity reports are not available yet.</p>{workspace.scope.status==='unassigned'?<div className="empty-state">{workspace.scope.reason||'No operational area is assigned to this account.'}</div>:<><h2 className="text-base font-semibold mb-4">Service areas</h2><div className="tool-row mb-6"><Button asChild variant="outline"><Link to="/operations/$module" params={{module:'panchayaths'}}>Panchayaths</Link></Button><Button asChild variant="outline"><Link to="/operations/$module" params={{module:'wards'}}>Wards</Link></Button></div><div className="table-panel"><table className="data-table"><thead><tr><th>PANCHAYATH</th><th>DISTRICT</th><th>STATE</th></tr></thead><tbody>{workspace.geography.panchayaths.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.district}</td><td>{p.state}</td></tr>)}</tbody></table>{!workspace.geography.panchayaths.length&&<div className="empty-state">No service areas recorded.</div>}</div></>}</>;
}