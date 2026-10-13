import {lazy,Suspense,Component,type ReactNode} from 'react';
import {ClientOnly,Link} from '@tanstack/react-router';
import type {MapPoint} from './customer-map';
import {Status} from './ops-ui';
const CustomerMap=lazy(()=>import('./customer-map'));
class MapBoundary extends Component<{children:ReactNode},{failed:boolean}>{override state={failed:false};static getDerivedStateFromError(){return {failed:true};}override render(){return this.state.failed?<p className="notice">The map could not load. Use the list below.</p>:this.props.children;}}
/** Map with legend and a list fallback (customers without coordinates, or if tiles fail). */
export function MapPanel({points,missing,demo}:{points:MapPoint[];missing:{id:string;name:string;stateText:string}[];demo:boolean}){
 return <div>
  <div className="map-legend"><span><i className="dot pending"/>Collection pending</span><span><i className="dot completed"/>Collected this cycle</span><span><i className="dot fixed"/>Other frequency (fixed)</span>{demo&&<span className="text-muted-foreground">Sample Kozhikode coordinates · demonstration only</span>}</div>
  <MapBoundary><ClientOnly fallback={<div className="map-container route-map bg-muted"/>}><Suspense fallback={<div className="map-container route-map bg-muted"/>}><CustomerMap points={points}/></Suspense></ClientOnly></MapBoundary>
  <div className="table-panel mt-4"><div className="table-scroll"><table className="data-table"><thead><tr><th>CUSTOMER</th><th>ROUTE</th><th>STATUS</th></tr></thead><tbody>
   {points.map(p=><tr key={p.id}><td><Link className="font-semibold text-primary" to="/operations/customer/$id" params={{id:p.id}}>{p.name}</Link><div className="sub">{p.id}</div></td><td>{p.route}</td><td><Status>{p.stateText}</Status></td></tr>)}
   {missing.map(p=><tr key={p.id}><td><Link className="font-semibold text-primary" to="/operations/customer/$id" params={{id:p.id}}>{p.name}</Link><div className="sub">{p.id}</div></td><td>Location not captured</td><td><Status>{p.stateText}</Status></td></tr>)}
  </tbody></table>{!points.length&&!missing.length&&<div className="empty-state">No customers on these routes.</div>}</div></div>
 </div>;
}
