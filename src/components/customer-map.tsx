import {MapContainer,TileLayer,CircleMarker,Popup} from 'react-leaflet';
import {Link} from '@tanstack/react-router';
import type {CycleState} from '@/lib/hierarchy';
export interface MapPoint {id:string;name:string;lat:number;lng:number;state:CycleState;stateText:string;route:string}
const token=(name:string)=>getComputedStyle(document.documentElement).getPropertyValue(name).trim()||'gray';
export default function CustomerMap({points}:{points:MapPoint[]}){
 const colors={pending:token('--map-pending'),completed:token('--map-completed'),fixed:token('--map-fixed')};
 const center:[number,number]=points.length?[points.reduce((s,p)=>s+p.lat,0)/points.length,points.reduce((s,p)=>s+p.lng,0)/points.length]:[11.2588,75.7804];
 return <MapContainer center={center} zoom={14} className="map-container route-map" key={points.map(p=>p.id).join()}>
  <TileLayer attribution='&copy; OpenStreetMap contributors' url={import.meta.env['VITE_MAP_TILE_URL']||'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'}/>
  {points.map(p=><CircleMarker key={p.id} center={[p.lat,p.lng]} radius={10} pathOptions={{color:token('--forest'),weight:2,fillColor:colors[p.state],fillOpacity:.95}}>
   <Popup><strong>{p.name}</strong><br/>{p.id}<br/><span>{p.stateText}</span><br/><small>{p.route}</small><br/><Link to="/operations/customer/$id" params={{id:p.id}}>Open customer</Link>{' · '}<Link to="/operations/new-collection" search={{customer:p.id}}>Record collection</Link></Popup>
  </CircleMarker>)}
 </MapContainer>;
}
