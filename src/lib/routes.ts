import {z} from 'zod';
import {djangoRequest} from './api';

/** Verified operations.RouteView contract. Django derives Panchayaths from wards. */
export const routeSchema=z.object({
  id:z.string().uuid(),name:z.string(),detail:z.string().optional(),
  status:z.enum(['Active','Inactive']),wardIds:z.array(z.string().uuid()),
  panchayathIds:z.array(z.string().uuid()),agentId:z.string().uuid().optional(),
});
export const routeInputSchema=z.object({
  name:z.string().trim().min(2).max(100),detail:z.string().trim().max(200),
  status:z.enum(['Active','Inactive']),wardIds:z.array(z.string().uuid()).min(1),
  panchayathIds:z.array(z.string().uuid()).min(1),
  agentId:z.union([z.string().uuid(),z.literal('')]),
});
export type RouteInput=z.infer<typeof routeInputSchema>;
export async function createRoute(input:RouteInput){
  return routeSchema.parse(await djangoRequest('/api/routes/',{method:'POST',body:JSON.stringify(routeInputSchema.parse(input))}));
}
export async function updateRoute(id:string,input:RouteInput){
  const pk=z.string().uuid().parse(id);
  return routeSchema.parse(await djangoRequest(`/api/routes/${pk}/`,{method:'PATCH',body:JSON.stringify(routeInputSchema.parse(input))}));
}
export async function deactivateRoute(id:string){
  const pk=z.string().uuid().parse(id);
  return routeSchema.parse(await djangoRequest(`/api/routes/${pk}/`,{method:'PATCH',body:JSON.stringify({status:'Inactive'})}));
}